export type PosterStyle = "UFC" | "CYBER" | "VINTAGE" | "CHAMPION";

export type GeneratePosterInput = {
  winnerName: string;
  loserName: string;
  score: string;
  style: PosterStyle;
  winnerPhoto?: string;
  loserPhoto?: string;
  aces?: number;
  winners?: number;
  maxServe?: string;
};

/**
 * Generates a preview poster URL without exposing any API secret in client JavaScript.
 * (Never read VITE_* secret keys in browser bundles; route paid image APIs server-side only.)
 */
export async function generateMatchPoster(input: GeneratePosterInput): Promise<string> {
  return mockPosterUrl(input);
}

function mockPosterUrl(input: GeneratePosterInput): string {
  const params = new URLSearchParams({
    winner: input.winnerName,
    loser: input.loserName,
    score: input.score,
    style: input.style
  });
  return `https://placehold.co/1080x1920?text=${encodeURIComponent(`${input.winnerName} vs ${input.loserName}`)}&${params.toString()}`;
}
