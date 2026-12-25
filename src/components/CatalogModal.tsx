import { ExternalLink, X } from 'lucide-react';
import { useState } from 'react';
import type { CatalogItem } from '../../shared/types.ts';
import { formatPrice, getSafeExternalUrl } from '../lib/safeUrl.ts';

const BEANS_IMAGE = '/src/assets/images/roast_beans_still_1798196627606.jpg';

interface CatalogModalProps {
  isOpen: boolean;
  items: CatalogItem[];
  mode: 'sheets' | 'demo';
  onClose: () => void;
  onAskAboutProduct: (name: string) => void;
}

export function CatalogModal({
  isOpen,
  items,
  mode,
  onClose,
  onAskAboutProduct,
}: CatalogModalProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="catalog-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[86vh] flex flex-col rounded-sm border border-[#2E2722] bg-[#14110F] overflow-hidden animate-espresso-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with subtle beans photography */}
        <div className="relative shrink-0 h-32 border-b border-[#2B2521] overflow-hidden bg-[#1A1512]">
          {!imgFailed ? (
            <img
              src={BEANS_IMAGE}
              alt="Свежеобжаренные кофейные зёрна на тёмном базальтовом камне"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover object-center opacity-55"
            />
          ) : null}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#14110F] via-[#14110F]/80 to-[#14110F]/45"
          />
          <div className="relative h-full px-6 flex items-center justify-between gap-4">
            <div>
              <p className="text-[12px] text-[#C69764] mb-1">
                {mode === 'demo' ? 'Тестовый каталог · демо-режим' : 'Лист «Каталог» · Google Sheets'}
              </p>
              <h2
                id="catalog-modal-title"
                className="font-display text-[30px] font-semibold text-[#F2ECE4]"
              >
                Ассортимент обжарщика
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть каталог"
              className="p-2 rounded-sm border border-[#3A312B] bg-[#14110F]/80 text-[#E6DDD1] hover:border-[#C69764] hover:text-[#C69764] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {items.length === 0 ? (
            <p className="text-[14px] text-[#9C9082]">
              Каталог сейчас пуст. Проверьте заполнение листа «Каталог».
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {items.map((item) => {
                const safeUrl = getSafeExternalUrl(item.ссылка_на_товар);
                return (
                  <article
                    key={item.название_сорта}
                    className="rounded-sm border border-[#2B2521] bg-[#1A1613] p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[12px] text-[#877B6D] mb-1.5">
                        <span>{item.страна}</span>
                        <span>{item.обжарка}</span>
                      </div>
                      <h3 className="font-display text-[22px] leading-[1.15] font-semibold text-[#F2ECE4] mb-2">
                        {item.название_сорта}
                      </h3>
                      <p className="text-[13px] leading-[1.55] text-[#B4A99B] mb-2.5">
                        {item.вкусовой_профиль}
                      </p>
                      <p className="text-[12px] text-[#877B6D]">
                        Способы: {item.способ_заваривания}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#26201C] flex items-center justify-between gap-3">
                      <div className="font-mono tabular-nums">
                        <span className="text-[16px] font-medium text-[#F2ECE4]">
                          {formatPrice(item.цена, item.валюта)}
                        </span>
                        <span className="text-[11.5px] text-[#877B6D] ml-2">
                          {item.вес_г} г
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onAskAboutProduct(item.название_сорта);
                            onClose();
                          }}
                          className="px-3 py-1.5 text-[12px] font-medium rounded-sm border border-[#3A312B] text-[#E6DDD1] hover:border-[#C69764] hover:text-[#C69764] transition-colors cursor-pointer"
                        >
                          Спросить
                        </button>
                        {safeUrl ? (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded-sm border border-[#3A312B] text-[#B4A99B] hover:border-[#C69764] hover:text-[#C69764] transition-colors"
                            aria-label={`Открыть ${item.название_сорта}`}
                          >
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          </a>
                        ) : null}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
