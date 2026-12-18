import type { NextFunction, Request, Response } from "express"
import { createRemoteJWKSet, jwtVerify } from "jose"
import { ObjectId } from "mongodb"
import { getMongoDb } from "../config/db.js"
import { env } from "../config/env.js"

export type UserRole = "admin" | "user" | "seller"
export type SellerStatus = "pending" | "approved" | "rejected"

export interface AuthenticatedUser {
  id: string
  email: string
  name: string
  role: UserRole
  sellerStatus: SellerStatus
  isBanned: boolean
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser
    }
  }
}

const jwks = createRemoteJWKSet(new URL(`${env.BETTER_AUTH_URL}/api/auth/jwks`))

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization
    if (!authHeader?.startsWith("Bearer ")) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      })
      return
    }

    const token = authHeader.slice(7).trim()
    if (!token) {
      res.status(401).json({
        success: false,
        message: "Invalid authentication token.",
      })
      return
    }

    const { payload } = await jwtVerify(token, jwks, {
      issuer: env.BETTER_AUTH_URL,
      audience: env.BETTER_AUTH_URL,
    })

    const userId = payload.sub
    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Invalid token subject.",
      })
      return
    }

    const db = getMongoDb()
    const filters: Record<string, unknown>[] = [{ id: userId }]
    if (ObjectId.isValid(userId)) {
      filters.push({ _id: new ObjectId(userId) })
    }

    const userDoc = await db.collection("user").findOne({ $or: filters })

    if (!userDoc) {
      res.status(401).json({
        success: false,
        message: "User account not found.",
      })
      return
    }

    if (userDoc.isBanned === true) {
      res.status(403).json({
        success: false,
        message: "Your account has been suspended.",
      })
      return
    }

    req.user = {
      id: userId,
      email: String(userDoc.email ?? ""),
      name: String(userDoc.name ?? ""),
      role: (userDoc.role as UserRole) ?? "user",
      sellerStatus: (userDoc.sellerStatus as SellerStatus) ?? "pending",
      isBanned: Boolean(userDoc.isBanned),
    }

    next()
  } catch {
    res.status(401).json({
      success: false,
      message: "Invalid or expired authentication token.",
    })
  }
}
