import "dotenv/config"

function getEnv(key: string, fallback?: string): string {
  const value = process.env[key] ?? fallback
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`)
  }
  return value
}

export const env = {
  PORT: Number(process.env.PORT ?? 5000),
  NODE_ENV: process.env.NODE_ENV ?? "development",
  MONGODB_URI: getEnv("MONGODB_URI", "mongodb://localhost:27017/bechedaw"),
  CLIENT_URL: getEnv("CLIENT_URL", "http://localhost:3000").replace(
    /\/+$/,
    ""
  ),
  BETTER_AUTH_SECRET: getEnv(
    "BETTER_AUTH_SECRET",
    "dev-only-change-this-secret-32-chars"
  ),
  BETTER_AUTH_URL: getEnv(
    "BETTER_AUTH_URL",
    `http://localhost:${process.env.PORT ?? 5000}`
  ).replace(/\/+$/, ""),
  // Stripe keys are optional at boot (added later via .env); payment endpoints
  // return a clear "not configured" error until both values are present.
  STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY ?? "",
  STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET ?? "",
  STRIPE_CURRENCY: (
    process.env.STRIPE_CURRENCY ?? "bdt"
  ).toLowerCase(),
  // Gemini API key lives strictly on the backend.
  GEMINI_API_KEY: process.env.GEMINI_API_KEY ?? "",
  GEMINI_MODEL: process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite",
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID ?? "",
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET ?? "",
} as const
