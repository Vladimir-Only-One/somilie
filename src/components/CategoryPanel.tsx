import { ArrowUpRight, Info } from 'lucide-react';
import { FIXED_CATEGORIES, type FixedCategory } from '../../shared/types.ts';

interface CategoryPanelProps {
  activeCategory: FixedCategory | null;
  starterQuestions: Record<FixedCategory, string[]>;
  mode: 'sheets' | 'demo';
  supportContact: string;
  onSelectCategory: (category: FixedCategory) => void;
  onPickQuestion: (question: string, category: FixedCategory) => void;
  onOpenSetup: () => void;
  onOpenCatalog: () => void;
  onOpenAbout: () => void;
}

export function CategoryPanel({
  activeCategory,
  starterQuestions,
  mode,
  supportContact,
  onSelectCategory,
  onPickQuestion,
  onOpenSetup,
  onOpenCatalog,
  onOpenAbout,
}: CategoryPanelProps) {
  return (
    <aside className="h-full flex flex-col justify-between bg-[#14110F] lg:border-r border-[#2B2521] overflow-y-auto">
      <div className="p-5 sm:p-6">
        <div className="flex items-baseline justify-between mb-4">
          <h2 className="font-display text-[22px] font-semibold text-[#F2ECE4] tracking-[0.01em]">
            Темы консультации
          </h2>
          <span className="font-mono text-[11px] tabular-nums text-[#877B6D]">
            05
          </span>
        </div>

        <p className="text-[13px] leading-relaxed text-[#9C9082] mb-5">
          Выберите стартовую тему — вопросы можно менять свободно в любой момент диалога.
        </p>

        <nav aria-label="Темы консультации" className="divide-y divide-[#25201C] border-y border-[#25201C]">
          {FIXED_CATEGORIES.map((category, idx) => {
            const isActive = activeCategory === category;
            const questions = starterQuestions[category] || [];

            return (
              <div key={category} className="py-1">
                <button
                  type="button"
                  onClick={() => onSelectCategory(category)}
                  className={`w-full text-left py-3 px-2.5 rounded-sm transition-colors flex items-baseline justify-between gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C69764] ${
                    isActive
                      ? 'bg-[#1E1A17] text-[#F2ECE4]'
                      : 'text-[#C4B9AB] hover:text-[#F2ECE4] hover:bg-[#191513]'
                  }`}
                >
                  <span className="flex items-baseline gap-2.5 min-w-0">
                    <span
                      className={`font-mono text-[11px] tabular-nums shrink-0 ${
                        isActive ? 'text-[#C69764]' : 'text-[#73675B]'
                      }`}
                    >
                      0{idx + 1}
                    </span>
                    <span className="text-[14px] font-medium truncate">
                      {category}
                    </span>
                  </span>
                  {isActive ? (
                    <span className="text-[11px] text-[#C69764] shrink-0">
                      выбрана
                    </span>
                  ) : null}
                </button>

                {isActive && questions.length > 0 ? (
                  <div className="pt-2 pb-2.5 pl-8 pr-2 space-y-1.5">
                    {questions.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => onPickQuestion(q, category)}
                        className="w-full text-left text-[12.5px] leading-[1.45] text-[#B4A99B] hover:text-[#C69764] transition-colors py-1 flex items-start justify-between gap-2 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C69764] rounded-sm"
                      >
                        <span>{q}</span>
                        <ArrowUpRight
                          className="w-3.5 h-3.5 shrink-0 mt-0.5 opacity-40 group-hover:opacity-100 transition-opacity"
                          aria-hidden="true"
                        />
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </nav>

        {/* Mobile-only quick links (mirroring TopBar hidden nav) */}
        <div className="mt-5 flex flex-wrap gap-4 text-[13px] text-[#B4A99B] md:hidden">
          <button
            type="button"
            onClick={onOpenCatalog}
            className="underline underline-offset-4 decoration-[#3A312B] hover:text-[#F2ECE4]"
          >
            Каталог
          </button>
          <button
            type="button"
            onClick={onOpenSetup}
            className="underline underline-offset-4 decoration-[#3A312B] hover:text-[#F2ECE4]"
          >
            Таблица Sheets
          </button>
          <button
            type="button"
            onClick={onOpenAbout}
            className="underline underline-offset-4 decoration-[#3A312B] hover:text-[#F2ECE4]"
          >
            О консультанте
          </button>
        </div>
      </div>

      {/* Footer note: explicit consultation-only notice + honest Demo Mode banner */}
      <div className="p-5 sm:p-6 pt-4 border-t border-[#25201C] space-y-4">
        {mode === 'demo' ? (
          <div className="rounded-sm border border-[#C69764]/35 bg-[#C69764]/[0.07] p-3.5">
            <div className="flex items-start gap-2.5">
              <Info
                className="w-4 h-4 text-[#C69764] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="text-[12px] leading-relaxed text-[#E6DDD1]">
                <p className="font-semibold text-[#C69764] mb-1">
                  Демо-режим
                </p>
                <p className="text-[#CFC4B6]">
                  Используются тестовые данные базы знаний и каталога.
                </p>
                <button
                  type="button"
                  onClick={onOpenSetup}
                  className="mt-2 text-[#C69764] underline underline-offset-4 hover:text-[#D8AA78] transition-colors cursor-pointer"
                >
                  Подключить Google Sheets
                </button>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-[12px] text-[#9C9082]">
            Источник данных: Google Sheets · кеш 3 мин
          </p>
        )}

        <p className="text-[12px] leading-relaxed text-[#877B6D]">
          Ассистент консультирует. Оформление и изменение подписки — на сайте магазина или через поддержку
          {supportContact ? ` (${supportContact})` : ''}.
        </p>
      </div>
    </aside>
  );
}
