import mongoose, { Schema, model, type InferSchemaType } from "mongoose"

const notificationSchema = new Schema(
  {
    userId: {
      type: String,
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: [
        "listing_status",
        "seller_application",
        "order_placed",
        "payment_success",
        "order_status",
      ],
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    relatedId: {
      type: String,
      default: null,
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
)

notificationSchema.index({ userId: 1, createdAt: -1 })

export type NotificationDocument = InferSchemaType<typeof notificationSchema>

export const Notification =
  mongoose.models.Notification ||
  model("Notification", notificationSchema, "notifications")
