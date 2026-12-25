export const FIXED_CATEGORIES = [
  'Подбор сорта',
  'Помол',
  'Подписка',
  'Хранение',
  'Доставка и оплата',
] as const;

export type FixedCategory = (typeof FIXED_CATEGORIES)[number];
export type LogCategory = FixedCategory | 'вне темы';
export type ResponseSource = 'из_базы' | 'общий' | 'нет_ответа';

export const MAX_MESSAGE_LENGTH = 1000;
export const MAX_HISTORY_MESSAGES = 20;
export const MAX_PRODUCT_RECOMMENDATIONS = 3;

export const TOO_LONG_MESSAGE_ERROR =
  'Сообщение слишком длинное, сократите до 1000 символов';

export interface KbRow {
  category: FixedCategory;
  question: string;
  answer: string;
  tags: string;
}

export interface CatalogItem {
  название_сорта: string;
  страна: string;
  вкусовой_профиль: string;
  цена: string;
  ссылка_на_товар: string;
  способ_заваривания: string;
  вес_г: string;
  валюта: string;
  обжарка: string;
}

export interface SubscriptionCardData {
  title: string;
  interval: string;
  conditions: string;
  nextActionLabel: string;
  nextActionUrl: string;
}

export interface RecommendationPayload {
  type: 'products' | 'subscription' | 'none_found' | 'idle';
  products: CatalogItem[];
  subscription: SubscriptionCardData | null;
  note?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  category?: LogCategory;
  responseSource?: ResponseSource;
  recommendation?: RecommendationPayload;
}

export interface ChatRequestBody {
  message: string;
  activeCategory?: FixedCategory | null;
  history?: Array<{
    role: 'user' | 'assistant';
    content: string;
  }>;
}

export interface ChatApiResponse {
  reply: string;
  detectedCategory: LogCategory;
  responseSource: ResponseSource;
  recommendation: RecommendationPayload;
  mode: 'sheets' | 'demo';
  logStatus: 'written' | 'timeout' | 'error' | 'demo';
}

export interface StoreConfig {
  name: string;
  currency: string;
  subscriptionUrl: string;
  supportContact: string;
}

export interface AppMeta {
  store: StoreConfig;
  mode: 'sheets' | 'demo';
  modeReason: string;
  kbCount: number;
  catalogCount: number;
  cacheUpdatedAt: string;
  cacheTtlSeconds: number;
  categories: readonly FixedCategory[];
  starterQuestions: Record<FixedCategory, string[]>;
  catalog: CatalogItem[];
}

export interface LogEntry {
  timestamp: string;
  questionText: string;
  category: LogCategory;
  source: ResponseSource;
}
