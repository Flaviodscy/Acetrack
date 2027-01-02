/**
 * Security note:
 * NVIDIA API keys must NEVER be exposed via VITE_* or EXPO_PUBLIC_* client-side variables.
 * All AI requests go through the server-side `/api/coach-chat` route, which reads
 * `process.env.NVIDIA_API_KEY` exclusively on the server.
 */
export function getNvidiaApiKey(): string {
  return "";
}
