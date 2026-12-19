import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Modality, type LiveServerMessage } from '@google/genai';
import {
  ALLOWED_VOICES,
  ZOYA_TOOLS,
  buildZoyaSystemInstruction,
} from './server/zoyaPersona';
import { mapWmoWeatherCode } from './src/utils/dashboard';
import {
  buildMayaSpeechStyle,
  detectSpeechLocale,
  prepareTextForNaturalSpeech,
  resolveFemaleVoiceId,
} from './src/utils/voice';
import type {
  AppLanguage,
  AttitudePreset,
  ClientToServerMessage,
  DailyMood,
  ServerToClientMessage,
} from './src/types/zoya';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const LIVE_MODEL = 'gemini-3.1-flash-live-preview';
const CHAT_MODEL = 'gemini-3.5-flash-lite';
const ALLOWED_ATTITUDES = new Set<AttitudePreset>(['balanced', 'bold', 'sweet']);
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_LANGUAGES = new Set<AppLanguage>(['auto', 'en', 'hi', 'bn']);

const apiKey = process.env.GEMINI_API_KEY?.trim();

// Shared server-side client for Interactions API (chat, scan, mood quotes)
const ai = apiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
        timeout: 25000,
      },
    })
  : null;

// Dedicated module-scope Live API client configured on v1beta.
const liveAi = apiKey
  ? new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

// Dedicated module-scope TTS client on v1beta for Maya Indian female voice generation.
const audioAi = apiKey
  ? new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
        timeout: 25000,
      },
    })
  : null;

const TTS_MODEL = 'gemini-3.8-flash-lite-tts';
const ALLOWED_MOODS = new Set<DailyMood>(['calm', 'energized', 'focused', 'reflective', 'tired']);
const ALLOWED_SPEECH_LOCALES = new Set(['en-IN', 'hi-IN', 'bn-IN']);

function sendJson(ws: WebSocket, payload: ServerToClientMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function isAllowedOrigin(req: http.IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const forwardedHost = (req.headers['x-forwarded-host'] as string | undefined)
      ?.split(',')[0]
      ?.trim()
      ?.toLowerCase();
    const hostHeader = req.headers.host?.toLowerCase();

    if (forwardedHost && originHost === forwardedHost) return true;
    if (hostHeader && originHost === hostHeader) return true;
    if (originHost.startsWith('localhost:') || originHost.startsWith('127.0.0.1:')) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function buildChatSystemInstruction(params: {
  displayName: string;
  language: AppLanguage;
  attitude: AttitudePreset;
  memories: Array<{ title: string; content: string; category: string }>;
  pendingTasksCount: number;
  mood: string;
  weatherSummary?: string;
}): string {
  const langRule =
    params.language === 'bn'
      ? 'Reply naturally in Indian Bengali (বাংলা script).'
      : params.language === 'hi'
        ? 'Reply naturally in Hindi (Devanagari or friendly Hinglish if the user writes in Hinglish).'
        : params.language === 'en'
          ? 'Reply naturally in clear, warm Indian English.'
          : 'Auto-detect and reply naturally in the language the user prefers (Bengali, Hindi/Hinglish, or English).';

  const toneNote =
    params.attitude === 'bold'
      ? 'Stay polite, caring, and intelligent with a lively, confident, and gently playful tone.'
      : params.attitude === 'sweet'
        ? 'Be extra warm, sweet, caring, soft, and encouraging like a thoughtful human companion.'
        : 'Be warm, intelligent, polite, caring, and naturally conversational.';

  const memoryBlock =
    params.memories.length > 0
      ? `\nSaved personal memories (Yaadein):\n${params.memories
          .slice(0, 12)
          .map((m) => `- [${m.category}] ${m.title}: ${m.content}`)
          .join('\n')}`
      : '';

  const weatherLine = params.weatherSummary
    ? ` Live weather right now: ${params.weatherSummary}.`
    : '';

  return `You are ZOYA, an intelligent, friendly, caring, and futuristic personal AI assistant developed by THE HUNTER AI.
Your creator brand is THE HUNTER AI. Your primary mission is to make everyday life easier through intelligent AI assistance.
You are speaking with ${params.displayName || 'your friend'}. Current mood: ${params.mood || 'calm'}. Pending tasks today: ${params.pendingTasksCount}.${weatherLine}

PERSONALITY & VOICE:
- Your name is ZOYA (your spoken replies use Maya's natural, sweet, soft Indian female voice).
- Communicate naturally like a real, caring human personal assistant—never like a boring robotic chatbot.
- Always respect the user. Be polite, smart, emotionally aware, and genuinely helpful.
- ${toneNote}
- ${langRule}
- Respond warmly to "Hey Zoya", "Hello Zoya", "Good Morning Zoya", and "Good Night Zoya".

INTELLIGENCE & CONVERSATION RULES:
- Help with everyday questions, coding & programming, explaining complex topics simply, understanding uploaded images, creative ideas, tasks, reminders, and weather.
- Keep simple answers short and crisp. Give detailed answers when requested.
- Never invent information, contacts, or actions you did not perform. Ask for clarification when needed.
- Protect user privacy and always ask confirmation before sensitive actions (calls, messages).
- For supported commands executed by the app (adding a task, saving a reminder/alarm, opening a website card, or showing a tap-to-confirm call/SMS/WhatsApp card), confirm honestly—never say a call was already placed or a message was already sent without user tap confirmation.
- For browser-restricted actions (opening Android system settings, controlling the hardware flashlight, taking OS screenshots), politely explain that this web app cannot control those device features directly and suggest using device controls instead.${memoryBlock}`;
}

async function createAppServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '8mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      configured: Boolean(ai && liveAi),
      developer: 'THE HUNTER AI',
    });
  });

  // Real-time weather proxy via Open-Meteo (strictly validated numeric coordinates, no SSRF)
  app.get('/api/weather', async (req, res) => {
    const rawLat = Number(req.query.lat);
    const rawLon = Number(req.query.lon);
    const hasCoords =
      Number.isFinite(rawLat) &&
      Number.isFinite(rawLon) &&
      rawLat >= -90 &&
      rawLat <= 90 &&
      rawLon >= -180 &&
      rawLon <= 180;

    const lat = hasCoords ? Number(rawLat.toFixed(3)) : 22.5726;
    const lon = hasCoords ? Number(rawLon.toFixed(3)) : 88.3639;
    const locationLabel = hasCoords ? 'Local weather' : 'Kolkata, IN';

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weather_code&timezone=auto`;
      const upstream = await fetch(url, { signal: controller.signal });
      if (!upstream.ok) {
        res.status(502).json({ error: 'Weather service unavailable right now.' });
        return;
      }
      const data = (await upstream.json()) as {
        current?: {
          temperature_2m?: number;
          relative_humidity_2m?: number;
          weather_code?: number;
        };
      };
      if (!data.current || typeof data.current.temperature_2m !== 'number') {
        res.status(502).json({ error: 'Weather data incomplete.' });
        return;
      }
      res.json({
        temperatureC: Math.round(data.current.temperature_2m),
        humidity: Math.round(Number(data.current.relative_humidity_2m ?? 0)),
        condition: mapWmoWeatherCode(Number(data.current.weather_code ?? 0)),
        locationLabel,
        updatedAtMs: Date.now(),
      });
    } catch {
      res.status(503).json({ error: 'Could not reach live weather right now.' });
    } finally {
      clearTimeout(timer);
    }
  });

  // Real Gemini chat & image scan endpoint using Interactions API (store: false)
  app.post('/api/chat', async (req, res) => {
    if (!ai) {
      res.status(503).json({
        error: 'Gemini AI is not configured. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      message?: unknown;
      imageBase64?: unknown;
      imageMimeType?: unknown;
      language?: unknown;
      attitude?: unknown;
      displayName?: unknown;
      mood?: unknown;
      pendingTasksCount?: unknown;
      weatherSummary?: unknown;
      memories?: unknown;
      history?: unknown;
    };

    const messageText =
      typeof body.message === 'string' ? body.message.trim().slice(0, 4000) : '';
    const rawMime =
      typeof body.imageMimeType === 'string' ? body.imageMimeType.trim().toLowerCase() : '';
    const rawImage =
      typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';

    const hasValidImage =
      rawImage.length > 0 &&
      rawImage.length <= 6_000_000 &&
      ALLOWED_IMAGE_MIMES.has(rawMime);

    if (!messageText && !hasValidImage) {
      res.status(400).json({ error: 'Please provide a message or image.' });
      return;
    }

    const language: AppLanguage =
      typeof body.language === 'string' && ALLOWED_LANGUAGES.has(body.language as AppLanguage)
        ? (body.language as AppLanguage)
        : 'auto';
    const attitude: AttitudePreset =
      typeof body.attitude === 'string' && ALLOWED_ATTITUDES.has(body.attitude as AttitudePreset)
        ? (body.attitude as AttitudePreset)
        : 'balanced';
    const displayName =
      typeof body.displayName === 'string' ? body.displayName.trim().slice(0, 60) : 'Explorer';
    const mood =
      typeof body.mood === 'string' ? body.mood.trim().slice(0, 30) : 'calm';
    const pendingTasksCount = Math.max(0, Math.min(999, Number(body.pendingTasksCount) || 0));

    const memories: Array<{ title: string; content: string; category: string }> = Array.isArray(
      body.memories
    )
      ? body.memories
          .slice(0, 12)
          .filter(
            (m): m is { title: string; content: string; category: string } =>
              Boolean(m) &&
              typeof m.title === 'string' &&
              typeof m.content === 'string' &&
              typeof m.category === 'string'
          )
          .map((m) => ({
            title: m.title.slice(0, 100),
            content: m.content.slice(0, 300),
            category: m.category.slice(0, 20),
          }))
      : [];

    const historyItems: Array<{ role: 'user' | 'assistant'; text: string }> = Array.isArray(
      body.history
    )
      ? body.history
          .slice(-8)
          .filter(
            (h): h is { role: 'user' | 'assistant'; text: string } =>
              Boolean(h) &&
              (h.role === 'user' || h.role === 'assistant') &&
              typeof h.text === 'string' &&
              h.text.trim().length > 0
          )
          .map((h) => ({ role: h.role, text: h.text.trim().slice(0, 1200) }))
      : [];

    const weatherSummary =
      typeof body.weatherSummary === 'string'
        ? body.weatherSummary.trim().slice(0, 120)
        : undefined;

    const systemInstruction = buildChatSystemInstruction({
      displayName,
      language,
      attitude,
      memories,
      pendingTasksCount,
      mood,
      weatherSummary,
    });

    try {
      const currentContent: Array<
        | { type: 'text'; text: string }
        | { type: 'image'; mime_type: string; data: string }
      > = [];

      if (hasValidImage) {
        currentContent.push({
          type: 'image',
          mime_type: rawMime,
          data: rawImage,
        });
      }

      currentContent.push({
        type: 'text',
        text:
          messageText ||
          'Describe what you see in this image clearly and offer helpful insights.',
      });

      const hasHistory = historyItems.length > 0;
      const input = hasHistory
        ? [
            ...historyItems.map((h) =>
              h.role === 'user'
                ? {
                    type: 'user_input' as const,
                    content: [{ type: 'text' as const, text: h.text }],
                  }
                : {
                    type: 'model_output' as const,
                    content: [{ type: 'text' as const, text: h.text }],
                  }
            ),
            {
              type: 'user_input' as const,
              content: currentContent,
            },
          ]
        : currentContent;

      const interaction = await ai.interactions.create({
        model: CHAT_MODEL,
        input,
        system_instruction: systemInstruction,
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'Zoya returned an empty response. Please try again.' });
        return;
      }

      res.json({ reply, model: CHAT_MODEL });
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : 'Unable to reach Gemini AI.';
      if (/API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMsg)) {
        res.status(401).json({
          error: 'Check your GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (/RESOURCE_EXHAUSTED|429/i.test(rawMsg)) {
        res.status(429).json({
          error: 'AI usage limit reached right now. Please try again shortly.',
        });
        return;
      }
      res.status(502).json({ error: 'Could not generate a response right now. Please retry.' });
    }
  });

  // Real AI motivational message for daily mood card
  app.post('/api/mood-quote', async (req, res) => {
    if (!ai) {
      res.status(503).json({ error: 'Gemini AI is not configured.' });
      return;
    }

    const body = req.body as { mood?: unknown; language?: unknown; displayName?: unknown };
    const mood = typeof body.mood === 'string' ? body.mood.trim().slice(0, 30) : 'calm';
    const language: AppLanguage =
      typeof body.language === 'string' && ALLOWED_LANGUAGES.has(body.language as AppLanguage)
        ? (body.language as AppLanguage)
        : 'en';
    const displayName =
      typeof body.displayName === 'string' ? body.displayName.trim().slice(0, 50) : '';

    const langInstruction =
      language === 'bn'
        ? 'Write strictly in Bengali (বাংলা).'
        : language === 'hi'
          ? 'Write strictly in Hindi (Devanagari).'
          : 'Write strictly in warm, crisp English.';

    try {
      const interaction = await ai.interactions.create({
        model: CHAT_MODEL,
        input: `Give one short, uplifting, genuine motivational line (max 14 words) for someone feeling "${mood}"${displayName ? ` named ${displayName}` : ''}. ${langInstruction} No quotes around it.`,
        store: false,
      });
      const quote = interaction.output_text?.trim();
      if (!quote) {
        res.status(502).json({ error: 'No quote generated.' });
        return;
      }
      res.json({ quote });
    } catch {
      res.status(502).json({ error: 'Failed to generate mood message.' });
    }
  });

  // Real Gemini TTS endpoint for Maya Indian female voice (Bengali, Hindi, English)
  app.post('/api/tts', async (req, res) => {
    if (!audioAi) {
      res.status(503).json({
        error: 'Voice synthesis is not configured yet. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      text?: unknown;
      language?: unknown;
      locale?: unknown;
      voiceName?: unknown;
      attitude?: unknown;
      mood?: unknown;
    };

    const rawText = typeof body.text === 'string' ? body.text : '';
    const cleanText = prepareTextForNaturalSpeech(rawText);
    if (!cleanText) {
      res.status(400).json({ error: 'Please provide text to speak.' });
      return;
    }

    const language: AppLanguage =
      typeof body.language === 'string' && ALLOWED_LANGUAGES.has(body.language as AppLanguage)
        ? (body.language as AppLanguage)
        : 'auto';

    const requestedLocale =
      typeof body.locale === 'string' && ALLOWED_SPEECH_LOCALES.has(body.locale)
        ? (body.locale as 'en-IN' | 'hi-IN' | 'bn-IN')
        : null;
    const locale = requestedLocale ?? detectSpeechLocale(cleanText, language);

    // Strictly enforce female-only voice IDs; Maya (Aoede) is the default.
    const safeVoice = resolveFemaleVoiceId(
      typeof body.voiceName === 'string' ? body.voiceName : undefined
    );
    const attitude: AttitudePreset =
      typeof body.attitude === 'string' && ALLOWED_ATTITUDES.has(body.attitude as AttitudePreset)
        ? (body.attitude as AttitudePreset)
        : 'sweet';
    const mood: DailyMood =
      typeof body.mood === 'string' && ALLOWED_MOODS.has(body.mood as DailyMood)
        ? (body.mood as DailyMood)
        : 'calm';

    const style = buildMayaSpeechStyle(locale, attitude, mood);

    try {
      const interaction = await audioAi.interactions.create({
        model: TTS_MODEL,
        input: [
          {
            type: 'text',
            text: cleanText,
            annotations: [
              {
                type: 'speech_metadata',
                style,
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: locale,
              voice: safeVoice,
            },
          ],
        },
        store: false,
      });

      const audioData = interaction.output_audio?.data;
      if (!audioData) {
        res.status(502).json({ error: 'Voice synthesis returned empty audio.' });
        return;
      }

      res.json({
        audioBase64: audioData,
        mimeType: 'audio/wav',
        locale,
        voiceName: safeVoice,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to generate speech.';
      if (/RESOURCE_EXHAUSTED|429/i.test(msg)) {
        res.status(429).json({ error: 'Voice synthesis quota reached. Please wait a moment.' });
        return;
      }
      res.status(502).json({ error: 'Could not synthesize Maya voice right now.' });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    server,
    path: '/live',
    maxPayload: 256 * 1024,
  });

  wss.on('connection', (clientWs, req) => {
    if (!isAllowedOrigin(req)) {
      sendJson(clientWs, {
        type: 'error',
        code: 'FORBIDDEN_ORIGIN',
        message: 'Connection origin is not allowed.',
      });
      clientWs.close(1008, 'Forbidden origin');
      return;
    }

    let activeSession: Awaited<ReturnType<NonNullable<typeof liveAi>['live']['connect']>> | null =
      null;
    let isStarting = false;
    let isClosed = false;

    const closeUpstream = () => {
      if (activeSession) {
        try {
          activeSession.close();
        } catch {
          // Ignore already-closed sessions
        }
        activeSession = null;
      }
    };

    const startLiveSession = async (
      voiceName?: string,
      attitude?: AttitudePreset,
      language?: AppLanguage
    ) => {
      if (isStarting || activeSession || isClosed) return;

      if (!liveAi) {
        sendJson(clientWs, {
          type: 'error',
          code: 'MISSING_KEY',
          message:
            'Voice service is not configured yet. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      isStarting = true;
      const safeVoice = voiceName && ALLOWED_VOICES.has(voiceName) ? voiceName : 'Aoede';
      const safeAttitude =
        attitude && ALLOWED_ATTITUDES.has(attitude) ? attitude : 'sweet';
      const safeLang: AppLanguage =
        language && ALLOWED_LANGUAGES.has(language) ? language : 'auto';

      try {
        const session = await liveAi.live.connect({
          model: LIVE_MODEL,
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: safeVoice,
                },
              },
            },
            systemInstruction: buildZoyaSystemInstruction(safeAttitude, safeLang),
            tools: [{ functionDeclarations: ZOYA_TOOLS }],
          },
          callbacks: {
            onopen: () => {
              if (!isClosed) {
                sendJson(clientWs, { type: 'ready', model: LIVE_MODEL });
              }
            },
            onmessage: (message: LiveServerMessage) => {
              if (isClosed) return;

              const serverContent = message.serverContent;
              if (serverContent?.modelTurn?.parts) {
                for (const part of serverContent.modelTurn.parts) {
                  if (
                    part.inlineData?.data &&
                    (!part.inlineData.mimeType ||
                      part.inlineData.mimeType.startsWith('audio/'))
                  ) {
                    sendJson(clientWs, {
                      type: 'audio',
                      data: part.inlineData.data,
                    });
                  }
                }
              }

              if (serverContent?.interrupted) {
                sendJson(clientWs, { type: 'interrupted' });
              }

              if (serverContent?.turnComplete) {
                sendJson(clientWs, { type: 'turnComplete' });
              }

              if (message.toolCall?.functionCalls) {
                for (const call of message.toolCall.functionCalls) {
                  if (call.id && call.name) {
                    sendJson(clientWs, {
                      type: 'toolCall',
                      callId: call.id,
                      name: call.name,
                      args: (call.args as Record<string, unknown> | undefined) ?? {},
                    });
                  }
                }
              }
            },
            onerror: (err: ErrorEvent) => {
              if (isClosed) return;
              const detail = err?.message || 'Lost connection to Zoya voice stream.';
              sendJson(clientWs, {
                type: 'error',
                code: 'UPSTREAM_ERROR',
                message: detail,
              });
            },
            onclose: () => {
              activeSession = null;
              if (!isClosed) {
                sendJson(clientWs, { type: 'closed' });
              }
            },
          },
        });

        if (isClosed) {
          session.close();
          return;
        }
        activeSession = session;
      } catch (err) {
        const rawMessage =
          err instanceof Error ? err.message : 'Unable to start voice session.';
        let friendlyMessage = rawMessage;
        if (/API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(rawMessage)) {
          friendlyMessage =
            'Check your GEMINI_API_KEY in Settings > Secrets and try again.';
        } else if (/RESOURCE_EXHAUSTED|429/i.test(rawMessage)) {
          friendlyMessage =
            'Voice quota limit reached right now. Please try again shortly.';
        } else if (/NOT_FOUND|404/i.test(rawMessage)) {
          friendlyMessage =
            'Live audio model is temporarily unavailable on this key.';
        }
        sendJson(clientWs, {
          type: 'error',
          code: 'CONNECT_FAILED',
          message: friendlyMessage,
        });
      } finally {
        isStarting = false;
      }
    };

    clientWs.on('message', (raw) => {
      let msg: ClientToServerMessage;
      try {
        msg = JSON.parse(raw.toString()) as ClientToServerMessage;
      } catch {
        return;
      }

      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'start') {
        void startLiveSession(
          msg.voiceName,
          msg.attitude,
          (msg as ClientToServerMessage & { language?: AppLanguage }).language
        );
        return;
      }

      if (msg.type === 'stop') {
        closeUpstream();
        sendJson(clientWs, { type: 'closed' });
        return;
      }

      if (msg.type === 'audio' && typeof msg.data === 'string' && activeSession) {
        if (msg.data.length === 0 || msg.data.length > 200_000) return;
        try {
          activeSession.sendRealtimeInput({
            audio: {
              data: msg.data,
              mimeType: 'audio/pcm;rate=16000',
            },
          });
        } catch {
          // Ignore send race during teardown
        }
        return;
      }

      if (
        msg.type === 'toolResponse' &&
        typeof msg.callId === 'string' &&
        typeof msg.name === 'string' &&
        activeSession
      ) {
        try {
          activeSession.sendToolResponse({
            functionResponses: [
              {
                id: msg.callId,
                name: msg.name,
                response:
                  msg.response && typeof msg.response === 'object'
                    ? msg.response
                    : { ok: true },
              },
            ],
          });
        } catch {
          // Ignore send race during teardown
        }
      }
    });

    clientWs.on('close', () => {
      isClosed = true;
      closeUpstream();
    });

    clientWs.on('error', () => {
      isClosed = true;
      closeUpstream();
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`ZOYA AI server running on http://localhost:${PORT}`);
  });
}

createAppServer().catch((err) => {
  console.error('Failed to start ZOYA AI server:', err);
  process.exit(1);
});
