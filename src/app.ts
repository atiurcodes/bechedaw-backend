import cors from "cors"
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express"
import { toNodeHandler } from "better-auth/node"
import { getAuth } from "./config/auth.js"
import { connectDB } from "./config/db.js"
import { env } from "./config/env.js"
import categoryRoutes from "./modules/categories/category.routes.js"
import listingRoutes from "./modules/listings/listing.routes.js"
import sellerApplicationRoutes from "./modules/sellerApplications/sellerApplication.routes.js"
import orderRoutes from "./modules/orders/order.routes.js"
import reviewRoutes from "./modules/reviews/review.routes.js"
import analyticsRoutes from "./modules/analytics/analytics.routes.js"
import userRoutes from "./modules/users/user.routes.js"
import notificationRoutes from "./modules/notifications/notification.routes.js"
import aiRoutes from "./modules/ai/ai.routes.js"
import paymentRoutes, {
  stripeWebhookHandler,
} from "./modules/payments/payment.routes.js"

const app = express()

app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    exposedHeaders: ["set-auth-token"],
  })
)

// Ensure MongoDB connection is ready before Better Auth or API routes execute
app.use(async (_req: Request, _res: Response, next: NextFunction) => {
  try {
    await connectDB()
    next()
  } catch (error) {
    next(error)
  }
})

// Mount Better Auth handler BEFORE express.json()
app.all("/api/auth/*splat", (req: Request, res: Response, next: NextFunction) => {
  const handler = toNodeHandler(getAuth())
  Promise.resolve(handler(req, res)).catch(next)
})

// Stripe webhook needs the RAW body for signature verification, so it must be
// mounted before express.json() consumes the request body.
app.post(
  "/api/payments/webhook",
  express.raw({ type: "application/json" }),
  stripeWebhookHandler
)

app.use(express.json())

app.get("/", (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "Bechedaw API is running",
    health: "/api/health",
  })
})

app.get("/api/health", (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "Bechedaw API is running",
  })
})

app.use("/api/categories", categoryRoutes)
app.use("/api/listings", listingRoutes)
app.use("/api/seller-applications", sellerApplicationRoutes)
app.use("/api/orders", orderRoutes)
app.use("/api/reviews", reviewRoutes)
app.use("/api/analytics", analyticsRoutes)
app.use("/api/users", userRoutes)
app.use("/api/notifications", notificationRoutes)
app.use("/api/ai", aiRoutes)
app.use("/api/payments", paymentRoutes)

app.use((_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: "API route not found",
  })
})

app.use(
  (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message =
      err instanceof Error ? err.message : "Internal server error"
    res.status(500).json({
      success: false,
      message,
    })
  }
)

export default app
