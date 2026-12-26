/** Where this copy lives, for share links and for the Tsenta sign-in return address. */
export const siteUrl = (): string =>
  process.env.APP_URL?.replace(/\/$/, "") ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const hasAi = (): boolean => Boolean(process.env.ANTHROPIC_API_KEY);
