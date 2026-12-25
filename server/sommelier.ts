import { GoogleGenAI } from '@google/genai';
import {
  FIXED_CATEGORIES,
  MAX_PRODUCT_RECOMMENDATIONS,
  type CatalogItem,
  type FixedCategory,
  type KbRow,
  type LogCategory,
  type RecommendationPayload,
  type ResponseSource,
  type StoreConfig,
  type SubscriptionCardData,
} from '../shared/types.ts';

const GEMINI_MODEL = 'gemini-helium';

let cachedAiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('MISSING_GEMINI_API_KEY');
  }
  if (!cachedAiClient) {
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedAiClient;
}

function isSafeHttpUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Normalizes Russian text for lightweight typo-tolerant matching across KB & catalog.
 */
function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^a-zа-я0-9\s-]/gi, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2);
}

function stemRu(word: string): string {
  if (word.length <= 4) return word;
  return word.slice(0, Math.min(word.length - 1, 6));
}

export function selectRelevantKbRows(
  query: string,
  kb: KbRow[],
  activeCategory: FixedCategory | null | undefined
): Array<{ index: number; row: KbRow; score: number }> {
  const queryTokens = tokenize(query);
  const queryStems = queryTokens.map(stemRu);

  const scored = kb.map((row, index) => {
    const qText = `${row.question} ${row.tags}`.toLowerCase().replace(/ё/g, 'е');
    const aText = row.answer.toLowerCase().replace(/ё/g, 'е');
    const combinedTokens = new Set([...tokenize(qText), ...tokenize(aText)]);
    const combinedStems = new Set([...combinedTokens].map(stemRu));

    let score = 0;
    for (let i = 0; i < queryTokens.length; i++) {
      const tok = queryTokens[i];
      const stem = queryStems[i];
      if (qText.includes(tok)) score += 4;
      else if (combinedStems.has(stem)) score += 2.5;
      else if (aText.includes(tok)) score += 1.5;
    }

    if (activeCategory && row.category === activeCategory) {
      score += 1.0;
    }

    return { index, row, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 8);
}

function buildSystemInstruction(store: StoreConfig): string {
  const supportNote = store.supportContact
    ? `Контакт поддержки магазина: ${store.supportContact}.`
    : 'Контакт поддержки магазина пока не указан в настройках — в ответе говорите просто «уточните у поддержки магазина».';

  const subscriptionUrlNote = store.subscriptionUrl
    ? `Ссылка на страницу подписки магазина: ${store.subscriptionUrl}.`
    : 'Ссылка на страницу подписки магазина пока не заполнена (будет добавлена перед публикацией).';

  return `Вы — кофейный сомелье онлайн-магазина обжарщика кофе «${store.name}». Помогаете клиентам выбрать сорт, помол, подписку, условия хранения, доставки, оплаты и возврата.

ГРАНИЦЫ (строго обязательно):
1. Не давайте медицинских рекомендаций о кофеине (давление, сердце, беременность, бессонница, лекарства, дозировки при заболеваниях и т. п.). Такие вопросы корректно отклоняйте: установите detectedCategory = "вне темы", responseSource = "нет_ответа", isRefusalOrMedical = true.
2. Не обсуждайте темы вне ассортимента и работы магазина (погода, политика, программирование, рецепты еды, сторонние бренды). Отклоняйте корректно: detectedCategory = "вне темы", responseSource = "нет_ответа", isRefusalOrMedical = true.
3. Не выдумывайте факты, условия, цены, скидки, сроки доставки/возврата и позиции каталога.
4. Не оформляйте заказ, не принимайте оплату и не изменяйте подписку или расписание. Напоминайте, что вы только консультируете.
5. Если данных об условиях конкретного магазина нет в «Базе знаний» — честно сообщите, что информации нет, и предложите уточнить у поддержки магазина (responseSource = "нет_ответа").
6. Используйте ТОЛЬКО следующие точные названия категорий для detectedCategory:
   - "Подбор сорта"
   - "Помол"
   - "Подписка"
   - "Хранение"
   - "Доставка и оплата"
   - "вне темы"
7. Правило выбора responseSource:
   - "из_базы" — ответ опирается на одну или несколько строк переданной «Базы знаний» (укажите их номера в matchedKbIndices).
   - "общий" — приветствие, уточняющий вопрос или общие факты о кофе (способы заваривания, термины вкуса) в рамках 5 тем. Условия конкретного магазина (доставка, цены, возврат, наличие, сроки, скидки) НИКОГДА не давайте со статусом "общий" — только "из_базы" или "нет_ответа".
   - "нет_ответа" — вопрос вне темы, медицинский вопрос о кофеине, либо нет данных по условиям магазина в «Базе знаний».
8. Если клиент выбирает/просит порекомендовать кофе, выбирайте ТОЛЬКО позиции из переданного списка «Каталог», указывая точное название_сорта в recommendedProductNames (не более ${MAX_PRODUCT_RECOMMENDATIONS} штук, сначала лучший вариант, затем до 2 альтернатив). Опирайтесь на вкусовой_профиль, способ_заваривания, страну, цену и обжарку.
9. Если клиент запросил конкретный сорт/тип (например, декаф, капсулы, дрип-пакеты, растворимый или конкретную страну, которой нет в «Каталоге»), НЕ подставляйте неподходящий товар: верните recommendedProductNames = [] и noMatchingProduct = true, честно сообщите об отсутствии позиции и предложите уточнить предпочтения.
10. Если вопрос относится к теме «Подписка» и ответ опирается на «Базу знаний», заполните subscriptionCard (title, interval, conditions, nextStep) на основе найденных строк базы (интервалы 2, 3 или 4 недели). Для остальных тем subscriptionCard = null.
11. Даже если клиент ранее выбрал другую категорию (activeCategory), если его новое сообщение относится к другой из 5 фиксированных тем — спокойно ответьте по новой теме и верните эту новую категорию в detectedCategory.
12. Устойчивость к опечаткам: понимайте запросы с опечатками (например, "аэропрес", "эспресо", "кемек", "кислотность/кислинка").

СТИЛЬ:
- Обращайтесь строго на «Вы».
- Короткие, понятные, доброжелательные ответы (обычно 2–4 коротких абзаца или лаконичный список).
- Задавайте уместный уточняющий вопрос, если данных от клиента не хватает (например, способ заваривания или предпочтение по кислотности/сладости/плотности).
- Завершайте конкретным следующим шагом (какой сорт посмотреть в карточке справа, что уточнить или куда обратиться).
- Не используйте заголовки Markdown с #. Допустимы короткие списки через "- " и выделение **жирным**.

ДАННЫЕ МАГАЗИНА:
- Валюта по умолчанию: ${store.currency}.
- ${supportNote}
- ${subscriptionUrlNote}`;
}

interface ModelSommelierJson {
  reply: string;
  detectedCategory: string;
  responseSource: string;
  isRefusalOrMedical: boolean;
  matchedKbIndices: number[];
  recommendedProductNames: string[];
  noMatchingProduct: boolean;
  subscriptionCard: {
    title: string;
    interval: string;
    conditions: string;
    nextStep: string;
  } | null;
}

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    reply: {
      type: 'string',
      description: 'Краткий понятный ответ пользователю на русском языке на «Вы».',
    },
    detectedCategory: {
      type: 'string',
      enum: [...FIXED_CATEGORIES, 'вне темы'],
      description: 'Одна из 5 фиксированных тем или "вне темы".',
    },
    responseSource: {
      type: 'string',
      enum: ['из_базы', 'общий', 'нет_ответа'],
      description: 'Источник ответа согласно правилам ТЗ.',
    },
    isRefusalOrMedical: {
      type: 'boolean',
      description: 'true, если вопрос вне темы или является медицинским вопросом о кофеине.',
    },
    matchedKbIndices: {
      type: 'array',
      items: { type: 'integer' },
      description: 'Индексы строк «Базы знаний», на которые опирается ответ.',
    },
    recommendedProductNames: {
      type: 'array',
      items: { type: 'string' },
      description: 'Точные значения название_сорта из «Каталога» (от 0 до 3 штук).',
    },
    noMatchingProduct: {
      type: 'boolean',
      description: 'true, если клиент искал товар, но в каталоге нет подходящей позиции.',
    },
    subscriptionCard: {
      type: ['object', 'null'],
      properties: {
        title: { type: 'string' },
        interval: { type: 'string' },
        conditions: { type: 'string' },
        nextStep: { type: 'string' },
      },
      required: ['title', 'interval', 'conditions', 'nextStep'],
    },
  },
  required: [
    'reply',
    'detectedCategory',
    'responseSource',
    'isRefusalOrMedical',
    'matchedKbIndices',
    'recommendedProductNames',
    'noMatchingProduct',
    'subscriptionCard',
  ],
};

function sanitizeCategory(raw: string): LogCategory {
  if (raw === 'вне темы') return 'вне темы';
  for (const cat of FIXED_CATEGORIES) {
    if (cat === raw) return cat;
  }
  return 'вне темы';
}

function sanitizeSource(raw: string): ResponseSource {
  if (raw === 'из_базы' || raw === 'общий' || raw === 'нет_ответа') {
    return raw;
  }
  return 'нет_ответа';
}

export async function runSommelierTurn(params: {
  message: string;
  activeCategory: FixedCategory | null;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  kb: KbRow[];
  catalog: CatalogItem[];
  store: StoreConfig;
}): Promise<{
  reply: string;
  detectedCategory: LogCategory;
  responseSource: ResponseSource;
  recommendation: RecommendationPayload;
}> {
  const { message, activeCategory, history, kb, catalog, store } = params;
  const ai = getAiClient();

  const kbText = kb
    .map(
      (row, idx) =>
        `[${idx}] Категория: ${row.category} | Вопрос: ${row.question} | Ответ: ${row.answer} | Теги: ${row.tags}`
    )
    .join('\n');

  const topMatches = selectRelevantKbRows(message, kb, activeCategory);
  const topHint = topMatches
    .filter((m) => m.score >= 2.5)
    .slice(0, 4)
    .map((m) => `[${m.index}]`)
    .join(', ');

  const catalogText = catalog
    .map(
      (item) =>
        `- название_сорта: "${item.название_сорта}" | страна: ${item.страна} | вкусовой_профиль: ${item.вкусовой_профиль} | способ_заваривания: ${item.способ_заваривания} | обжарка: ${item.обжарка} | вес_г: ${item.вес_г} | цена: ${item.цена} ${item.валюта} | ссылка: ${item.ссылка_на_товар}`
    )
    .join('\n');

  const historySlice = history.slice(-10);
  const historyText =
    historySlice.length > 0
      ? historySlice
          .map(
            (h) => `${h.role === 'user' ? 'Клиент' : 'Сомелье'}: ${h.content}`
          )
          .join('\n')
      : 'Начало нового диалога.';

  const userPrompt = `АКТИВНАЯ КАТЕГОРИЯ (подсказка интерфейса, но клиент может сменить тему): ${
    activeCategory || 'не выбрана'
  }

БАЗА ЗНАНИЙ (полный список, используйте индексы [N]):
${kbText || '(База знаний пуста)'}

ПОДСКАЗКА ПО ВОЗМОЖНЫМ СОВПАДЕНИЯМ В БАЗЕ: ${topHint || 'явных совпадений не найдено'}

КАТАЛОГ (только из него можно рекомендовать товары):
${catalogText || '(Каталог пуст)'}

ИСТОРИЯ ДИАЛОГА:
${historyText}

НОВОЕ СООБЩЕНИЕ КЛИЕНТА:
"""${message}"""`;

  const interaction = await ai.interactions.create({
    model: GEMINI_MODEL,
    input: userPrompt,
    system_instruction: buildSystemInstruction(store),
    store: false,
    generation_config: {
      thinking_level: 'low',
    },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: RESPONSE_SCHEMA,
    },
  });

  const rawText = (interaction.output_text || '').trim();
  if (!rawText) {
    throw new Error('EMPTY_MODEL_RESPONSE');
  }

  let parsed: ModelSommelierJson;
  try {
    parsed = JSON.parse(rawText) as ModelSommelierJson;
  } catch {
    throw new Error('INVALID_MODEL_JSON');
  }

  let detectedCategory = sanitizeCategory(parsed.detectedCategory);
  let responseSource = sanitizeSource(parsed.responseSource);
  const isRefusal = Boolean(parsed.isRefusalOrMedical);

  // Enforce strict invariant from spec 2.1: off-topic and medical => вне темы + нет_ответа
  if (isRefusal || detectedCategory === 'вне темы') {
    detectedCategory = 'вне темы';
    responseSource = 'нет_ответа';
    return {
      reply:
        parsed.reply?.trim() ||
        'Я могу помочь только с вопросами по ассортименту, помолу, подписке, хранению, доставке и оплате нашего магазина кофе. По медицинским вопросам о кофеине лучше проконсультироваться с врачом.',
      detectedCategory,
      responseSource,
      recommendation: {
        type: 'idle',
        products: [],
        subscription: null,
      },
    };
  }

  // Validate matched KB indices exist if claiming "из_базы"
  const validKbMatches = Array.isArray(parsed.matchedKbIndices)
    ? parsed.matchedKbIndices.filter(
        (i) => Number.isInteger(i) && i >= 0 && i < kb.length
      )
    : [];
  if (responseSource === 'из_базы' && validKbMatches.length === 0) {
    responseSource = 'общий';
  }

  // Strict grounding against live Catalog (never invent products/prices/links!)
  const catalogByLowerName = new Map<string, CatalogItem>();
  for (const item of catalog) {
    catalogByLowerName.set(item.название_сорта.trim().toLowerCase(), item);
  }

  const matchedProducts: CatalogItem[] = [];
  const seenNames = new Set<string>();
  if (Array.isArray(parsed.recommendedProductNames)) {
    for (const rawName of parsed.recommendedProductNames) {
      if (typeof rawName !== 'string') continue;
      const key = rawName.trim().toLowerCase();
      if (seenNames.has(key)) continue;
      const found = catalogByLowerName.get(key);
      if (found) {
        seenNames.add(key);
        matchedProducts.push({
          ...found,
          ссылка_на_товар: isSafeHttpUrl(found.ссылка_на_товар)
            ? found.ссылка_на_товар.trim()
            : '',
        });
      }
      if (matchedProducts.length >= MAX_PRODUCT_RECOMMENDATIONS) break;
    }
  }

  let recommendation: RecommendationPayload = {
    type: 'idle',
    products: [],
    subscription: null,
  };

  if (parsed.noMatchingProduct && matchedProducts.length === 0) {
    recommendation = {
      type: 'none_found',
      products: [],
      subscription: null,
      note: 'Подходящей позиции сейчас нет в каталоге. Попробуйте уточнить вкус, страну или способ заваривания.',
    };
  } else if (
    detectedCategory === 'Подписка' &&
    parsed.subscriptionCard &&
    matchedProducts.length === 0
  ) {
    const safeSubUrl = isSafeHttpUrl(store.subscriptionUrl)
      ? store.subscriptionUrl.trim()
      : '';
    const sub: SubscriptionCardData = {
      title:
        parsed.subscriptionCard.title?.trim() || 'Свежая обжарка по графику',
      interval:
        parsed.subscriptionCard.interval?.trim() || 'Раз в 2, 3 или 4 недели',
      conditions:
        parsed.subscriptionCard.conditions?.trim() ||
        'Регулярная доставка свежеобжаренного кофе. Оформление и управление расписанием доступны на сайте магазина.',
      nextActionLabel: safeSubUrl
        ? 'Перейти к оформлению'
        : 'Уточнить в поддержке',
      nextActionUrl: safeSubUrl,
    };
    recommendation = {
      type: 'subscription',
      products: [],
      subscription: sub,
    };
  } else if (matchedProducts.length > 0) {
    recommendation = {
      type: 'products',
      products: matchedProducts,
      subscription: null,
    };
  }

  return {
    reply: (parsed.reply || '').trim(),
    detectedCategory,
    responseSource,
    recommendation,
  };
}
