import { defineConfig } from "vitest/config";
import { loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
// @ts-expect-error serverless JS handler shared with Vercel
import tennisNewsHandler from "./api/tennis-news.js";
// @ts-expect-error serverless JS handler shared with Vercel
import courtWeatherHandler from "./api/court-weather.js";
// @ts-expect-error serverless JS handler shared with Vercel
import proLiveScoresHandler from "./api/pro-live-scores.js";
// @ts-expect-error serverless JS handler shared with Vercel
import rankingsH2hHandler from "./api/rankings-h2h.js";

type RtcEntry = { viewerId: string; sdp: unknown; createdAt: number };

const DEFAULT_ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" }
];

function acetrackDevApiPlugin(): Plugin {
  const liveBroadcastStore = new Map<
    string,
    { data: Record<string, unknown>; writeToken: string; savedAt: number }
  >();
  const rtcStore = new Map<string, { offers: Map<string, RtcEntry>; answers: Map<string, RtcEntry> }>();
  const remoteStore = new Map<
    string,
    {
      id: string;
      token: string;
      pairCode: string;
      broadcastId?: string;
      players: [string, string];
      commands: Array<Record<string, unknown> & { createdAtMs: number }>;
      savedAt: number;
    }
  >();
  const pairCodeStore = new Map<string, string>();
  const normalizeCode = (raw: string) => raw.replace(/\D+/g, "").slice(0, 6);
  const REMOTE_TTL_MS = 2 * 60 * 60 * 1000;
  const pruneRemotes = () => {
    const now = Date.now();
    for (const [sid, s] of remoteStore.entries()) {
      if (now - s.savedAt > REMOTE_TTL_MS) {
        if (s.pairCode && pairCodeStore.get(s.pairCode) === sid) pairCodeStore.delete(s.pairCode);
        remoteStore.delete(sid);
      }
    }
  };

  return {
    name: "acetrack-dev-api",
    configureServer(server) {
      server.middlewares.use("/api/tennis-news", (req, res) => {
        void tennisNewsHandler(req, res);
      });

      server.middlewares.use("/api/court-weather", (req, res) => {
        void courtWeatherHandler(req, res);
      });

      server.middlewares.use("/api/pro-live-scores", (req, res) => {
        void proLiveScoresHandler(req, res);
      });

      server.middlewares.use("/api/rankings-h2h", (req, res) => {
        void rankingsH2hHandler(req, res);
      });

      server.middlewares.use("/api/turn-credentials", (req, res) => {
        res.setHeader("Cache-Control", "no-store, max-age=0");
        res.setHeader("Content-Type", "application/json");
        if (req.method !== "GET" && req.method !== "POST") {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: "Method not allowed" }));
          return;
        }
        res.statusCode = 200;
        res.end(JSON.stringify({ iceServers: DEFAULT_ICE_SERVERS, provider: "stun-only" }));
      });

      server.middlewares.use("/api/live-broadcast", (req, res) => {
        res.setHeader("Cache-Control", "no-store, max-age=0");
        res.setHeader("Content-Type", "application/json");

        if (req.method === "GET") {
          pruneRemotes();
          const url = new URL(req.url || "/", "http://127.0.0.1:5173");
          const rawPairCode = url.searchParams.get("pairCode") || "";
          if (rawPairCode) {
            const code = normalizeCode(rawPairCode);
            const sessionId = code.length === 6 ? pairCodeStore.get(code) : undefined;
            const session = sessionId ? remoteStore.get(sessionId) : undefined;
            if (!session) {
              res.statusCode = 404;
              res.end(JSON.stringify({ error: "Code not found or expired" }));
              return;
            }
            res.statusCode = 200;
            res.end(JSON.stringify({
              session: {
                id: session.id,
                token: session.token,
                broadcastId: session.broadcastId,
                players: session.players,
                pairCode: session.pairCode
              }
            }));
            return;
          }

          const remoteSessionId = url.searchParams.get("remoteSession")?.trim() || "";
          if (remoteSessionId) {
            const token = url.searchParams.get("token")?.trim() || "";
            const sinceMs = Number(url.searchParams.get("since") || "0") || 0;
            const session = remoteStore.get(remoteSessionId);
            if (!session) {
              res.statusCode = 404;
              res.end(JSON.stringify({ error: "Remote session not found" }));
              return;
            }
            if (!token || session.token !== token) {
              res.statusCode = 403;
              res.end(JSON.stringify({ error: "Forbidden: invalid remote token" }));
              return;
            }
            const commands = session.commands.filter((cmd) => (cmd.createdAtMs || 0) > sinceMs);
            res.statusCode = 200;
            res.end(JSON.stringify({ commands }));
            return;
          }

          const id = url.searchParams.get("id")?.trim() || "";
          if (!id) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: "Missing broadcast id" }));
            return;
          }

          const rtcMode = url.searchParams.get("rtc")?.trim() || "";
          if (rtcMode === "offers") {
            const room = rtcStore.get(id);
            const offers = room ? Array.from(room.offers.values()) : [];
            res.statusCode = 200;
            res.end(JSON.stringify({ offers }));
            return;
          }
          if (rtcMode === "answer") {
            const viewerId = url.searchParams.get("viewerId")?.trim() || "";
            const room = rtcStore.get(id);
            const answer = room && viewerId ? room.answers.get(viewerId) ?? null : null;
            res.statusCode = 200;
            res.end(JSON.stringify({ answer }));
            return;
          }

          const entry = liveBroadcastStore.get(id);
          res.statusCode = 200;
          res.end(JSON.stringify({ broadcast: entry ? entry.data : null }));
          return;
        }

        if (req.method === "POST") {
          let body = "";
          req.on("data", (chunk) => {
            body += chunk;
            if (body.length > 256_000) req.destroy();
          });
          req.on("end", () => {
            try {
              const payload = JSON.parse(body || "{}") as Record<string, unknown>;
              const action = typeof payload.action === "string" ? payload.action : "";

              if (action === "remote-init") {
                pruneRemotes();
                const sessionId = typeof payload.sessionId === "string" ? payload.sessionId.trim() : "";
                const token = typeof payload.token === "string" ? payload.token.trim() : "";
                const pairCode = normalizeCode(typeof payload.pairCode === "string" ? payload.pairCode : "");
                const broadcastId = typeof payload.broadcastId === "string" && payload.broadcastId.trim()
                  ? payload.broadcastId.trim()
                  : undefined;
                const players: [string, string] = Array.isArray(payload.players) && payload.players.length === 2
                  ? [String(payload.players[0] || "Player 1"), String(payload.players[1] || "Player 2")]
                  : ["Player 1", "Player 2"];
                if (!sessionId || !token) {
                  res.statusCode = 400;
                  res.end(JSON.stringify({ error: "Missing remote session fields" }));
                  return;
                }
                const existingSession = remoteStore.get(sessionId);
                if (existingSession && existingSession.token !== token) {
                  res.statusCode = 403;
                  res.end(JSON.stringify({ error: "Forbidden: invalid remote session token" }));
                  return;
                }
                const nextPairCode = pairCode.length === 6 ? pairCode : existingSession?.pairCode || "";
                remoteStore.set(sessionId, {
                  id: sessionId,
                  token,
                  pairCode: nextPairCode,
                  broadcastId: broadcastId ?? existingSession?.broadcastId,
                  players,
                  commands: existingSession?.commands || [],
                  savedAt: Date.now()
                });
                if (nextPairCode.length === 6) pairCodeStore.set(nextPairCode, sessionId);
                res.statusCode = 200;
                res.end(JSON.stringify({ ok: true, sessionId, pairCode: nextPairCode }));
                return;
              }

              if (action === "remote-cmd") {
                pruneRemotes();
                const sessionId = typeof payload.sessionId === "string" ? payload.sessionId.trim() : "";
                const token = typeof payload.token === "string" ? payload.token.trim() : "";
                const command = payload.command && typeof payload.command === "object"
                  ? (payload.command as Record<string, unknown>)
                  : null;
                if (!sessionId || !token || !command || typeof command.type !== "string") {
                  res.statusCode = 400;
                  res.end(JSON.stringify({ error: "Missing remote command fields" }));
                  return;
                }
                const session = remoteStore.get(sessionId);
                if (!session) {
                  res.statusCode = 404;
                  res.end(JSON.stringify({ error: "Remote session not found" }));
                  return;
                }
                if (session.token !== token) {
                  res.statusCode = 403;
                  res.end(JSON.stringify({ error: "Forbidden: invalid remote token" }));
                  return;
                }
                session.commands.push({ ...command, sessionId, token, createdAtMs: Date.now() });
                if (session.commands.length > 100) {
                  session.commands.splice(0, session.commands.length - 100);
                }
                session.savedAt = Date.now();
                res.statusCode = 200;
                res.end(JSON.stringify({ ok: true }));
                return;
              }

              if (action === "rtc-offer" || action === "rtc-answer") {
                const id = typeof payload.id === "string" ? payload.id.trim() : "";
                const viewerId = typeof payload.viewerId === "string" ? payload.viewerId.trim() : "";
                if (!id || !viewerId || !payload.sdp) {
                  res.statusCode = 400;
                  res.end(JSON.stringify({ error: "Missing WebRTC signaling fields" }));
                  return;
                }
                if (!rtcStore.has(id)) {
                  rtcStore.set(id, { offers: new Map(), answers: new Map() });
                }
                const room = rtcStore.get(id)!;
                if (action === "rtc-offer") {
                  room.offers.set(viewerId, { viewerId, sdp: payload.sdp, createdAt: Date.now() });
                  room.answers.delete(viewerId);
                } else {
                  room.answers.set(viewerId, { viewerId, sdp: payload.sdp, createdAt: Date.now() });
                  room.offers.delete(viewerId);
                }
                res.statusCode = 200;
                res.end(JSON.stringify({ ok: true }));
                return;
              }

              const id = typeof payload.id === "string" ? payload.id.trim() : "";
              if (!id) {
                res.statusCode = 400;
                res.end(JSON.stringify({ error: "Invalid broadcast payload" }));
                return;
              }

              const writeToken = typeof payload.writeToken === "string" ? payload.writeToken.trim() : "";
              const existing = liveBroadcastStore.get(id);
              if (existing && existing.writeToken && writeToken !== existing.writeToken) {
                res.statusCode = 403;
                res.end(JSON.stringify({ error: "Forbidden: invalid broadcast write token" }));
                return;
              }

              const cleanBroadcast = { ...payload };
              delete cleanBroadcast.writeToken;
              cleanBroadcast.updatedAt = new Date().toISOString();

              liveBroadcastStore.set(id, {
                data: cleanBroadcast,
                writeToken: existing?.writeToken || writeToken || "",
                savedAt: Date.now()
              });
              if (liveBroadcastStore.size > 250) {
                const oldest = liveBroadcastStore.keys().next().value;
                if (oldest) {
                  liveBroadcastStore.delete(oldest);
                  rtcStore.delete(oldest);
                }
              }
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, id }));
            } catch {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: "Malformed JSON" }));
            }
          });
          return;
        }

        res.statusCode = 405;
        res.end(JSON.stringify({ error: "Method not allowed" }));
      });

      server.middlewares.use("/api/coach-chat", (req, res) => {
        if (req.method !== "POST") {
          res.statusCode = 405;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: "Method not allowed" }));
          return;
        }

        const env = loadEnv(server.config.mode, process.cwd(), "");
        const apiKey = (
          process.env.NVIDIA_API_KEY ||
          process.env.EXPO_PUBLIC_NVIDIA_API_KEY ||
          env.NVIDIA_API_KEY ||
          env.EXPO_PUBLIC_NVIDIA_API_KEY ||
          ""
        ).trim();

        if (!apiKey) {
          res.statusCode = 200;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ fallback: true }));
          return;
        }

        let body = "";
        req.on("data", (chunk) => {
          body += chunk;
          if (body.length > 64_000) req.destroy();
        });

        req.on("end", async () => {
          try {
            const parsed = JSON.parse(body || "{}") as {
              telemetry?: string;
              messages?: Array<{ role: "user" | "assistant"; content: string }>;
            };
            const recent = Array.isArray(parsed.messages) ? parsed.messages.slice(-10) : [];
            const systemPrompt = [
              "You are AceTrack AI Coach, a concise, practical, encouraging tennis companion.",
              "Ground every statistic strictly in the player telemetry below. NEVER invent match scores, stats, or players.",
              "Keep replies to 2–4 crisp sentences or short bullets.",
              "",
              "PLAYER TELEMETRY:",
              String(parsed.telemetry || "No saved matches yet.")
            ].join("\n");

            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 6000);
            const upstream = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
              method: "POST",
              headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json",
                Accept: "application/json"
              },
              body: JSON.stringify({
                model: "meta/llama-3.1-8b-instruct",
                messages: [{ role: "system", content: systemPrompt }, ...recent],
                temperature: 0.6,
                max_tokens: 320,
                stream: false
              }),
              signal: controller.signal
            }).finally(() => clearTimeout(timer));

            if (!upstream.ok) {
              res.statusCode = 200;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ fallback: true }));
              return;
            }

            const data = (await upstream.json()) as {
              choices?: Array<{ message?: { content?: string } }>;
            };
            const reply = data.choices?.[0]?.message?.content?.trim();
            if (!reply) {
              res.statusCode = 200;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ fallback: true }));
              return;
            }

            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ reply }));
          } catch {
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ fallback: true }));
          }
        });
      });
    }
  };
}

export default defineConfig({
  plugins: [react(), acetrackDevApiPlugin()],
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/firebase") || id.includes("node_modules/@firebase")) {
            return "firebase-vendor";
          }
          if (id.includes("node_modules/lucide-react")) {
            return "icons-vendor";
          }
          return undefined;
        }
      }
    }
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: "./src/test/setup.ts"
  }
});
