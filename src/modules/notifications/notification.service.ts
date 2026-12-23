import { isValidObjectId } from "mongoose"
import { Notification } from "./notification.model.js"

export type NotificationType =
  | "listing_status"
  | "seller_application"
  | "order_placed"
  | "payment_success"
  | "order_status"

export interface CreateNotificationInput {
  userId: string
  type: NotificationType
  title: string
  message: string
  relatedId?: string
}

export async function notifyUser(input: CreateNotificationInput): Promise<void> {
  try {
    await Notification.create({
      userId: input.userId,
      type: input.type,
      title: input.title,
      message: input.message,
      relatedId: input.relatedId ?? null,
    })
  } catch (error) {
    console.error("Failed to create notification:", error)
  }
}

export async function getUserNotifications(userId: string) {
  const [notifications, unreadCount] = await Promise.all([
    Notification.find({ userId })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean(),
    Notification.countDocuments({ userId, isRead: false }),
  ])

  return { notifications, unreadCount }
}

export async function markNotificationRead(id: string, userId: string) {
  if (!isValidObjectId(id)) {
    return { updated: false as const, reason: "INVALID_ID" as const }
  }

  const notification = await Notification.findOneAndUpdate(
    { _id: id, userId },
    { $set: { isRead: true } },
    { new: true }
  ).lean()

  if (!notification) {
    return { updated: false as const, reason: "NOT_FOUND" as const }
  }

  return { updated: true as const, notification }
}

export async function markAllNotificationsRead(userId: string) {
  await Notification.updateMany(
    { userId, isRead: false },
    { $set: { isRead: true } }
  )
}
