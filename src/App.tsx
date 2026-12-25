import { useCallback, useEffect, useState } from 'react';
import { STARTER_QUESTIONS } from '../shared/demoData.ts';
import {
  FIXED_CATEGORIES,
  MAX_HISTORY_MESSAGES,
  type AppMeta,
  type ChatApiResponse,
  type ChatMessage,
  type FixedCategory,
  type RecommendationPayload,
} from '../shared/types.ts';
import { AboutModal } from './components/AboutModal.tsx';
import { CatalogModal } from './components/CatalogModal.tsx';
import { CategoryPanel } from './components/CategoryPanel.tsx';
import { ChatPanel } from './components/ChatPanel.tsx';
import { RecommendationPanel } from './components/RecommendationPanel.tsx';
import { SetupModal } from './components/SetupModal.tsx';
import { TopBar } from './components/TopBar.tsx';

const STORAGE_KEY = 'coffee_sommelier_state_v1';

const IDLE_RECOMMENDATION: RecommendationPayload = {
  type: 'idle',
  products: [],
  subscription: null,
};

interface StoredState {
  messages: ChatMessage[];
  activeCategory: FixedCategory | null;
  recommendation: RecommendationPayload;
}

function loadStoredState(): StoredState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        messages: [],
        activeCategory: 'Подбор сорта',
        recommendation: IDLE_RECOMMENDATION,
      };
    }
    const parsed = JSON.parse(raw) as Partial<StoredState>;
    const validCat =
      parsed.activeCategory &&
      (FIXED_CATEGORIES as readonly string[]).includes(parsed.activeCategory)
        ? parsed.activeCategory
        : 'Подбор сорта';
    return {
      messages: Array.isArray(parsed.messages)
        ? parsed.messages.slice(-MAX_HISTORY_MESSAGES)
        : [],
      activeCategory: validCat,
      recommendation: parsed.recommendation || IDLE_RECOMMENDATION,
    };
  } catch {
    return {
      messages: [],
      activeCategory: 'Подбор сорта',
      recommendation: IDLE_RECOMMENDATION,
    };
  }
}

function nowTimeLabel(): string {
  return new Intl.DateTimeFormat('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());
}

function createId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const [initial] = useState<StoredState>(() => loadStoredState());
  const [meta, setMeta] = useState<AppMeta | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(initial.messages);
  const [activeCategory, setActiveCategory] = useState<FixedCategory | null>(
    initial.activeCategory
  );
  const [recommendation, setRecommendation] = useState<RecommendationPayload>(
    initial.recommendation
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(null);

  const [mobileTab, setMobileTab] = useState<'topics' | 'chat' | 'card'>('chat');
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/meta')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AppMeta | null) => {
        if (active && data) {
          setMeta(data);
        }
      })
      .catch(() => {
        // Silently rely on client defaults if meta fails briefly
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      const payload: StoredState = {
        messages: messages.slice(-MAX_HISTORY_MESSAGES),
        activeCategory,
        recommendation,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [messages, activeCategory, recommendation]);

  const sendMessage = useCallback(
    async (text: string, overrideCategory?: FixedCategory | null) => {
      const cleaned = text.trim();
      if (!cleaned || isLoading) return;

      const categoryToSend =
        overrideCategory !== undefined ? overrideCategory : activeCategory;

      const userMsg: ChatMessage = {
        id: createId(),
        role: 'user',
        content: cleaned,
        timestamp: nowTimeLabel(),
      };

      const historyPayload = messages
        .slice(-MAX_HISTORY_MESSAGES)
        .map((m) => ({ role: m.role, content: m.content }));

      setMessages((prev) => [...prev, userMsg].slice(-MAX_HISTORY_MESSAGES));
      setError(null);
      setLastFailedMessage(null);
      setIsLoading(true);
      setMobileTab('chat');

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: cleaned,
            activeCategory: categoryToSend,
            history: historyPayload,
          }),
        });

        const data = (await res.json()) as ChatApiResponse & { error?: string };
        if (!res.ok) {
          throw new Error(
            data?.error || 'Не удалось получить ответ от сервера.'
          );
        }

        // Auto-switch active category if user asked about another fixed topic (spec 2.3)
        if (
          data.detectedCategory !== 'вне темы' &&
          (FIXED_CATEGORIES as readonly string[]).includes(data.detectedCategory)
        ) {
          setActiveCategory(data.detectedCategory as FixedCategory);
        }

        const assistantMsg: ChatMessage = {
          id: createId(),
          role: 'assistant',
          content: data.reply,
          timestamp: nowTimeLabel(),
          category: data.detectedCategory,
          responseSource: data.responseSource,
          recommendation: data.recommendation,
        };

        setMessages((prev) =>
          [...prev, assistantMsg].slice(-MAX_HISTORY_MESSAGES)
        );
        setRecommendation(data.recommendation || IDLE_RECOMMENDATION);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Произошла ошибка при обращении к ассистенту.'
        );
        setLastFailedMessage(cleaned);
      } finally {
        setIsLoading(false);
      }
    },
    [activeCategory, isLoading, messages]
  );

  const handleSelectCategory = (category: FixedCategory) => {
    setActiveCategory(category);
  };

  const handlePickQuestion = (question: string, category: FixedCategory) => {
    setActiveCategory(category);
    void sendMessage(question, category);
  };

  const handleRetryLast = () => {
    if (!lastFailedMessage) return;
    const retryText = lastFailedMessage;
    setMessages((prev) => {
      const copy = [...prev];
      if (
        copy.length > 0 &&
        copy[copy.length - 1].role === 'user' &&
        copy[copy.length - 1].content === retryText
      ) {
        copy.pop();
      }
      return copy;
    });
    void sendMessage(retryText);
  };

  const handleResetChat = () => {
    setMessages([]);
    setRecommendation(IDLE_RECOMMENDATION);
    setError(null);
    setLastFailedMessage(null);
    setMobileTab('chat');
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const handleInspectRecommendation = (msg: ChatMessage) => {
    if (msg.recommendation) {
      setRecommendation(msg.recommendation);
      setMobileTab('card');
    }
  };

  const storeName = meta?.store.name || 'Кофейный обжарщик';
  const supportContact = meta?.store.supportContact || '';
  const allStarters = meta?.starterQuestions || STARTER_QUESTIONS;
  const currentStarters = activeCategory
    ? allStarters[activeCategory] || []
    : allStarters['Подбор сорта'] || [];
  const hasRecommendationBadge =
    recommendation.type === 'products' ||
    recommendation.type === 'subscription';

  return (
    <div className="h-dvh w-full flex flex-col bg-[#0F0D0C] text-[#F2ECE4] overflow-hidden">
      <TopBar
        storeName={storeName}
        hasMessages={messages.length > 0}
        onResetChat={handleResetChat}
        onOpenCatalog={() => setCatalogOpen(true)}
        onOpenSetup={() => setSetupOpen(true)}
        onOpenAbout={() => setAboutOpen(true)}
      />

      {/* Mobile 3-zone switcher (compact single row, well within 15% sticky cap) */}
      <div className="lg:hidden shrink-0 border-b border-[#2B2521] bg-[#14110F] px-3 py-1.5">
        <div className="grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => setMobileTab('topics')}
            className={`py-2 text-[12.5px] font-medium rounded-sm transition-colors whitespace-nowrap ${
              mobileTab === 'topics'
                ? 'bg-[#25201C] text-[#C69764]'
                : 'text-[#9C9082] hover:text-[#F2ECE4]'
            }`}
          >
            Темы
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('chat')}
            className={`py-2 text-[12.5px] font-medium rounded-sm transition-colors whitespace-nowrap ${
              mobileTab === 'chat'
                ? 'bg-[#25201C] text-[#C69764]'
                : 'text-[#9C9082] hover:text-[#F2ECE4]'
            }`}
          >
            Диалог
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('card')}
            className={`py-2 text-[12.5px] font-medium rounded-sm transition-colors whitespace-nowrap ${
              mobileTab === 'card'
                ? 'bg-[#25201C] text-[#C69764]'
                : 'text-[#9C9082] hover:text-[#F2ECE4]'
            }`}
          >
            {hasRecommendationBadge
              ? `Подбор (${
                  recommendation.type === 'products'
                    ? recommendation.products.length
                    : 1
                })`
              : 'Подбор'}
          </button>
        </div>
      </div>

      {/* Three-zone desktop workspace */}
      <main className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)_340px] xl:grid-cols-[288px_minmax(0,1fr)_380px]">
        <div
          className={`min-h-0 ${
            mobileTab === 'topics' ? 'block' : 'hidden'
          } lg:block`}
        >
          <CategoryPanel
            activeCategory={activeCategory}
            starterQuestions={allStarters}
            mode={meta?.mode || 'demo'}
            supportContact={supportContact}
            onSelectCategory={handleSelectCategory}
            onPickQuestion={handlePickQuestion}
            onOpenSetup={() => setSetupOpen(true)}
            onOpenCatalog={() => setCatalogOpen(true)}
            onOpenAbout={() => setAboutOpen(true)}
          />
        </div>

        <div
          className={`min-h-0 ${
            mobileTab === 'chat' ? 'block' : 'hidden'
          } lg:block`}
        >
          <ChatPanel
            messages={messages}
            activeCategory={activeCategory}
            starterQuestions={currentStarters}
            isLoading={isLoading}
            error={error}
            lastFailedMessage={lastFailedMessage}
            onSendMessage={(text) => void sendMessage(text)}
            onRetryLast={handleRetryLast}
            onInspectRecommendation={handleInspectRecommendation}
          />
        </div>

        <div
          className={`min-h-0 ${
            mobileTab === 'card' ? 'block' : 'hidden'
          } lg:block`}
        >
          <RecommendationPanel
            recommendation={recommendation}
            supportContact={supportContact}
            onOpenCatalog={() => setCatalogOpen(true)}
            onAskAboutCatalog={(prompt) => void sendMessage(prompt)}
          />
        </div>
      </main>

      <CatalogModal
        isOpen={catalogOpen}
        items={meta?.catalog || []}
        mode={meta?.mode || 'demo'}
        onClose={() => setCatalogOpen(false)}
        onAskAboutProduct={(name) =>
          void sendMessage(`Расскажите подробнее о сорте ${name} и под какой способ заваривания он лучше подходит`)
        }
      />

      <SetupModal
        isOpen={setupOpen}
        meta={meta}
        onClose={() => setSetupOpen(false)}
      />

      <AboutModal
        isOpen={aboutOpen}
        store={meta?.store || null}
        onClose={() => setAboutOpen(false)}
      />
    </div>
  );
}
