import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import { STARTER_QUESTIONS } from './shared/demoData.ts';
import {
  FIXED_CATEGORIES,
  MAX_HISTORY_MESSAGES,
  MAX_MESSAGE_LENGTH,
  TOO_LONG_MESSAGE_ERROR,
  type AppMeta,
  type ChatApiResponse,
  type ChatRequestBody,
  type FixedCategory,
  type StoreConfig,
} from './shared/types.ts';
import {
  appendLogRowWithTimeout,
  buildTemplateCsv,
  clearSheetsCache,
  formatMoscowTimestamp,
  getCacheTtlSeconds,
  getSheetsData,
} from './server/sheets.ts';
import { runSommelierTurn } from './server/sommelier.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD =
  process.env.NODE_ENV === 'production' || process.env.AMVERA === '1';

function getStoreConfig(): StoreConfig {
  return {
    name: (process.env.STORE_NAME || '').trim() || 'Кофейный обжарщик',
    currency: (process.env.STORE_CURRENCY || '').trim() || 'RUB',
    subscriptionUrl: (process.env.STORE_SUBSCRIPTION_URL || '').trim(),
    supportContact: (process.env.STORE_SUPPORT_CONTACT || '').trim(),
  };
}

function isValidFixedCategory(val: unknown): val is FixedCategory {
  return (
    typeof val === 'string' &&
    (FIXED_CATEGORIES as readonly string[]).includes(val)
  );
}

function timingSafeMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  // GET /api/meta — store settings, mode, cache timestamp, starter questions, full catalog
  app.get('/api/meta', async (_req: Request, res: Response) => {
    try {
      const sheets = await getSheetsData();
      const meta: AppMeta = {
        store: getStoreConfig(),
        mode: sheets.mode,
        modeReason: sheets.modeReason,
        kbCount: sheets.kb.length,
        catalogCount: sheets.catalog.length,
        cacheUpdatedAt: new Date(sheets.updatedAt).toISOString(),
        cacheTtlSeconds: getCacheTtlSeconds(),
        categories: FIXED_CATEGORIES,
        starterQuestions: STARTER_QUESTIONS,
        catalog: sheets.catalog,
      };
      res.json(meta);
    } catch (err) {
      console.error('[api/meta] error:', err);
      res.status(500).json({ error: 'Не удалось загрузить настройки приложения.' });
    }
  });

  // POST /api/chat — validate input, run sommelier via Gemini, append log with 1500ms timeout
  app.post('/api/chat', async (req: Request, res: Response) => {
    const body = (req.body || {}) as Partial<ChatRequestBody>;
    const rawMessage = typeof body.message === 'string' ? body.message : '';
    const trimmedMessage = rawMessage.trim();

    // Per spec 2.2: empty / whitespace messages are never sent or logged
    if (!trimmedMessage) {
      res.status(400).json({ error: 'Введите сообщение.' });
      return;
    }

    // Per spec 3.1: strict 1000 character limit
    if (trimmedMessage.length > MAX_MESSAGE_LENGTH) {
      res.status(400).json({ error: TOO_LONG_MESSAGE_ERROR });
      return;
    }

    const activeCategory: FixedCategory | null = isValidFixedCategory(
      body.activeCategory
    )
      ? body.activeCategory
      : null;

    const history = Array.isArray(body.history)
      ? body.history
          .filter(
            (item): item is { role: 'user' | 'assistant'; content: string } =>
              Boolean(item) &&
              (item.role === 'user' || item.role === 'assistant') &&
              typeof item.content === 'string' &&
              item.content.trim().length > 0
          )
          .slice(-MAX_HISTORY_MESSAGES)
          .map((item) => ({
            role: item.role,
            content: item.content.slice(0, MAX_MESSAGE_LENGTH),
          }))
      : [];

    try {
      const sheets = await getSheetsData();
      const store = getStoreConfig();

      const result = await runSommelierTurn({
        message: trimmedMessage,
        activeCategory,
        history,
        kb: sheets.kb,
        catalog: sheets.catalog,
        store,
      });

      // Log append with 1500ms timeout per spec 1.4 — never breaks user response
      const logStatus = await appendLogRowWithTimeout(
        {
          timestamp: formatMoscowTimestamp(new Date()),
          questionText: trimmedMessage,
          category: result.detectedCategory,
          source: result.responseSource,
        },
        sheets.mode
      );

      const responsePayload: ChatApiResponse = {
        reply: result.reply,
        detectedCategory: result.detectedCategory,
        responseSource: result.responseSource,
        recommendation: result.recommendation,
        mode: sheets.mode,
        logStatus,
      };

      res.json(responsePayload);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('[api/chat] error:', msg);

      if (msg === 'MISSING_GEMINI_API_KEY') {
        res.status(503).json({
          error:
            'Серверу не передана переменная GEMINI_API_KEY. Проверьте настройки Secrets.',
        });
        return;
      }
      if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
        res.status(502).json({
          error:
            'Ошибка доступа к модели Gemini. Проверьте корректность GEMINI_API_KEY в Settings > Secrets.',
        });
        return;
      }
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error:
            'Превышен лимит запросов к модели Gemini. Пожалуйста, попробуйте через минуту.',
        });
        return;
      }

      res.status(500).json({
        error:
          'Не удалось получить ответ от кофейного сомелье. Пожалуйста, попробуйте ещё раз.',
      });
    }
  });

  // POST /api/cache/refresh — protected by CACHE_REFRESH_TOKEN (no public reset button)
  app.post('/api/cache/refresh', (req: Request, res: Response) => {
    const expectedToken = (process.env.CACHE_REFRESH_TOKEN || '').trim();
    if (!expectedToken) {
      res.status(503).json({
        error: 'Эндпоинт сброса кеша отключён: не задан CACHE_REFRESH_TOKEN.',
      });
      return;
    }

    const authHeader = req.headers.authorization || '';
    const bearer = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';
    const customHeader =
      typeof req.headers['x-cache-token'] === 'string'
        ? req.headers['x-cache-token'].trim()
        : '';
    const provided = bearer || customHeader;

    if (!provided || !timingSafeMatch(provided, expectedToken)) {
      res.status(403).json({ error: 'Неверный токен доступа.' });
      return;
    }

    clearSheetsCache();
    res.json({ ok: true, message: 'Кеш таблиц Google Sheets сброшен.' });
  });

  // GET /api/templates/:sheet — downloadable UTF-8 BOM CSV templates for Google Sheets setup
  app.get('/api/templates/:sheet', (req: Request, res: Response) => {
    const sheet = req.params.sheet;
    if (sheet !== 'kb' && sheet !== 'catalog' && sheet !== 'logs') {
      res.status(404).json({ error: 'Шаблон не найден.' });
      return;
    }
    const { filename, content } = buildTemplateCsv(sheet);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(content);
  });

  // Mount Vite middleware in dev, serve dist/ in production
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[server] Кофейный сомелье running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[server] fatal startup error:', err);
  process.exit(1);
});
