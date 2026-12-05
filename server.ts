import 'dotenv/config';
import express, { type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
import { sanitizeGeneratedColors } from './src/utils/themePalette.ts';
import { parseHtmlToWebpageBlueprint } from './src/utils/webpageImporter.ts';
import { validateExternalWebpageUrl } from './src/utils/urlSecurity.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const MAX_IMPORT_REDIRECTS = 3;

interface ChildSummaryInput {
  type?: string;
  name?: string;
  content?: string;
}

interface SmartLayoutRequestBody {
  node?: {
    id?: string;
    type?: string;
    name?: string;
    className?: string;
    childrenSummary?: ChildSummaryInput[];
  };
  goal?: string;
}

interface SmartLayoutSuggestion {
  name: string;
  description: string;
  classes: string;
  patternType: string;
}

interface ThemePaletteVariableInput {
  name?: string;
  label?: string;
  value?: string;
  category?: string;
}

interface ThemePaletteRequestBody {
  prompt?: string;
  baseColor?: string;
  currentVariables?: ThemePaletteVariableInput[];
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function requireGeminiClient(res: Response): GoogleGenAI | null {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'Brak klucza GEMINI_API_KEY po stronie serwera. Skonfiguruj go w panelu Settings > Secrets.',
    });
    return null;
  }
  return ai;
}

function stripJsonMarkdownFence(raw: string): string {
  const trimmed = raw.trim();
  const fenced = /^```(?:json)?\s*\n?([\s\S]*?)\n?```$/i.exec(trimmed);
  return fenced ? fenced[1].trim() : trimmed;
}

function sendAiRouteError(res: Response, actionLabel: string, err: unknown): void {
  const message =
    err instanceof Error ? err.message : 'Nieznany błąd wywołania Gemini API.';
  const rawStatus = (err as { status?: unknown })?.status;
  const status =
    typeof rawStatus === 'number' && rawStatus >= 400 && rawStatus < 600
      ? rawStatus
      : 500;
  res.status(status).json({
    error: `Nie udało się ${actionLabel}: ${message}`,
  });
}

async function fetchExternalHtmlSafely(
  initialUrl: URL
): Promise<
  | { ok: true; html: string; finalUrl: string }
  | { ok: false; status: number; error: string }
> {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= MAX_IMPORT_REDIRECTS; hop += 1) {
    const response = await fetch(currentUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(10000),
      headers: {
        'User-Agent': 'ReactUIStudio-WebpageImporter/1.0',
        Accept: 'text/html,application/xhtml+xml',
      },
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        return {
          ok: false,
          status: 422,
          error: 'Przekierowanie HTTP nie zawiera docelowego adresu.',
        };
      }
      const nextValidation = validateExternalWebpageUrl(
        new URL(location, currentUrl).toString()
      );
      if (!nextValidation.ok) {
        return {
          ok: false,
          status: nextValidation.status,
          error: nextValidation.error,
        };
      }
      currentUrl = nextValidation.url;
      continue;
    }

    if (!response.ok) {
      return {
        ok: false,
        status: 422,
        error: `Strona zwróciła kod HTTP ${response.status}. Możesz wkleić HTML ręcznie, jeśli strona blokuje skanowanie.`,
      };
    }

    const html = await response.text();
    if (!html.trim()) {
      return {
        ok: false,
        status: 422,
        error: 'Pobrana odpowiedź HTML jest pusta.',
      };
    }

    return {
      ok: true,
      html,
      finalUrl: response.url || currentUrl.toString(),
    };
  }

  return {
    ok: false,
    status: 422,
    error: 'Przekroczono maksymalną liczbę przekierowań HTTP.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/ai/smart-layout', async (req, res) => {
    const body = (req.body || {}) as SmartLayoutRequestBody;
    const node = body.node;

    if (!node || typeof node !== 'object' || typeof node.type !== 'string') {
      res.status(400).json({
        error: 'Nieprawidłowe dane kontenera wejściowego.',
      });
      return;
    }

    if (node.type !== 'Container' && node.type !== 'Grid') {
      res.status(400).json({
        error: 'Smart Layout obsługuje kontenery typu Container lub Grid.',
      });
      return;
    }

    const ai = requireGeminiClient(res);
    if (!ai) return;

    const childrenList = Array.isArray(node.childrenSummary)
      ? node.childrenSummary
          .slice(0, 12)
          .map(
            (child, idx) =>
              `${idx + 1}. type=${child.type || 'Element'}, name="${child.name || ''}", content="${(child.content || '').slice(0, 60)}"`
          )
          .join('\n')
      : 'Brak dzieci (pusty kontener)';

    const goalLine =
      typeof body.goal === 'string' && body.goal.trim()
        ? `User layout goal/pattern hint: "${body.goal.trim()}"`
        : 'Suggest versatile responsive Tailwind CSS layout patterns suited to these child elements.';

    const promptText = [
      `Selected node: id="${node.id || 'container'}", type=${node.type}, name="${node.name || 'Kontener'}"`,
      `Current classes: "${node.className || ''}"`,
      `Direct children:\n${childrenList}`,
      goalLine,
    ].join('\n\n');

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: promptText,
        config: {
          systemInstruction:
            'You are a senior Tailwind CSS layout architect inside a visual React UI editor. Given a selected container node and its direct children, propose 3 to 4 practical Tailwind CSS v4 layout and auto-alignment class combinations for patterns such as "Centered card", "Sidebar-content layout", "Responsive feature grid", "Toolbar / header row", "Auto-align items-center", or "Justify-between distribution" based on the child structure and user hierarchy prompt. Keep every `classes` string strictly valid single-line Tailwind CSS utility classes (flex/grid, gap, items-*, justify-*, padding, max-w, rounded, border, shadow where helpful). Write concise, clear pattern names and helpful Polish or clear UI descriptions.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: {
                  type: Type.STRING,
                  description:
                    'Short pattern name, e.g. "Centered card" or "Sidebar-content layout".',
                },
                description: {
                  type: Type.STRING,
                  description:
                    'Concise 1-sentence explanation of how this layout arranges children.',
                },
                classes: {
                  type: Type.STRING,
                  description:
                    'Space-separated Tailwind CSS classes ready to apply to the container.',
                },
                patternType: {
                  type: Type.STRING,
                  description:
                    'Short layout tag such as Flex Row, Flex Col, Grid, or Centered.',
                },
              },
              required: ['name', 'description', 'classes', 'patternType'],
            },
          },
        },
      });

      const rawJson = stripJsonMarkdownFence(response.text ?? '[]');
      const parsed = JSON.parse(rawJson) as SmartLayoutSuggestion[];
      const suggestions = Array.isArray(parsed)
        ? parsed
            .filter(
              (item) =>
                item &&
                typeof item.name === 'string' &&
                typeof item.classes === 'string' &&
                item.classes.trim().length > 0
            )
            .slice(0, 4)
            .map((item) => ({
              name: item.name.trim(),
              description: (item.description || '').trim(),
              classes: item.classes.replace(/\s+/g, ' ').trim(),
              patternType: (item.patternType || 'Layout').trim(),
            }))
        : [];

      if (suggestions.length === 0) {
        res.status(502).json({
          error: 'Model nie zwrócił poprawnych propozycji układu.',
        });
        return;
      }

      res.json({ suggestions });
    } catch (err: unknown) {
      sendAiRouteError(res, 'wygenerować sugestii Smart Layout', err);
    }
  });

  app.post('/api/ai/theme-palette', async (req, res) => {
    const body = (req.body || {}) as ThemePaletteRequestBody;
    const stylePrompt =
      typeof body.prompt === 'string' ? body.prompt.trim() : '';
    const baseColor =
      typeof body.baseColor === 'string' ? body.baseColor.trim() : '';

    if (!stylePrompt && !baseColor) {
      res.status(400).json({
        error: 'Podaj opis stylu (np. "warm autumn") lub wybierz kolor bazowy.',
      });
      return;
    }

    const ai = requireGeminiClient(res);
    if (!ai) return;

    const existingColorVars = Array.isArray(body.currentVariables)
      ? body.currentVariables
          .filter(
            (v) =>
              v &&
              v.category === 'color' &&
              typeof v.name === 'string' &&
              v.name.trim().startsWith('--')
          )
          .slice(0, 12)
      : [];

    const existingVarsSummary =
      existingColorVars.length > 0
        ? existingColorVars
            .map(
              (v) =>
                `${v.name} (label="${v.label || ''}", current="${v.value || ''}")`
            )
            .join('\n')
        : '--color-primary\n--color-secondary\n--color-surface';

    const userSpec = [
      stylePrompt ? `Style / mood descriptor: "${stylePrompt}"` : '',
      baseColor ? `Anchor base hex color: "${baseColor}"` : '',
      `Existing global CSS color variables to update cohesively:\n${existingVarsSummary}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: userSpec,
        config: {
          systemInstruction:
            'You are a senior UI color-system designer. Generate a cohesive, high-contrast, accessible 6-digit hex color palette (#RRGGBB) for a web application design system. Always include updated values for every existing CSS color variable provided in the prompt (keeping their exact `--` variable names), and optionally add 1-2 complementary tokens like `--color-accent` or `--color-on-surface` when useful. Ensure `--color-surface` and `--color-primary` / `--color-secondary` have harmonious visual balance and readable contrast.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              paletteName: {
                type: Type.STRING,
                description: 'Short evocative palette title, e.g. "Warm Autumn Amber".',
              },
              rationale: {
                type: Type.STRING,
                description: 'One concise sentence explaining the color harmony.',
              },
              colors: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: {
                      type: Type.STRING,
                      description: 'CSS variable name starting with --, e.g. --color-primary.',
                    },
                    label: {
                      type: Type.STRING,
                      description: 'Human-readable token label, e.g. Primary.',
                    },
                    value: {
                      type: Type.STRING,
                      description: '6-digit hex color string like #d97706.',
                    },
                  },
                  required: ['name', 'label', 'value'],
                },
              },
            },
            required: ['paletteName', 'rationale', 'colors'],
          },
        },
      });

      const rawJson = stripJsonMarkdownFence(response.text ?? '{}');
      const parsed = JSON.parse(rawJson) as {
        paletteName?: unknown;
        rationale?: unknown;
        colors?: Array<{ name?: unknown; label?: unknown; value?: unknown }>;
      };

      const colors = Array.isArray(parsed.colors)
        ? sanitizeGeneratedColors(parsed.colors)
        : [];

      if (colors.length === 0) {
        res.status(502).json({
          error: 'Model nie zwrócił poprawnych kolorów w formacie hex.',
        });
        return;
      }

      res.json({
        palette: {
          paletteName:
            typeof parsed.paletteName === 'string' && parsed.paletteName.trim()
              ? parsed.paletteName.trim()
              : stylePrompt || 'AI Palette',
          rationale:
            typeof parsed.rationale === 'string'
              ? parsed.rationale.trim()
              : '',
          colors,
        },
      });
    } catch (err: unknown) {
      sendAiRouteError(res, 'wygenerować palety kolorów AI', err);
    }
  });

  app.post('/api/import-webpage', async (req, res) => {
    const body = (req.body || {}) as { url?: unknown; html?: unknown };
    const rawUrl = typeof body.url === 'string' ? body.url.trim() : '';
    const rawHtml = typeof body.html === 'string' ? body.html : '';

    if (!rawUrl && !rawHtml.trim()) {
      res.status(400).json({
        error: 'Podaj poprawny adres URL strony (http:// lub https://) lub kod HTML.',
      });
      return;
    }

    if (rawHtml.trim()) {
      const result = parseHtmlToWebpageBlueprint(rawHtml, rawUrl);
      res.json(result);
      return;
    }

    const urlValidation = validateExternalWebpageUrl(rawUrl);
    if (!urlValidation.ok) {
      res.status(urlValidation.status).json({ error: urlValidation.error });
      return;
    }

    try {
      const fetched = await fetchExternalHtmlSafely(urlValidation.url);
      if (!fetched.ok) {
        res.status(fetched.status).json({ error: fetched.error });
        return;
      }

      const result = parseHtmlToWebpageBlueprint(
        fetched.html.slice(0, 450000),
        fetched.finalUrl
      );
      res.json(result);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Błąd połączenia z adresem URL.';
      res.status(502).json({
        error: `Nie udało się zeskanować strony: ${message}`,
      });
    }
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
