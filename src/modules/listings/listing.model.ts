import mongoose, {
  Schema,
  model,
  type InferSchemaType,
} from "mongoose"

const listingSchema = new Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    images: {
      type: [String],
      required: true,
      validate: {
        validator: (val: string[]) => Array.isArray(val) && val.length > 0,
        message: "At least one product image is required",
      },
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },
    condition: {
      type: String,
      enum: ["new", "like-new", "used", "refurbished"],
      required: true,
    },
    location: {
      type: String,
      required: true,
      trim: true,
    },
    sellerId: {
      type: String,
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "sold", "active"],
      default: "pending",
      index: true,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    views: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
)

listingSchema.index({ status: 1, categoryId: 1, price: 1 })
listingSchema.index({ status: 1, createdAt: -1 })
listingSchema.index({ status: 1, views: -1 })

export type ListingDocument = InferSchemaType<typeof listingSchema>

export const Listing =
  mongoose.models.Listing ||
  model("Listing", listingSchema, "listings")
