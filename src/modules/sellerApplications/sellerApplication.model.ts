import mongoose, {
  Schema,
  model,
  type InferSchemaType,
} from "mongoose"

const sellerApplicationSchema = new Schema(
  {
    userId: {
      type: String,
      required: true,
      index: true,
    },
    businessName: {
      type: String,
      required: true,
      trim: true,
    },
    businessDescription: {
      type: String,
      required: true,
      trim: true,
    },
    nidOrDocument: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    reviewedBy: {
      type: String,
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
)

export type SellerApplicationDocument = InferSchemaType<
  typeof sellerApplicationSchema
>

export const SellerApplication =
  mongoose.models.SellerApplication ||
  model("SellerApplication", sellerApplicationSchema, "sellerApplications")
