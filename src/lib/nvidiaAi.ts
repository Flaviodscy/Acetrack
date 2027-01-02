// Server-routed AI helper — never reads or embeds API keys in client JavaScript.

export async function askNvidiaAi(prompt: string): Promise<string> {
  const response = await fetch("/api/coach-chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json"
    },
    body: JSON.stringify({
      telemetry: "Match insight analysis",
      messages: [{ role: "user", content: prompt }]
    })
  });

  if (!response.ok) {
    throw new Error(`AI service HTTP ${response.status}`);
  }

  const data = (await response.json()) as { reply?: string; fallback?: boolean };
  if (!data?.reply) {
    throw new Error("AI service is not configured on the server.");
  }
  return data.reply;
}

export async function getMatchInsights(matchData: { opponent?: string; score?: string }, profile: { name?: string; rating?: string }) {
  const prompt = [
    "Analyze this tennis match and reply ONLY with a valid JSON object containing keys: momentum, psychology, weakness, prescription, recap.",
    `Player 1: ${profile?.name || "Player"} (Rating: ${profile?.rating || "N/A"})`,
    `Player 2: ${matchData?.opponent || "Opponent"}`,
    `Final Score: ${matchData?.score || "N/A"}`
  ].join("\n");

  try {
    const result = await askNvidiaAi(prompt);
    const jsonString = result.replace(/```json|```/g, "").trim();
    return JSON.parse(jsonString);
  } catch {
    return null;
  }
}
