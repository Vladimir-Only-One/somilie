import crypto from 'node:crypto';
import { DEMO_CATALOG_ITEMS, DEMO_KB_ROWS } from '../shared/demoData.ts';
import {
  FIXED_CATEGORIES,
  type CatalogItem,
  type FixedCategory,
  type KbRow,
  type LogEntry,
} from '../shared/types.ts';

const CACHE_TTL_MS = 3 * 60 * 1000; // 3 minutes per spec 1.3
const LOG_TIMEOUT_MS = 1500; // 1500 ms per spec 1.4
const SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';

const SHEET_KB = 'База знаний';
const SHEET_CATALOG = 'Каталог';
const SHEET_LOGS = 'Логи';

interface ServiceAccountCredentials {
  client_email: string;
  private_key: string;
  token_uri?: string;
}

interface CacheState {
  kb: KbRow[];
  catalog: CatalogItem[];
  updatedAt: number;
  mode: 'sheets' | 'demo';
  modeReason: string;
}

let cachedData: CacheState | null = null;
let cachedAccessToken: { token: string; expiresAt: number } | null = null;

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function getServiceAccountConfig():
  | { spreadsheetId: string; credentials: ServiceAccountCredentials }
  | { error: string } {
  const spreadsheetId = (process.env.GOOGLE_SHEETS_SPREADSHEET_ID || '').trim();
  const rawJson = (process.env.GOOGLE_SERVICE_ACCOUNT_JSON || '').trim();

  if (!spreadsheetId || !rawJson) {
    return {
      error:
        'Переменные GOOGLE_SHEETS_SPREADSHEET_ID или GOOGLE_SERVICE_ACCOUNT_JSON не заданы — включён демо-режим.',
    };
  }

  try {
    const parsed = JSON.parse(rawJson) as Partial<ServiceAccountCredentials>;
    if (!parsed.client_email || !parsed.private_key) {
      return {
        error:
          'В GOOGLE_SERVICE_ACCOUNT_JSON отсутствуют client_email или private_key — включён демо-режим.',
      };
    }
    return {
      spreadsheetId,
      credentials: {
        client_email: parsed.client_email,
        private_key: parsed.private_key.replace(/\\n/g, '\n'),
        token_uri: parsed.token_uri || 'https://oauth2.googleapis.com/token',
      },
    };
  } catch {
    return {
      error:
        'Не удалось разобрать JSON из GOOGLE_SERVICE_ACCOUNT_JSON — включён демо-режим.',
    };
  }
}

async function getGoogleAccessToken(
  credentials: ServiceAccountCredentials
): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000);
  if (cachedAccessToken && cachedAccessToken.expiresAt > nowSec + 60) {
    return cachedAccessToken.token;
  }

  const tokenUri = credentials.token_uri || 'https://oauth2.googleapis.com/token';
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      iss: credentials.client_email,
      scope: SHEETS_SCOPE,
      aud: tokenUri,
      iat: nowSec,
      exp: nowSec + 3600,
    })
  );

  const signingInput = `${header}.${payload}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const signature = base64UrlEncode(signer.sign(credentials.private_key));
  const assertion = `${signingInput}.${signature}`;

  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion,
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(tokenUri, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Google token HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      access_token: string;
      expires_in: number;
    };
    cachedAccessToken = {
      token: data.access_token,
      expiresAt: nowSec + (data.expires_in || 3600),
    };
    return data.access_token;
  } finally {
    clearTimeout(timer);
  }
}

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, '_');
}

function normalizeCategory(raw: string): FixedCategory {
  const cleaned = raw.trim().toLowerCase();
  for (const cat of FIXED_CATEGORIES) {
    if (cat.toLowerCase() === cleaned) {
      return cat;
    }
  }
  if (cleaned.includes('подбор') || cleaned.includes('сорт')) return 'Подбор сорта';
  if (cleaned.includes('помол')) return 'Помол';
  if (cleaned.includes('подпис')) return 'Подписка';
  if (cleaned.includes('хран')) return 'Хранение';
  return 'Доставка и оплата';
}

function parseKbRows(values: string[][]): KbRow[] {
  if (values.length < 2) return [];
  const headers = values[0].map(normalizeHeader);
  const idx = (names: string[]): number =>
    headers.findIndex((h) => names.includes(h));

  const catIdx = idx(['category', 'категория']);
  const qIdx = idx(['question', 'вопрос']);
  const aIdx = idx(['answer', 'ответ']);
  const tIdx = idx(['tags', 'теги']);

  if (qIdx === -1 || aIdx === -1) return [];

  const rows: KbRow[] = [];
  for (let i = 1; i < values.length; i++) {
    const r = values[i] || [];
    const question = (r[qIdx] || '').trim();
    const answer = (r[aIdx] || '').trim();
    if (!question && !answer) continue;
    rows.push({
      category: normalizeCategory(catIdx >= 0 ? r[catIdx] || '' : ''),
      question,
      answer,
      tags: tIdx >= 0 ? (r[tIdx] || '').trim() : '',
    });
  }
  return rows;
}

function parseCatalogRows(values: string[][]): CatalogItem[] {
  if (values.length < 2) return [];
  const headers = values[0].map(normalizeHeader);
  const idx = (names: string[]): number =>
    headers.findIndex((h) => names.includes(h));

  const nameIdx = idx(['название_сорта', 'название', 'name']);
  const countryIdx = idx(['страна', 'country']);
  const profileIdx = idx(['вкусовой_профиль', 'профиль', 'taste_profile']);
  const priceIdx = idx(['цена', 'price']);
  const urlIdx = idx(['ссылка_на_товар', 'ссылка', 'url', 'link']);
  const brewIdx = idx(['способ_заваривания', 'заваривание', 'brew_method']);
  const weightIdx = idx(['вес_г', 'вес', 'weight_g']);
  const currencyIdx = idx(['валюта', 'currency']);
  const roastIdx = idx(['обжарка', 'roast']);

  if (nameIdx === -1) return [];

  const defaultCurrency = (process.env.STORE_CURRENCY || 'RUB').trim() || 'RUB';
  const items: CatalogItem[] = [];

  for (let i = 1; i < values.length; i++) {
    const r = values[i] || [];
    const name = (r[nameIdx] || '').trim();
    if (!name) continue;
    items.push({
      название_сорта: name,
      страна: countryIdx >= 0 ? (r[countryIdx] || '').trim() : '',
      вкусовой_профиль: profileIdx >= 0 ? (r[profileIdx] || '').trim() : '',
      цена: priceIdx >= 0 ? (r[priceIdx] || '').trim() : '',
      ссылка_на_товар: urlIdx >= 0 ? (r[urlIdx] || '').trim() : '',
      способ_заваривания: brewIdx >= 0 ? (r[brewIdx] || '').trim() : '',
      вес_г: weightIdx >= 0 ? (r[weightIdx] || '').trim() : '250',
      валюта:
        currencyIdx >= 0 && (r[currencyIdx] || '').trim()
          ? (r[currencyIdx] || '').trim()
          : defaultCurrency,
      обжарка: roastIdx >= 0 ? (r[roastIdx] || '').trim() : '',
    });
  }
  return items;
}

async function fetchSheetValues(
  spreadsheetId: string,
  token: string,
  sheetName: string
): Promise<string[][]> {
  const encodedRange = encodeURIComponent(`'${sheetName}'!A:Z`);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodedRange}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Sheets read "${sheetName}" HTTP ${res.status}`);
    }
    const data = (await res.json()) as { values?: string[][] };
    return data.values || [];
  } finally {
    clearTimeout(timer);
  }
}

export function getCacheTtlSeconds(): number {
  return Math.round(CACHE_TTL_MS / 1000);
}

export function clearSheetsCache(): void {
  cachedData = null;
}

export async function getSheetsData(): Promise<CacheState> {
  const now = Date.now();
  if (cachedData && now - cachedData.updatedAt < CACHE_TTL_MS) {
    return cachedData;
  }

  const config = getServiceAccountConfig();
  if ('error' in config) {
    cachedData = {
      kb: DEMO_KB_ROWS,
      catalog: DEMO_CATALOG_ITEMS,
      updatedAt: now,
      mode: 'demo',
      modeReason: config.error,
    };
    return cachedData;
  }

  try {
    const token = await getGoogleAccessToken(config.credentials);
    const [kbValues, catalogValues] = await Promise.all([
      fetchSheetValues(config.spreadsheetId, token, SHEET_KB),
      fetchSheetValues(config.spreadsheetId, token, SHEET_CATALOG),
    ]);

    const kb = parseKbRows(kbValues);
    const catalog = parseCatalogRows(catalogValues);

    if (kb.length === 0 && catalog.length === 0) {
      cachedData = {
        kb: DEMO_KB_ROWS,
        catalog: DEMO_CATALOG_ITEMS,
        updatedAt: now,
        mode: 'demo',
        modeReason:
          'Листы «База знаний» и «Каталог» пусты или заголовки не совпали — включён демо-режим.',
      };
      return cachedData;
    }

    cachedData = {
      kb,
      catalog,
      updatedAt: now,
      mode: 'sheets',
      modeReason: 'Подключена таблица Google Sheets (кеш 3 минуты).',
    };
    return cachedData;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Неизвестная ошибка';
    console.error('[sheets] failed to read spreadsheet:', message);
    cachedData = {
      kb: DEMO_KB_ROWS,
      catalog: DEMO_CATALOG_ITEMS,
      updatedAt: now,
      mode: 'demo',
      modeReason:
        'Ошибка чтения Google Sheets — временно используется демо-режим. Проверьте доступ сервисного аккаунта.',
    };
    return cachedData;
  }
}

export function formatMoscowTimestamp(date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Europe/Moscow',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  return formatter.format(date).replace(',', '');
}

/**
 * Writes a single row to the "Логи" sheet with a strict 1500 ms timeout.
 * Uses valueInputOption=RAW so user input can never execute spreadsheet formulas.
 */
export async function appendLogRowWithTimeout(
  entry: LogEntry,
  mode: 'sheets' | 'demo'
): Promise<'written' | 'timeout' | 'error' | 'demo'> {
  if (mode !== 'sheets') {
    return 'demo';
  }

  const config = getServiceAccountConfig();
  if ('error' in config) {
    return 'demo';
  }

  const controller = new AbortController();
  const timeoutPromise = new Promise<'timeout'>((resolve) => {
    const id = setTimeout(() => {
      controller.abort();
      resolve('timeout');
    }, LOG_TIMEOUT_MS);
    controller.signal.addEventListener('abort', () => clearTimeout(id), {
      once: true,
    });
  });

  const writePromise = (async (): Promise<'written' | 'error'> => {
    try {
      const token = await getGoogleAccessToken(config.credentials);
      const range = encodeURIComponent(`'${SHEET_LOGS}'!A:D`);
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        config.spreadsheetId
      )}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`;

      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          values: [
            [
              entry.timestamp,
              entry.questionText,
              entry.category,
              entry.source,
            ],
          ],
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        console.error(`[sheets] log append HTTP ${res.status}`);
        return 'error';
      }
      return 'written';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'error';
      }
      console.error(
        '[sheets] log append failed:',
        err instanceof Error ? err.message : String(err)
      );
      return 'error';
    }
  })();

  const result = await Promise.race([writePromise, timeoutPromise]);
  if (result === 'timeout') {
    console.warn(`[sheets] log append exceeded ${LOG_TIMEOUT_MS}ms timeout`);
  }
  return result;
}

/**
 * Escapes CSV cell values and neutralizes formula injection (=, +, -, @, \t, \r).
 */
export function escapeCsvCell(raw: string): string {
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r;]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildTemplateCsv(sheet: 'kb' | 'catalog' | 'logs'): {
  filename: string;
  content: string;
} {
  const BOM = '\uFEFF';
  if (sheet === 'kb') {
    const header = ['category', 'question', 'answer', 'tags'];
    const lines = [
      header.map(escapeCsvCell).join(','),
      ...DEMO_KB_ROWS.map((row) =>
        [row.category, row.question, row.answer, row.tags]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];
    return { filename: 'baza_znaniy_template.csv', content: BOM + lines.join('\r\n') };
  }

  if (sheet === 'catalog') {
    const header = [
      'название_сорта',
      'страна',
      'вкусовой_профиль',
      'цена',
      'ссылка_на_товар',
      'способ_заваривания',
      'вес_г',
      'валюта',
      'обжарка',
    ];
    const lines = [
      header.map(escapeCsvCell).join(','),
      ...DEMO_CATALOG_ITEMS.map((item) =>
        [
          item.название_сорта,
          item.страна,
          item.вкусовой_профиль,
          item.цена,
          item.ссылка_на_товар,
          item.способ_заваривания,
          item.вес_г,
          item.валюта,
          item.обжарка,
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];
    return { filename: 'katalog_template.csv', content: BOM + lines.join('\r\n') };
  }

  const header = [
    'дата_и_время',
    'текст_вопроса',
    'категория',
    'ответ_из_базы_или_общий',
  ];
  return {
    filename: 'logi_template.csv',
    content: BOM + header.map(escapeCsvCell).join(',') + '\r\n',
  };
}
