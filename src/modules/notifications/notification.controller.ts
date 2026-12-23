import type { NextFunction, Request, Response } from "express"
import * as notificationService from "./notification.service.js"

export async function getNotifications(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await notificationService.getUserNotifications(req.user!.id)
    res.status(200).json({
      success: true,
      data: result,
    })
  } catch (error) {
    next(error)
  }
}

export async function markAsRead(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await notificationService.markNotificationRead(
      String(req.params.id),
      req.user!.id
    )

    if (!result.updated) {
      res
        .status(result.reason === "INVALID_ID" ? 400 : 404)
        .json({
          success: false,
          message:
            result.reason === "INVALID_ID"
              ? "Invalid notification ID"
              : "Notification not found",
        })
      return
    }

    res.status(200).json({
      success: true,
      data: result.notification,
    })
  } catch (error) {
    next(error)
  }
}

export async function markAllAsRead(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await notificationService.markAllNotificationsRead(req.user!.id)
    res.status(200).json({
      success: true,
      message: "All notifications marked as read",
    })
  } catch (error) {
    next(error)
  }
}
