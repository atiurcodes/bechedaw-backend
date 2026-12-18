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
} as const
