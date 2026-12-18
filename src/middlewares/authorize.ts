import type { NextFunction, Request, Response } from "express"
import type { UserRole } from "./authenticate.js"

export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      })
      return
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        message: "You do not have permission to perform this action.",
      })
      return
    }

    next()
  }
}

export function requireApprovedSeller(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({
      success: false,
      message: "Authentication required.",
    })
    return
  }

  if (req.user.role !== "seller" || req.user.sellerStatus !== "approved") {
    res.status(403).json({
      success: false,
      message:
        "Your seller account requires admin approval before accessing seller resources.",
    })
    return
  }

  next()
}
