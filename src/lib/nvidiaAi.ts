import { getNvidiaApiKey } from "../config/nvidiaEnv";

export async function askNvidiaAi(prompt: string): Promise<string> {
  const apiKey = getNvidiaApiKey();
  if (!apiKey) {
    throw new Error("NVIDIA API Key not configured.");
  }

  try {
    const response = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify({
        model: "minimaxai/minimax-m3",
        messages: [{ role: "user", content: prompt }],
        temperature: 1,
        top_p: 0.95,
        max_tokens: 1024,
        stream: false,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || `API Error: ${response.status}`);
    }

    const data = await response.json();
    return data.choices[0].message.content;
  } catch (error) {
    console.error("Nvidia AI Error:", error);
    throw error;
  }
}

export async function getMatchInsights(matchData: any, profile: any) {
  const prompt = `
    You are a professional ATP Tennis Analyst. Analyze this match:
    Player 1: ${profile.name} (Rating: ${profile.rating})
    Player 2: ${matchData.opponent || 'Opponent'}
    Final Score: ${matchData.score || 'N/A'}

    Based on this, provide:
    1. A "Momentum Analysis" (1 sentence about the mental shift).
    2. A "Psychological Insight" (1 sentence about the player's mindset).
    3. A "Weakness Detected" (1 specific technical failure).
    4. A "Prescribed Drill" (1 specific exercise to fix that weakness).
    5. A "Cinematic Recap" (1 punchy, epic sentence for social media).

    Format your response as a JSON object with keys: momentum, psychology, weakness, prescription, recap.
  `;

  const result = await askNvidiaAi(prompt);
  try {
    // Handle cases where the AI wraps JSON in markdown blocks
    const jsonString = result.replace(/```json|```/g, "").trim();
    return JSON.parse(jsonString);
  } catch (e) {
    console.error("Failed to parse AI insights:", e);
    return null;
  }
}
