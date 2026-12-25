import { Check, Copy, Download, X } from 'lucide-react';
import { useState } from 'react';
import { DEMO_CATALOG_ITEMS, DEMO_KB_ROWS } from '../../shared/demoData.ts';
import type { AppMeta } from '../../shared/types.ts';

interface SetupModalProps {
  isOpen: boolean;
  meta: AppMeta | null;
  onClose: () => void;
}

type TemplateId = 'kb' | 'catalog' | 'logs';

const TEMPLATES: Array<{
  id: TemplateId;
  title: string;
  filename: string;
  columns: string;
  note: string;
}> = [
  {
    id: 'kb',
    title: 'База знаний',
    filename: 'baza_znaniy_template.csv',
    columns: 'category, question, answer, tags',
    note: '20 готовых строк по всем 5 темам.',
  },
  {
    id: 'catalog',
    title: 'Каталог',
    filename: 'katalog_template.csv',
    columns:
      'название_сорта, страна, вкусовой_профиль, цена, ссылка_на_товар, способ_заваривания, вес_г, валюта, обжарка',
    note: '8 тестовых сортов с полным профилем.',
  },
  {
    id: 'logs',
    title: 'Логи',
    filename: 'logi_template.csv',
    columns:
      'дата_и_время, текст_вопроса, категория, ответ_из_базы_или_общий',
    note: 'Пустой лист с точными заголовками.',
  },
];

function getTemplateRows(id: TemplateId): string[][] {
  if (id === 'kb') {
    return [
      ['category', 'question', 'answer', 'tags'],
      ...DEMO_KB_ROWS.map((row) => [
        row.category,
        row.question,
        row.answer,
        row.tags,
      ]),
    ];
  }
  if (id === 'catalog') {
    return [
      [
        'название_сорта',
        'страна',
        'вкусовой_профиль',
        'цена',
        'ссылка_на_товар',
        'способ_заваривания',
        'вес_г',
        'валюта',
        'обжарка',
      ],
      ...DEMO_CATALOG_ITEMS.map((item) => [
        item.название_сорта,
        item.страна,
        item.вкусовой_профиль,
        item.цена,
        item.ссылка_на_товар,
        item.способ_заваривания,
        item.вес_г,
        item.валюта,
        item.обжарка,
      ]),
    ];
  }
  return [
    [
      'дата_и_время',
      'текст_вопроса',
      'категория',
      'ответ_из_базы_или_общий',
    ],
  ];
}

function escapeCsvCell(raw: string): string {
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r;]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function escapeTsvCell(raw: string): string {
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return safe.replace(/\t/g, ' ').replace(/\r?\n/g, ' ');
}

function triggerClientCsvDownload(id: TemplateId, filename: string) {
  const rows = getTemplateRows(id);
  const csvContent =
    '\uFEFF' +
    rows.map((r) => r.map(escapeCsvCell).join(',')).join('\r\n') +
    '\r\n';
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SetupModal({ isOpen, meta, onClose }: SetupModalProps) {
  const [copiedId, setCopiedId] = useState<TemplateId | null>(null);
  const [downloadedId, setDownloadedId] = useState<TemplateId | null>(null);

  if (!isOpen) return null;

  const handleDownload = (id: TemplateId, filename: string) => {
    triggerClientCsvDownload(id, filename);
    setDownloadedId(id);
    setTimeout(() => {
      setDownloadedId((prev) => (prev === id ? null : prev));
    }, 2500);
  };

  const handleCopyTsv = async (id: TemplateId) => {
    const rows = getTemplateRows(id);
    const tsv = rows.map((r) => r.map(escapeTsvCell).join('\t')).join('\n');
    try {
      await navigator.clipboard.writeText(tsv);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2500);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = tsv;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2500);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="setup-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[86vh] flex flex-col rounded-sm border border-[#2E2722] bg-[#14110F] overflow-hidden animate-espresso-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 px-6 py-5 border-b border-[#2B2521] flex items-start justify-between gap-4">
          <div>
            <p className="text-[12px] text-[#C69764] mb-1">
              {meta?.mode === 'sheets'
                ? 'Подключено · Google Sheets'
                : 'Демо-режим · тестовые данные'}
            </p>
            <h2
              id="setup-modal-title"
              className="font-display text-[28px] font-semibold text-[#F2ECE4]"
            >
              Подключение таблицы Google Sheets
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно"
            className="p-2 rounded-sm border border-[#3A312B] text-[#E6DDD1] hover:border-[#C69764] hover:text-[#C69764] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-[14px] leading-relaxed text-[#C4B9AB]">
          {meta ? (
            <div className="rounded-sm border border-[#2B2521] bg-[#1A1613] p-4 space-y-1.5 text-[13px]">
              <p className="text-[#F2ECE4] font-medium">
                {meta.modeReason}
              </p>
              <p className="text-[#877B6D] font-mono tabular-nums">
                Строк в базе: {meta.kbCount} · Позиций в каталоге: {meta.catalogCount} · Кеш: {meta.cacheTtlSeconds} сек
              </p>
            </div>
          ) : null}

          <div className="space-y-3">
            <h3 className="text-[15px] font-semibold text-[#F2ECE4]">
              1. Скопируйте данные в листы или скачайте CSV
            </h3>
            <p className="text-[13px] text-[#9C9082]">
              Самый быстрый способ: нажмите <strong className="text-[#E6DDD1]">«Скопировать»</strong>, откройте нужный лист в Google Sheets, выберите ячейку <strong className="text-[#E6DDD1]">A1</strong> и нажмите <strong className="text-[#E6DDD1]">Ctrl+V</strong> (или ⌘+V).
            </p>

            <div className="divide-y divide-[#25201C] border-y border-[#25201C]">
              {TEMPLATES.map((tpl) => {
                const isCopied = copiedId === tpl.id;
                const isDownloaded = downloadedId === tpl.id;
                return (
                  <div
                    key={tpl.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[#F2ECE4]">{tpl.title}</p>
                      <p className="font-mono text-[11.5px] text-[#877B6D] mt-0.5 break-words">
                        {tpl.columns}
                      </p>
                      <p className="text-[12px] text-[#9C9082] mt-1">
                        {tpl.note}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleCopyTsv(tpl.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 text-[12px] font-medium rounded-sm transition-colors whitespace-nowrap cursor-pointer ${
                          isCopied
                            ? 'bg-[#C69764] text-[#14100D]'
                            : 'bg-[#C69764]/15 border border-[#C69764]/45 text-[#E6DDD1] hover:bg-[#C69764]/25'
                        }`}
                      >
                        {isCopied ? (
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{isCopied ? 'Скопировано' : 'Скопировать'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownload(tpl.id, tpl.filename)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-[12px] font-medium rounded-sm border border-[#3A312B] text-[#E6DDD1] hover:border-[#C69764] hover:text-[#C69764] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {isDownloaded ? (
                          <Check className="w-3.5 h-3.5 text-[#C69764]" aria-hidden="true" />
                        ) : (
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{isDownloaded ? 'Готово' : 'CSV'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-[15px] font-semibold text-[#F2ECE4]">
              2. Настройте сервисный аккаунт и Secrets
            </h3>
            <ol className="list-decimal pl-5 space-y-1.5 text-[13px]">
              <li>
                В Google Cloud включите Google Sheets API, создайте сервисный аккаунт и скачайте его JSON-ключ.
              </li>
              <li>
                Выдайте email сервисного аккаунта доступ «Редактор» к таблице (нужен для записи в лист «Логи»).
              </li>
              <li>
                В панели <strong className="text-[#F2ECE4]">Settings → Secrets</strong> задайте серверные переменные окружения:
                <span className="block font-mono text-[12px] text-[#C69764] mt-1">
                  GOOGLE_SHEETS_SPREADSHEET_ID · GOOGLE_SERVICE_ACCOUNT_JSON · CACHE_REFRESH_TOKEN
                </span>
              </li>
              <li>
                Параметры магазина задаются там же: <span className="font-mono text-[12px] text-[#E6DDD1]">STORE_NAME, STORE_CURRENCY, STORE_SUBSCRIPTION_URL, STORE_SUPPORT_CONTACT</span>.
              </li>
            </ol>
          </div>

          <p className="text-[12px] text-[#877B6D] border-t border-[#25201C] pt-4">
            Публичного входа в систему нет — доступ к таблице и модели работает только на серверной стороне. Подробная инструкция также сохранена в файле <span className="font-mono">GOOGLE_SHEETS_SETUP.md</span>.
          </p>
        </div>
      </div>
    </div>
  );
}
