function readProcessEnv(key: string): string {
  if (typeof process === "undefined" || !process.env) return "";
  return process.env[key]?.trim() ?? "";
}

function readViteEnv(key: string): string {
  try {
    return (import.meta.env?.[key] as string | undefined)?.trim() ?? "";
  } catch {
    return "";
  }
}

function readEnv(...keys: string[]): string {
  for (const key of keys) {
    const viteValue = readViteEnv(key);
    if (viteValue) return viteValue;

    const processValue = readProcessEnv(key);
    if (processValue) return processValue;
  }
  return "";
}

export function getGoogleMapsApiKey(): string {
  return readEnv("VITE_GOOGLE_MAPS_API_KEY", "EXPO_PUBLIC_GOOGLE_MAPS_API_KEY");
}
