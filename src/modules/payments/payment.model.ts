import mongoose, {
  Schema,
  model,
  type InferSchemaType,
} from "mongoose"

const paymentSchema = new Schema(
  {
    transactionId: {
      type: String,
      required: true,
      unique: true,
    },
    stripeSessionId: {
      type: String,
      required: true,
      unique: true,
    },
    orderId: {
      type: Schema.Types.ObjectId,
      ref: "Order",
      required: true,
      index: true,
    },
    buyerId: {
      type: String,
      required: true,
      index: true,
    },
    sellerId: {
      type: String,
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      required: true,
      lowercase: true,
    },
    method: {
      type: String,
      enum: ["stripe"],
      default: "stripe",
    },
    status: {
      type: String,
      enum: ["paid", "failed", "refunded"],
      default: "paid",
      index: true,
    },
    paidAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
)

paymentSchema.index({ buyerId: 1, createdAt: -1 })
paymentSchema.index({ sellerId: 1, createdAt: -1 })

export type PaymentDocument = InferSchemaType<typeof paymentSchema>

export const Payment =
  mongoose.models.Payment || model("Payment", paymentSchema, "payments")
