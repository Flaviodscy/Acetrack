const DEFAULT_ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" }
];

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json");

  if (req.method !== "GET" && req.method !== "POST") {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: "Method not allowed" }));
    return;
  }

  const tokenId = (process.env.CF_TURN_TOKEN_ID || "").trim();
  const apiToken = (process.env.CF_TURN_API_TOKEN || "").trim();

  if (!tokenId || !apiToken) {
    res.statusCode = 200;
    res.end(JSON.stringify({ iceServers: DEFAULT_ICE_SERVERS, provider: "stun-only" }));
    return;
  }

  try {
    const upstream = await fetch(
      `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(tokenId)}/credentials/generate-ice-servers`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ ttl: 3600 })
      }
    );

    if (!upstream.ok) {
      res.statusCode = 200;
      res.end(JSON.stringify({ iceServers: DEFAULT_ICE_SERVERS, provider: "stun-fallback" }));
      return;
    }

    const data = await upstream.json();
    const iceServers = Array.isArray(data?.iceServers)
      ? data.iceServers
      : data?.iceServers
        ? [data.iceServers]
        : DEFAULT_ICE_SERVERS;

    res.statusCode = 200;
    res.end(JSON.stringify({ iceServers, provider: "cloudflare-turn" }));
  } catch {
    res.statusCode = 200;
    res.end(JSON.stringify({ iceServers: DEFAULT_ICE_SERVERS, provider: "stun-fallback" }));
  }
}
