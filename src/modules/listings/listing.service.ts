import type { SortOrder } from "mongoose"
import { isValidObjectId } from "mongoose"
import { Category } from "../categories/category.model.js"
import { notifyUser } from "../notifications/notification.service.js"
import { Listing } from "./listing.model.js"
import type {
  CreateListingInput,
  UpdateListingInput,
} from "./listing.validation.js"

export interface ListingQueryOptions {
  search?: string
  category?: string
  minPrice?: number
  maxPrice?: number
  condition?: string
  location?: string
  sort?: string
  page: number
  limit: number
}

const PUBLIC_STATUSES = ["active", "approved"]

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

export async function queryPublicListings(options: ListingQueryOptions) {
  const filter: Record<string, unknown> = {
    status: { $in: PUBLIC_STATUSES },
  }

  if (options.search) {
    const regex = new RegExp(escapeRegex(options.search), "i")
    filter.$or = [{ title: regex }, { description: regex }]
  }

  if (options.category && isValidObjectId(options.category)) {
    filter.categoryId = options.category
  }

  if (options.minPrice !== undefined || options.maxPrice !== undefined) {
    const priceFilter: Record<string, number> = {}
    if (options.minPrice !== undefined && !Number.isNaN(options.minPrice)) {
      priceFilter.$gte = options.minPrice
    }
    if (options.maxPrice !== undefined && !Number.isNaN(options.maxPrice)) {
      priceFilter.$lte = options.maxPrice
    }
    if (Object.keys(priceFilter).length > 0) {
      filter.price = priceFilter
    }
  }

  if (options.condition) {
    filter.condition = options.condition
  }

  if (options.location) {
    filter.location = new RegExp(escapeRegex(options.location), "i")
  }

  let sortStage: Record<string, SortOrder> = { createdAt: -1 }
  switch (options.sort) {
    case "price_asc":
      sortStage = { price: 1 }
      break
    case "price_desc":
      sortStage = { price: -1 }
      break
    case "popular":
      sortStage = { views: -1, createdAt: -1 }
      break
    case "newest":
    default:
      sortStage = { createdAt: -1 }
      break
  }

  const skip = (options.page - 1) * options.limit

  const [listings, total] = await Promise.all([
    Listing.find(filter)
      .populate("categoryId", "name image")
      .sort(sortStage)
      .skip(skip)
      .limit(options.limit)
      .lean(),
    Listing.countDocuments(filter),
  ])

  return {
    listings,
    meta: {
      page: options.page,
      limit: options.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / options.limit)),
    },
  }
}

export async function getFeaturedListings(limit = 8) {
  return Listing.find({
    status: { $in: PUBLIC_STATUSES },
    isFeatured: true,
  })
    .populate("categoryId", "name image")
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean()
}

export async function getListingByIdAndIncrementViews(id: string) {
  return Listing.findByIdAndUpdate(
    id,
    { $inc: { views: 1 } },
    { new: true }
  )
    .populate("categoryId", "name image")
    .lean()
}

export async function getSellerListings(sellerId: string) {
  return Listing.find({ sellerId })
    .populate("categoryId", "name image")
    .sort({ createdAt: -1 })
    .lean()
}

export async function createListing(
  sellerId: string,
  input: CreateListingInput
) {
  const categoryExists = await Category.exists({
    _id: input.categoryId,
    isActive: true,
  })
  if (!categoryExists) {
    return { created: false as const, reason: "CATEGORY_NOT_FOUND" as const }
  }

  const listing = await Listing.create({
    ...input,
    sellerId,
    status: "pending",
  })

  return { created: true as const, listing }
}

export async function updateSellerListing(
  listingId: string,
  sellerId: string,
  input: UpdateListingInput
) {
  if (input.categoryId) {
    const categoryExists = await Category.exists({
      _id: input.categoryId,
      isActive: true,
    })
    if (!categoryExists) {
      return { updated: false as const, reason: "CATEGORY_NOT_FOUND" as const }
    }
  }

  const existing = await Listing.findById(listingId)
  if (!existing) {
    return { updated: false as const, reason: "NOT_FOUND" as const }
  }

  if (existing.sellerId !== sellerId) {
    return { updated: false as const, reason: "FORBIDDEN" as const }
  }

  if (existing.status === "sold") {
    return { updated: false as const, reason: "ALREADY_SOLD" as const }
  }

  Object.assign(existing, input)
  await existing.save()

  return { updated: true as const, listing: existing }
}

export async function deleteSellerListing(listingId: string, sellerId: string) {
  const existing = await Listing.findById(listingId)
  if (!existing) {
    return { deleted: false as const, reason: "NOT_FOUND" as const }
  }

  if (existing.sellerId !== sellerId) {
    return { deleted: false as const, reason: "FORBIDDEN" as const }
  }

  await existing.deleteOne()
  return { deleted: true as const }
}

export async function queryAdminListings(params: {
  status?: string
  sellerId?: string
  search?: string
  page: number
  limit: number
}) {
  const filter: Record<string, unknown> = {}

  if (params.status) {
    filter.status = params.status
  }
  if (params.sellerId) {
    filter.sellerId = params.sellerId
  }
  if (params.search) {
    const regex = new RegExp(escapeRegex(params.search), "i")
    filter.$or = [{ title: regex }, { description: regex }]
  }

  const skip = (params.page - 1) * params.limit
  const [listings, total] = await Promise.all([
    Listing.find(filter)
      .populate("categoryId", "name")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(params.limit)
      .lean(),
    Listing.countDocuments(filter),
  ])

  return {
    listings,
    meta: {
      page: params.page,
      limit: params.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
    },
  }
}

export async function adminUpdateListingStatus(
  id: string,
  status: "active" | "approved" | "rejected"
) {
  const updated = await Listing.findByIdAndUpdate(
    id,
    { status },
    { new: true, runValidators: true }
  ).lean()

  if (updated) {
    const isApproved = status === "active" || status === "approved"
    await notifyUser({
      userId: updated.sellerId,
      type: "listing_status",
      title: isApproved ? "Listing approved" : "Listing rejected",
      message: isApproved
        ? `Your listing "${updated.title}" has been approved and is now live.`
        : `Your listing "${updated.title}" was rejected by moderation.`,
      relatedId: String(updated._id),
    })
  }

  return updated
}

export async function adminToggleFeatureListing(
  id: string,
  isFeatured: boolean
) {
  return Listing.findByIdAndUpdate(
    id,
    { isFeatured },
    { new: true, runValidators: true }
  ).lean()
}

export async function adminDeleteListing(id: string) {
  return Listing.findByIdAndDelete(id).lean()
}
