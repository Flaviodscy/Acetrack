import { defineConfig } from "vitest/config";
import { loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

function coachChatProxyPlugin(): Plugin {
  return {
    name: "acetrack-coach-chat-proxy",
    configureServer(server) {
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
  plugins: [react(), coachChatProxyPlugin()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: "./src/test/setup.ts"
  }
});
