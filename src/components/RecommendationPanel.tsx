import { Calendar, Coffee, ExternalLink, SearchX } from 'lucide-react';
import { useState } from 'react';
import type { RecommendationPayload } from '../../shared/types.ts';
import { formatPrice, getSafeExternalUrl } from '../lib/safeUrl.ts';

const POUR_OVER_IMAGE = '/src/assets/images/pour_over_glass_1798196626281.jpg';

interface RecommendationPanelProps {
  recommendation: RecommendationPayload;
  supportContact: string;
  onOpenCatalog: () => void;
  onAskAboutCatalog: (prompt: string) => void;
}

export function RecommendationPanel({
  recommendation,
  supportContact,
  onOpenCatalog,
  onAskAboutCatalog,
}: RecommendationPanelProps) {
  const [placeholderFailed, setPlaceholderFailed] = useState(false);

  return (
    <aside
      aria-label="Рекомендация"
      className="h-full bg-[#14110F] lg:border-l border-[#2B2521] overflow-y-auto flex flex-col justify-between"
    >
      <div className="p-5 sm:p-6 space-y-5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-[22px] font-semibold text-[#F2ECE4] tracking-[0.01em]">
            {recommendation.type === 'subscription'
              ? 'Подписка'
              : recommendation.type === 'products'
                ? 'Подбор из каталога'
                : 'Рекомендация'}
          </h2>
          {recommendation.type === 'products' ? (
            <span className="font-mono text-[11.5px] tabular-nums text-[#877B6D]">
              {recommendation.products.length} из 3
            </span>
          ) : null}
        </div>

        {/* State 1: Product cards strictly from "Каталог" (up to 3 variants) */}
        {recommendation.type === 'products' &&
        recommendation.products.length > 0 ? (
          <div className="space-y-4 animate-espresso-in">
            {recommendation.products.map((product, index) => {
              const safeUrl = getSafeExternalUrl(product.ссылка_на_товар);
              const isPrimary = index === 0;

              return (
                <article
                  key={`${product.название_сорта}-${index}`}
                  className={`rounded-sm border p-4 transition-transform duration-200 hover:-translate-y-0.5 ${
                    isPrimary
                      ? 'bg-[#1E1A17] border-[#C69764]/45'
                      : 'bg-[#181412] border-[#2B2521]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11.5px] mb-2">
                    <span className={isPrimary ? 'text-[#C69764] font-medium' : 'text-[#9C9082]'}>
                      {isPrimary ? 'Основная рекомендация' : `Альтернатива ${index}`}
                    </span>
                    <span className="text-[#877B6D] truncate">
                      {product.страна}
                    </span>
                  </div>

                  <h3 className="font-display text-[22px] leading-[1.15] font-semibold text-[#F2ECE4] mb-2">
                    {product.название_сорта}
                  </h3>

                  <p className="text-[13px] leading-[1.55] text-[#C4B9AB] mb-3.5">
                    {product.вкусовой_профиль}
                  </p>

                  <dl className="grid grid-cols-2 gap-x-3 gap-y-2 py-3 border-y border-[#2A241F] text-[12px]">
                    <div>
                      <dt className="text-[#7F7366]">Заваривание</dt>
                      <dd className="text-[#E6DDD1] mt-0.5">
                        {product.способ_заваривания || 'Уточните в каталоге'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#7F7366]">Обжарка</dt>
                      <dd className="text-[#E6DDD1] mt-0.5">
                        {product.обжарка || '—'}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-3.5 flex items-end justify-between gap-3">
                    <div>
                      <p className="font-mono text-[17px] font-medium tabular-nums text-[#F2ECE4]">
                        {formatPrice(product.цена, product.валюта)}
                      </p>
                      <p className="font-mono text-[11px] tabular-nums text-[#877B6D]">
                        {product.вес_г ? `${product.вес_г} г` : '250 г'}
                      </p>
                    </div>

                    {safeUrl ? (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-[12.5px] font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C69764] ${
                          isPrimary
                            ? 'bg-[#C69764] text-[#14100D] hover:bg-[#D8AA78]'
                            : 'border border-[#3A312B] text-[#E6DDD1] hover:border-[#C69764] hover:text-[#C69764]'
                        }`}
                      >
                        <span>К товару</span>
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    ) : (
                      <span className="text-[11.5px] text-[#877B6D]">
                        Ссылка не задана
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : null}

        {/* State 2: Subscription card built from "База знаний" */}
        {recommendation.type === 'subscription' && recommendation.subscription ? (
          <article className="animate-espresso-in rounded-sm border border-[#C69764]/45 bg-[#1E1A17] p-5 space-y-4">
            <div className="flex items-center gap-2 text-[12px] text-[#C69764]">
              <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Из базы знаний · Подписка</span>
            </div>

            <h3 className="font-display text-[25px] leading-[1.15] font-semibold text-[#F2ECE4]">
              {recommendation.subscription.title}
            </h3>

            <dl className="space-y-3 py-3 border-y border-[#2E2722] text-[13px]">
              <div>
                <dt className="text-[#877B6D] mb-0.5">Интервал доставки</dt>
                <dd className="text-[#F2ECE4] font-medium">
                  {recommendation.subscription.interval}
                </dd>
              </div>
              <div>
                <dt className="text-[#877B6D] mb-0.5">Условия</dt>
                <dd className="text-[#D4C9BC] leading-[1.55]">
                  {recommendation.subscription.conditions}
                </dd>
              </div>
            </dl>

            {getSafeExternalUrl(recommendation.subscription.nextActionUrl) ? (
              <a
                href={getSafeExternalUrl(recommendation.subscription.nextActionUrl)!}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-sm bg-[#C69764] text-[#14100D] text-[13px] font-semibold hover:bg-[#D8AA78] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2ECE4]"
              >
                <span>{recommendation.subscription.nextActionLabel}</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            ) : (
              <div className="rounded-sm bg-[#14110F] border border-[#2B2521] p-3 text-[12.5px] leading-relaxed text-[#B4A99B]">
                <p className="text-[#E6DDD1] font-medium mb-1">
                  Следующее действие
                </p>
                <p>
                  Ссылка на страницу подписки будет добавлена перед публикацией.
                  {supportContact ? ` Контакт поддержки: ${supportContact}.` : ''}
                </p>
              </div>
            )}

            <p className="text-[11.5px] text-[#877B6D] leading-relaxed">
              Оформление и изменение расписания выполняются только на сайте магазина — ассистент не меняет подписку сам.
            </p>
          </article>
        ) : null}

        {/* State 3: Honest no-match state (no product card shown) */}
        {recommendation.type === 'none_found' ? (
          <div className="animate-espresso-in rounded-sm border border-[#2B2521] bg-[#191513] p-5 space-y-3">
            <div className="flex items-center gap-2 text-[#C69764]">
              <SearchX className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="text-[13px] font-medium">
                Подходящей позиции нет
              </span>
            </div>
            <p className="text-[13.5px] leading-relaxed text-[#C4B9AB]">
              {recommendation.note ||
                'В актуальном каталоге сейчас нет точного совпадения. Попробуйте уточнить вкусовой профиль, желаемую кислотность или способ заваривания.'}
            </p>
            <button
              type="button"
              onClick={() =>
                onAskAboutCatalog('Посоветуйте похожие доступные сорта из каталога')
              }
              className="text-[13px] font-medium text-[#C69764] hover:text-[#D8AA78] underline underline-offset-4 cursor-pointer"
            >
              Подобрать альтернативу из каталога
            </button>
          </div>
        ) : null}

        {/* State 4: Calm editorial idle state */}
        {recommendation.type === 'idle' ? (
          <div className="space-y-4">
            <div className="relative overflow-hidden rounded-sm border border-[#2B2521] bg-[#191513] aspect-[4/3]">
              {!placeholderFailed ? (
                <img
                  src={POUR_OVER_IMAGE}
                  alt="Стеклянная воронка V60 с горячим кофе на тёмной каменной стойке"
                  referrerPolicy="no-referrer"
                  onError={() => setPlaceholderFailed(true)}
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#231B15] to-[#120F0D] flex items-center justify-center">
                  <Coffee className="w-8 h-8 text-[#C69764]/60" aria-hidden="true" />
                </div>
              )}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#14110F]/80 via-transparent to-transparent"
              />
            </div>

            <div className="space-y-2">
              <p className="text-[13.5px] leading-[1.6] text-[#C4B9AB]">
                Здесь появятся до 3 подходящих сортов из каталога магазина или карточка кофейной подписки по ходу вашего диалога.
              </p>
              <p className="text-[12.5px] text-[#877B6D]">
                Факты о цене, обжарке и профиле берутся только из листа «Каталог», условия — из «Базы знаний».
              </p>
            </div>
          </div>
        ) : null}
      </div>

      {/* Bottom quick catalog link */}
      <div className="p-5 sm:p-6 pt-4 border-t border-[#25201C]">
        <button
          type="button"
          onClick={onOpenCatalog}
          className="w-full py-2.5 px-4 rounded-sm border border-[#322923] text-[13px] font-medium text-[#E6DDD1] hover:border-[#C69764] hover:text-[#C69764] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C69764]"
        >
          Открыть весь каталог
        </button>
      </div>
    </aside>
  );
}
