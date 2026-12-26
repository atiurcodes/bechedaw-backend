import { betterAuth } from "better-auth"
import { mongodbAdapter } from "@better-auth/mongo-adapter"
import { bearer, jwt } from "better-auth/plugins"
import { getMongoClient, getMongoDb } from "./db.js"
import { env } from "./env.js"

type AdapterDb = Parameters<typeof mongodbAdapter>[0]
type AdapterClient = NonNullable<Parameters<typeof mongodbAdapter>[1]>["client"]

function createAuthInstance() {
  const client = getMongoClient() as unknown as AdapterClient
  const db = getMongoDb() as unknown as AdapterDb

  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [env.CLIENT_URL],
    database: mongodbAdapter(db, { client }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 6,
    },
    socialProviders:
      env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
        ? {
            google: {
              clientId: env.GOOGLE_CLIENT_ID,
              clientSecret: env.GOOGLE_CLIENT_SECRET,
            },
          }
        : undefined,
    account: {
      // Cross-domain frontend -> backend OAuth redirects do not reliably carry
      // the state cookie across top-level navigation; state is still verified
      // against MongoDB's verification collection.
      skipStateCookieCheck: true,
      accountLinking: {
        enabled: true,
        trustedProviders: ["google"],
        requireLocalEmailVerified: false,
      },
    },
    user: {
      additionalFields: {
        role: {
          type: "string",
          required: false,
          defaultValue: "user",
          input: true,
        },
        sellerStatus: {
          type: "string",
          required: false,
          defaultValue: "pending",
          input: false,
        },
        isBanned: {
          type: "boolean",
          required: false,
          defaultValue: false,
          input: false,
        },
        profileImage: {
          type: "string",
          required: false,
          input: true,
        },
        phone: {
          type: "string",
          required: false,
          input: true,
        },
        address: {
          type: "string",
          required: false,
          input: true,
        },
        businessName: {
          type: "string",
          required: false,
          input: true,
        },
        businessDescription: {
          type: "string",
          required: false,
          input: true,
        },
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            const requestedRole =
              user.role === "seller" ? "seller" : "user"

            return {
              data: {
                ...user,
                role: requestedRole,
                sellerStatus: "pending",
                isBanned: false,
              },
            }
          },
        },
      },
    },
    plugins: [jwt(), bearer()],
    advanced: {
      defaultCookieAttributes:
        env.NODE_ENV === "production" || process.env.VERCEL === "1"
          ? {
              sameSite: "none",
              secure: true,
            }
          : undefined,
    },
  })
}

type AuthInstance = ReturnType<typeof createAuthInstance>

let authInstance: AuthInstance | null = null

export function getAuth(): AuthInstance {
  if (!authInstance) {
    authInstance = createAuthInstance()
  }
  return authInstance
}
