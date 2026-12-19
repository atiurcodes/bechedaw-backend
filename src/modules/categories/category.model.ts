import mongoose, {
  Schema,
  model,
  type InferSchemaType,
} from "mongoose"

const categorySchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    image: {
      type: String,
      required: true,
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
)

export type CategoryDocument = InferSchemaType<typeof categorySchema>

export const Category =
  mongoose.models.Category ||
  model("Category", categorySchema, "categories")
