import type { NextFunction, Request, Response } from "express"
import * as analyticsService from "./analytics.service.js"

export async function getUserStats(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const stats = await analyticsService.getUserStats(req.user!.id)
    res.status(200).json({ success: true, data: stats })
  } catch (error) {
    next(error)
  }
}
