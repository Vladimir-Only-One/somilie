import { RotateCcw } from 'lucide-react';

interface TopBarProps {
  storeName: string;
  onResetChat: () => void;
  onOpenCatalog: () => void;
  onOpenSetup: () => void;
  onOpenAbout: () => void;
  hasMessages: boolean;
}

export function TopBar({
  storeName,
  onResetChat,
  onOpenCatalog,
  onOpenSetup,
  onOpenAbout,
  hasMessages,
}: TopBarProps) {
  return (
    <header className="shrink-0 h-16 border-b border-[#2B2521] bg-[#0F0D0C]/95 backdrop-blur-sm px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sm:gap-8">
      {/* Zone 1: Single-line brand wordmark */}
      <button
        type="button"
        onClick={onResetChat}
        className="font-display text-[22px] sm:text-[26px] font-semibold tracking-[0.01em] text-[#F2ECE4] hover:text-[#C69764] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C69764] rounded-sm"
      >
        {storeName}
      </button>

      {/* Zone 2: Clean single-line navigation links */}
      <nav
        aria-label="Навигация"
        className="hidden md:flex items-center gap-6 text-[13px] font-medium text-[#B4A99B]"
      >
        <button
          type="button"
          onClick={onOpenCatalog}
          className="hover:text-[#F2ECE4] transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C69764] rounded-sm"
        >
          Каталог
        </button>
        <button
          type="button"
          onClick={onOpenSetup}
          className="hover:text-[#F2ECE4] transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C69764] rounded-sm"
        >
          Таблица Sheets
        </button>
        <button
          type="button"
          onClick={onOpenAbout}
          className="hover:text-[#F2ECE4] transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C69764] rounded-sm"
        >
          О консультанте
        </button>
      </nav>

      {/* Zone 3: Single primary action */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onResetChat}
          disabled={!hasMessages}
          className="inline-flex items-center gap-2 px-4 py-2 text-[13px] font-medium rounded-sm border border-[#3A312B] bg-[#171412] text-[#F2ECE4] hover:border-[#C69764] hover:text-[#C69764] disabled:opacity-45 disabled:hover:border-[#3A312B] disabled:hover:text-[#F2ECE4] disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C69764]"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Новый диалог</span>
        </button>
      </div>
    </header>
  );
}
