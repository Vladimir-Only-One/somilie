import { X } from 'lucide-react';
import type { StoreConfig } from '../../shared/types.ts';

interface AboutModalProps {
  isOpen: boolean;
  store: StoreConfig | null;
  onClose: () => void;
}

export function AboutModal({ isOpen, store, onClose }: AboutModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-sm border border-[#2E2722] bg-[#14110F] overflow-hidden animate-espresso-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-[#2B2521] flex items-center justify-between gap-4">
          <h2
            id="about-modal-title"
            className="font-display text-[26px] font-semibold text-[#F2ECE4]"
          >
            О консультанте
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно"
            className="p-2 rounded-sm border border-[#3A312B] text-[#E6DDD1] hover:border-[#C69764] hover:text-[#C69764] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-[14px] leading-relaxed text-[#C4B9AB]">
          <p>
            <strong className="text-[#F2ECE4]">Кофейный сомелье</strong> — консультант онлайн-магазина «{store?.name || 'Кофейный обжарщик'}». Работает по пяти темам: подбор сорта, помол, подписка, хранение и доставка с оплатой.
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-[13.5px]">
            <li>Консультирует только по данным «Базы знаний» и «Каталога».</li>
            <li>Не оформляет заказы, не принимает оплату и не изменяет подписку.</li>
            <li>Не даёт медицинских рекомендаций о кофеине и отклоняет вопросы вне темы магазина.</li>
            <li>Сохраняет последние 20 сообщений только в памяти вашего браузера (localStorage).</li>
          </ul>
          {store?.supportContact ? (
            <p className="text-[13px] pt-2 border-t border-[#25201C] text-[#E6DDD1]">
              Поддержка магазина: {store.supportContact}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
