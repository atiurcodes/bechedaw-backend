import type { NextFunction, Request, Response } from "express"
import * as userService from "./user.service.js"

export async function getWishlist(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const listings = await userService.getWishlist(req.user!.id)
    res.status(200).json({ success: true, data: listings })
  } catch (error) {
    next(error)
  }
}

export async function toggleWishlist(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await userService.toggleWishlist(
      req.user!.id,
      String(req.params.listingId)
    )

    if (!result.success) {
      res
        .status(404)
        .json({ success: false, message: "Listing not found" })
      return
    }

    res.status(200).json({
      success: true,
      message: result.wishlisted
        ? "Added to wishlist"
        : "Removed from wishlist",
      data: {
        wishlisted: result.wishlisted,
        wishlistCount: result.wishlistCount,
      },
    })
  } catch (error) {
    next(error)
  }
}

export async function getCurrentUser(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await userService.getCurrentUser(req.user!.id)

    if (!user) {
      res
        .status(404)
        .json({ success: false, message: "User not found" })
      return
    }

    res.status(200).json({ success: true, data: user })
  } catch (error) {
    next(error)
  }
}

export async function updateCurrentUser(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await userService.updateCurrentUser(
      req.user!.id,
      req.body
    )

    if (!result.updated) {
      const messages: Record<
        string,
        { code: number; msg: string }
      > = {
        INVALID_ID: { code: 400, msg: "Invalid user ID" },
        NOT_FOUND: { code: 404, msg: "User not found" },
        NO_CHANGES: { code: 400, msg: "No updatable fields provided" },
      }
      const info =
        messages[result.reason] || { code: 400, msg: "Update failed" }
      res
        .status(info.code)
        .json({ success: false, message: info.msg })
      return
    }

    const user = await userService.getCurrentUser(req.user!.id)
    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: user,
    })
  } catch (error) {
    next(error)
  }
}

export async function getUsers(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const page = Math.max(1, Number(req.query.page) || 1)
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20))

    const result = await userService.queryUsers({
      search:
        typeof req.query.search === "string"
          ? req.query.search.trim()
          : undefined,
      role:
        typeof req.query.role === "string" ? req.query.role : undefined,
      sellerStatus:
        typeof req.query.sellerStatus === "string"
          ? req.query.sellerStatus
          : undefined,
      page,
      limit,
    })

    res.status(200).json({
      success: true,
      data: result.users,
      meta: result.meta,
    })
  } catch (error) {
    next(error)
  }
}

export async function getUserDetails(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await userService.getUserDetails(String(req.params.id))

    if (!user) {
      res
        .status(404)
        .json({ success: false, message: "User not found" })
      return
    }

    res.status(200).json({ success: true, data: user })
  } catch (error) {
    next(error)
  }
}

export async function updateUserBan(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await userService.toggleUserBan(
      String(req.params.id),
      req.body.isBanned
    )

    if (!result.updated) {
      res
        .status(404)
        .json({ success: false, message: "User not found" })
      return
    }

    res.status(200).json({
      success: true,
      message: req.body.isBanned
        ? "User banned successfully"
        : "User unbanned successfully",
    })
  } catch (error) {
    next(error)
  }
}

export async function promoteUserToSeller(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await userService.promoteToSeller(
      String(req.params.id)
    )

    if (!result.updated) {
      res
        .status(404)
        .json({ success: false, message: "User not found" })
      return
    }

    res.status(200).json({
      success: true,
      message: "User promoted to seller",
    })
  } catch (error) {
    next(error)
  }
}

export async function updateSellerStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await userService.updateSellerStatus(
      String(req.params.id),
      req.body.sellerStatus
    )

    if (!result.updated) {
      res
        .status(result.reason === "INVALID_ID" ? 400 : 404)
        .json({
          success: false,
          message:
            result.reason === "INVALID_ID"
              ? "Invalid user ID"
              : "Seller not found",
        })
      return
    }

    res.status(200).json({
      success: true,
      message:
        req.body.sellerStatus === "approved"
          ? "Seller approved successfully"
          : "Seller rejected successfully",
    })
  } catch (error) {
    next(error)
  }
}
