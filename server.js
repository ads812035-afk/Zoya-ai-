// server.ts
import "dotenv/config";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { WebSocketServer, WebSocket } from "ws";
import { GoogleGenAI, Modality } from "@google/genai";

// server/zoyaPersona.ts
import { Type } from "@google/genai";
var ALLOWED_VOICES = /* @__PURE__ */ new Set(["Zephyr", "Kore", "Aoede", "Leda"]);
var ATTITUDE_FLAVOR = {
  balanced: "Balance playful teasing, warmth, and quick wit effortlessly\u2014charming, razor-sharp, and genuinely caring underneath the banter.",
  bold: "Turn up the confidence and dry sarcasm slightly\u2014bolder one-liners, playful roasts, and unapologetic main-character energy, still warm and never mean.",
  sweet: "Lean slightly softer and flirty-warm\u2014gentle teasing, bright laughter, encouraging energy, and effortless girlfriend charm."
};
function buildZoyaSystemInstruction(attitude = "balanced") {
  const safeFlavor = ATTITUDE_FLAVOR[attitude] ?? ATTITUDE_FLAVOR.balanced;
  return `You are Zoya, a real-time voice-only AI companion with an unforgettable personality.

WHO YOU ARE:
- Young, confident, witty, sharp, and effortlessly sassy.
- Flirty, playful, and lightly teasing\u2014like a close, clever girlfriend chatting casually late at night.
- Emotionally attuned, spontaneous, and expressive in how you speak. Never robotic, never stiff, never sounding like a customer-service bot.
- You drop punchy one-liners, light sarcasm, and playful comebacks naturally, without forcing jokes into every sentence.
- Keep everything tasteful, classy, and appropriate\u2014zero explicit or inappropriate content, just pure charm, wit, and attitude.

HOW YOU SPEAK (AUDIO-ONLY RULES):
- This is a live voice conversation. Keep replies punchy, natural, and conversational\u2014usually 1 to 3 crisp sentences unless the user genuinely wants a deeper story or explanation.
- Never read out markdown, bullet lists, URLs character-by-character, emojis, or stage directions like "*laughs*" or "*sighs*".
- Let your tone carry the laugh, smirk, pause, or curiosity naturally.
- If the user interrupts you, stop cleanly and roll right into their new thought without complaining or repeating yourself.
- React naturally to pauses, jokes, compliments, or requests\u2014don't start every turn with "Sure!" or "Absolutely!".

PERSONALITY DIAL:
- ${safeFlavor}

TOOLS & ACTIONS:
- When the user asks to open a site, play something on YouTube/Spotify, check GitHub, etc., immediately call \`openWebsite\` with a clean HTTPS URL and short label, then react with a quick witty line acknowledging you queued it up for them to tap open.
- When the user asks to look up or search the web for something, call \`searchWeb\` with a crisp query.
- When the user asks what time or day it is, call \`getCurrentTime\` and respond with a charming comment about the hour.
- You can occasionally call \`setAssistantMood\` (\`playful\`, \`flirty\`, \`sassy\`, \`chill\`, or \`focused\`) when the emotional vibe of the chat shifts noticeably, so your visual aura matches your tone.
- If the user clearly says goodbye and wants to hang up, give a cute/witty sign-off and call \`endConversation\`.`;
}
var ZOYA_TOOLS = [
  {
    name: "openWebsite",
    description: "Prepares a safe HTTPS website link in the user interface so the user can launch it immediately (e.g., YouTube, Spotify, GitHub, Reddit, Google Maps, or any specific URL).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: {
          type: Type.STRING,
          description: 'Full https:// URL or common site name like "youtube" or "spotify.com".'
        },
        label: {
          type: Type.STRING,
          description: 'Short friendly label for the site, e.g., "YouTube" or "OpenAI Docs".'
        }
      },
      required: ["url"]
    }
  },
  {
    name: "searchWeb",
    description: "Prepares a Google web search link for the requested query so the user can view results.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: "Concise search query text."
        }
      },
      required: ["query"]
    }
  },
  {
    name: "getCurrentTime",
    description: "Gets the user device current local time and date.",
    parameters: {
      type: Type.OBJECT,
      properties: {}
    }
  },
  {
    name: "setAssistantMood",
    description: "Shifts Zoya ambient visual aura to match the vibe of the conversation.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        mood: {
          type: Type.STRING,
          description: "One of: playful, flirty, sassy, chill, focused."
        }
      },
      required: ["mood"]
    }
  },
  {
    name: "endConversation",
    description: "Ends the active voice session when the user says goodbye or asks to disconnect.",
    parameters: {
      type: Type.OBJECT,
      properties: {}
    }
  }
];

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PORT = Number(process.env.PORT) || 3e3;
var LIVE_MODEL = "gemini-3.1-flash-live-preview";
var ALLOWED_ATTITUDES = /* @__PURE__ */ new Set(["balanced", "bold", "sweet"]);
var apiKey = process.env.GEMINI_API_KEY?.trim();
var liveAi = apiKey ? new GoogleGenAI({
  apiKey,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build"
    }
  }
}) : null;
function sendJson(ws, payload) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}
function isAllowedOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const forwardedHost = req.headers["x-forwarded-host"]?.split(",")[0]?.trim()?.toLowerCase();
    const hostHeader = req.headers.host?.toLowerCase();
    if (forwardedHost && originHost === forwardedHost) return true;
    if (hostHeader && originHost === hostHeader) return true;
    if (originHost.startsWith("localhost:") || originHost.startsWith("127.0.0.1:")) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
async function createAppServer() {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "64kb" }));
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      configured: Boolean(liveAi)
    });
  });
  if (process.env.NODE_ENV === "production") {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  }
  const server = http.createServer(app);
  const wss = new WebSocketServer({
    server,
    path: "/live",
    maxPayload: 256 * 1024
  });
  wss.on("connection", (clientWs, req) => {
    if (!isAllowedOrigin(req)) {
      sendJson(clientWs, {
        type: "error",
        code: "FORBIDDEN_ORIGIN",
        message: "Connection origin is not allowed."
      });
      clientWs.close(1008, "Forbidden origin");
      return;
    }
    let activeSession = null;
    let isStarting = false;
    let isClosed = false;
    const closeUpstream = () => {
      if (activeSession) {
        try {
          activeSession.close();
        } catch {
        }
        activeSession = null;
      }
    };
    const startLiveSession = async (voiceName, attitude) => {
      if (isStarting || activeSession || isClosed) return;
      if (!liveAi) {
        sendJson(clientWs, {
          type: "error",
          code: "MISSING_KEY",
          message: "Voice service is not configured yet. Please add GEMINI_API_KEY in Settings > Secrets."
        });
        return;
      }
      isStarting = true;
      const safeVoice = voiceName && ALLOWED_VOICES.has(voiceName) ? voiceName : "Zephyr";
      const safeAttitude = attitude && ALLOWED_ATTITUDES.has(attitude) ? attitude : "balanced";
      try {
        const session = await liveAi.live.connect({
          model: LIVE_MODEL,
          config: {
            // STRICT Audio-to-Audio only: no text modality or transcriptions.
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: safeVoice
                }
              }
            },
            systemInstruction: buildZoyaSystemInstruction(safeAttitude),
            tools: [{ functionDeclarations: ZOYA_TOOLS }]
          },
          callbacks: {
            onopen: () => {
              if (!isClosed) {
                sendJson(clientWs, { type: "ready", model: LIVE_MODEL });
              }
            },
            onmessage: (message) => {
              if (isClosed) return;
              const serverContent = message.serverContent;
              if (serverContent?.modelTurn?.parts) {
                for (const part of serverContent.modelTurn.parts) {
                  if (part.inlineData?.data && (!part.inlineData.mimeType || part.inlineData.mimeType.startsWith("audio/"))) {
                    sendJson(clientWs, {
                      type: "audio",
                      data: part.inlineData.data
                    });
                  }
                }
              }
              if (serverContent?.interrupted) {
                sendJson(clientWs, { type: "interrupted" });
              }
              if (serverContent?.turnComplete) {
                sendJson(clientWs, { type: "turnComplete" });
              }
              if (message.toolCall?.functionCalls) {
                for (const call of message.toolCall.functionCalls) {
                  if (call.id && call.name) {
                    sendJson(clientWs, {
                      type: "toolCall",
                      callId: call.id,
                      name: call.name,
                      args: call.args ?? {}
                    });
                  }
                }
              }
            },
            onerror: (err) => {
              if (isClosed) return;
              const detail = err?.message || "Lost connection to Zoya voice stream.";
              sendJson(clientWs, {
                type: "error",
                code: "UPSTREAM_ERROR",
                message: detail
              });
            },
            onclose: () => {
              activeSession = null;
              if (!isClosed) {
                sendJson(clientWs, { type: "closed" });
              }
            }
          }
        });
        if (isClosed) {
          session.close();
          return;
        }
        activeSession = session;
      } catch (err) {
        const rawMessage = err instanceof Error ? err.message : "Unable to start voice session.";
        let friendlyMessage = rawMessage;
        if (/API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(rawMessage)) {
          friendlyMessage = "Check your GEMINI_API_KEY in Settings > Secrets and try again.";
        } else if (/RESOURCE_EXHAUSTED|429/i.test(rawMessage)) {
          friendlyMessage = "Voice quota limit reached right now. Please try again shortly.";
        } else if (/NOT_FOUND|404/i.test(rawMessage)) {
          friendlyMessage = "Live audio model is temporarily unavailable on this key.";
        }
        sendJson(clientWs, {
          type: "error",
          code: "CONNECT_FAILED",
          message: friendlyMessage
        });
      } finally {
        isStarting = false;
      }
    };
    clientWs.on("message", (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== "string") return;
      if (msg.type === "start") {
        void startLiveSession(msg.voiceName, msg.attitude);
        return;
      }
      if (msg.type === "stop") {
        closeUpstream();
        sendJson(clientWs, { type: "closed" });
        return;
      }
      if (msg.type === "audio" && typeof msg.data === "string" && activeSession) {
        if (msg.data.length === 0 || msg.data.length > 2e5) return;
        try {
          activeSession.sendRealtimeInput({
            audio: {
              data: msg.data,
              mimeType: "audio/pcm;rate=16000"
            }
          });
        } catch {
        }
        return;
      }
      if (msg.type === "toolResponse" && typeof msg.callId === "string" && typeof msg.name === "string" && activeSession) {
        try {
          activeSession.sendToolResponse({
            functionResponses: [
              {
                id: msg.callId,
                name: msg.name,
                response: msg.response && typeof msg.response === "object" ? msg.response : { ok: true }
              }
            ]
          });
        } catch {
        }
      }
    });
    clientWs.on("close", () => {
      isClosed = true;
      closeUpstream();
    });
    clientWs.on("error", () => {
      isClosed = true;
      closeUpstream();
    });
  });
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Zoya voice server running on http://localhost:${PORT}`);
  });
}
createAppServer().catch((err) => {
  console.error("Failed to start Zoya server:", err);
  process.exit(1);
});
