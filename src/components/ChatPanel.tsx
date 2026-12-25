import {
  AlertCircle,
  ArrowRight,
  Loader2,
  RotateCcw,
  Send,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  MAX_MESSAGE_LENGTH,
  TOO_LONG_MESSAGE_ERROR,
  type ChatMessage,
  type FixedCategory,
} from '../../shared/types.ts';
import { SafeReplyText } from '../lib/richText.tsx';

const HERO_IMAGE = '/src/assets/images/espresso_bar_hero_1798196626013.jpg';

const SOURCE_LABELS: Record<string, string> = {
  из_базы: 'По базе знаний',
  общий: 'Общая консультация',
  нет_ответа: 'Вне рамок консультации',
};

interface ChatPanelProps {
  messages: ChatMessage[];
  activeCategory: FixedCategory | null;
  starterQuestions: string[];
  isLoading: boolean;
  error: string | null;
  lastFailedMessage: string | null;
  onSendMessage: (text: string) => void;
  onRetryLast: () => void;
  onInspectRecommendation: (msg: ChatMessage) => void;
}

export function ChatPanel({
  messages,
  activeCategory,
  starterQuestions,
  isLoading,
  error,
  lastFailedMessage,
  onSendMessage,
  onRetryLast,
  onInspectRecommendation,
}: ChatPanelProps) {
  const [draft, setDraft] = useState('');
  const [heroFailed, setHeroFailed] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const trimmed = draft.trim();
  const isTooLong = draft.length > MAX_MESSAGE_LENGTH;
  const canSend = trimmed.length > 0 && !isTooLong && !isLoading;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isLoading, error]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [draft]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!canSend) return;
    onSendMessage(trimmed);
    setDraft('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <section
      aria-label="Окно диалога"
      className="h-full flex flex-col bg-[#0F0D0C] min-h-0"
    >
      {/* Messages scroll region */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="max-w-3xl mx-auto">
          {messages.length === 0 ? (
            <div className="animate-espresso-in space-y-7 pt-2 pb-6">
              {/* Atmospheric espresso-bar hero frame */}
              <div className="relative overflow-hidden rounded-sm border border-[#2B2521] bg-[#171412] aspect-[16/9] max-h-[280px] w-full">
                {!heroFailed ? (
                  <img
                    src={HERO_IMAGE}
                    alt="Тёмная стойка кофейни-обжарщика с чашкой эспрессо и латунным чайником"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroFailed(true)}
                    className="w-full h-full object-cover object-center"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#231B15] via-[#171310] to-[#0F0D0C] flex items-center justify-center p-6">
                    <span className="font-display text-[28px] text-[#C69764]/80">
                      Кофейный сомелье
                    </span>
                  </div>
                )}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#0F0D0C]/92 via-[#0F0D0C]/45 to-transparent"
                />
                <div className="absolute bottom-0 left-0 right-0 p-5 sm:p-6">
                  <p className="text-[12px] text-[#C69764] mb-1.5 tracking-[0.02em]">
                    {activeCategory ? `Тема: ${activeCategory}` : 'Онлайн-консультация обжарщика'}
                  </p>
                  <h1 className="font-display text-[30px] sm:text-[38px] leading-[1.08] font-semibold text-[#F2ECE4] [text-wrap:balance]">
                    Кофейный сомелье
                  </h1>
                </div>
              </div>

              <div className="space-y-2 max-w-2xl">
                <p className="text-[15.5px] leading-[1.65] text-[#D7CCC0]">
                  Помогу подобрать сорт по кислотности, сладости и плотности, подсказать помол под ваш способ заваривания, рассказать о подписке, хранении, доставке и оплате.
                </p>
                <p className="text-[13px] text-[#877B6D]">
                  Работаю строго в режиме консультации: заказы, оплату и изменение подписки выполняйте на сайте магазина.
                </p>
              </div>

              {/* Starter prompts for the active topic */}
              {starterQuestions.length > 0 ? (
                <div className="space-y-2.5">
                  <p className="text-[12px] text-[#9C9082]">
                    Частые вопросы{activeCategory ? ` · ${activeCategory}` : ''}
                  </p>
                  <div className="divide-y divide-[#25201C] border-y border-[#25201C]">
                    {starterQuestions.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => onSendMessage(q)}
                        disabled={isLoading}
                        className="w-full py-3.5 px-1 text-left flex items-center justify-between gap-4 text-[14px] text-[#E6DDD1] hover:text-[#C69764] transition-colors group cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C69764] rounded-sm"
                      >
                        <span>{q}</span>
                        <ArrowRight
                          className="w-4 h-4 text-[#877B6D] group-hover:text-[#C69764] group-hover:translate-x-0.5 transition-all shrink-0"
                          aria-hidden="true"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="space-y-6">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                const hasRec =
                  msg.recommendation &&
                  (msg.recommendation.type === 'products' ||
                    msg.recommendation.type === 'subscription' ||
                    msg.recommendation.type === 'none_found');

                return (
                  <article
                    key={msg.id}
                    className={`animate-espresso-in flex flex-col ${
                      isUser ? 'items-end' : 'items-start'
                    }`}
                  >
                    {isUser ? (
                      <div className="max-w-[85%] sm:max-w-[78%] rounded-sm bg-[#221C18] border border-[#322923] px-4 py-3 text-[15px] leading-[1.6] text-[#F2ECE4] whitespace-pre-wrap break-words">
                        {msg.content}
                      </div>
                    ) : (
                      <div className="max-w-[92%] sm:max-w-[86%] space-y-2">
                        <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#877B6D]">
                          <span className="font-medium text-[#C69764]">
                            Сомелье
                          </span>
                          {msg.category ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{msg.category}</span>
                            </>
                          ) : null}
                          {msg.responseSource ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>
                                {SOURCE_LABELS[msg.responseSource] ||
                                  msg.responseSource}
                              </span>
                            </>
                          ) : null}
                        </div>

                        <div className="rounded-sm bg-[#161311] border border-[#26201C] px-4 sm:px-5 py-4">
                          <SafeReplyText text={msg.content} />
                          {hasRec ? (
                            <button
                              type="button"
                              onClick={() => onInspectRecommendation(msg)}
                              className="mt-3.5 pt-3 border-t border-[#26201C] w-full text-left flex items-center justify-between gap-2 text-[12.5px] font-medium text-[#C69764] hover:text-[#D8AA78] transition-colors cursor-pointer"
                            >
                              <span>
                                {msg.recommendation?.type === 'products'
                                  ? `Показано вариантов из каталога: ${msg.recommendation.products.length}`
                                  : msg.recommendation?.type === 'subscription'
                                    ? 'Открыть карточку подписки'
                                    : 'Посмотреть детали подбора'}
                              </span>
                              <ArrowRight
                                className="w-3.5 h-3.5 shrink-0"
                                aria-hidden="true"
                              />
                            </button>
                          ) : null}
                        </div>
                      </div>
                    )}

                    <time className="mt-1.5 px-1 font-mono text-[10.5px] tabular-nums text-[#6F6458]">
                      {msg.timestamp}
                    </time>
                  </article>
                );
              })}

              {isLoading ? (
                <div
                  role="status"
                  aria-live="polite"
                  className="animate-espresso-in flex items-center gap-3 text-[13.5px] text-[#B4A99B] py-2"
                >
                  <Loader2
                    className="w-4 h-4 text-[#C69764] animate-spin shrink-0"
                    aria-hidden="true"
                  />
                  <span>Сомелье подбирает ответ по базе знаний и каталогу...</span>
                </div>
              ) : null}

              {error ? (
                <div
                  role="alert"
                  className="animate-espresso-in rounded-sm border border-[#E28070]/40 bg-[#E28070]/[0.08] p-4 flex items-start justify-between gap-4"
                >
                  <div className="flex items-start gap-2.5 text-[13.5px] text-[#F2D5CF]">
                    <AlertCircle
                      className="w-4 h-4 text-[#E28070] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <p>{error}</p>
                  </div>
                  {lastFailedMessage ? (
                    <button
                      type="button"
                      onClick={onRetryLast}
                      className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#E28070] hover:text-[#F2D5CF] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Повторить</span>
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* Composer */}
      <div className="shrink-0 border-t border-[#2B2521] bg-[#120F0D] px-4 sm:px-6 lg:px-8 py-4">
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto">
          <div
            className={`flex items-end gap-3 rounded-sm border bg-[#191513] px-3.5 py-2.5 transition-colors ${
              isTooLong
                ? 'border-[#E28070]'
                : 'border-[#2E2722] focus-within:border-[#C69764]'
            }`}
          >
            <label htmlFor="sommelier-input" className="sr-only">
              Ваш вопрос кофейному сомелье
            </label>
            <textarea
              id="sommelier-input"
              ref={textareaRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={1}
              placeholder="Опишите вкус, способ заваривания или задайте вопрос о подписке и доставке..."
              className="flex-1 bg-transparent resize-none text-[14.5px] leading-[1.55] text-[#F2ECE4] placeholder:text-[#7A6E62] focus:outline-none max-h-[140px]"
            />
            <button
              type="submit"
              disabled={!canSend}
              aria-label="Отправить сообщение"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-[#C69764] text-[#14100D] text-[13px] font-semibold hover:bg-[#D8AA78] disabled:opacity-35 disabled:hover:bg-[#C69764] disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2ECE4]"
            >
              <span>Отправить</span>
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2 flex items-center justify-between gap-4 text-[12px]">
            <div className="min-h-[18px]">
              {isTooLong ? (
                <p role="alert" className="text-[#E28070] flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{TOO_LONG_MESSAGE_ERROR}</span>
                </p>
              ) : (
                <p className="text-[#7A6E62]">
                  Enter — отправить, Shift + Enter — новая строка
                </p>
              )}
            </div>
            <span
              className={`font-mono text-[11.5px] tabular-nums shrink-0 ${
                isTooLong
                  ? 'text-[#E28070] font-medium'
                  : draft.length > MAX_MESSAGE_LENGTH * 0.85
                    ? 'text-[#C69764]'
                    : 'text-[#7A6E62]'
              }`}
            >
              {draft.length} / {MAX_MESSAGE_LENGTH}
            </span>
          </div>
        </form>
      </div>
    </section>
  );
}
