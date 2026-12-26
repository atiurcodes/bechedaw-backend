import { getMongoDb } from "../../config/db.js"
import { ObjectId } from "mongodb"
import { Listing } from "../listings/listing.model.js"
import { notifyUser } from "../notifications/notification.service.js"
import { Order } from "../orders/order.model.js"

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

export async function getWishlist(userId: string) {
  const db = getMongoDb()

  const user = await db
    .collection("user")
    .findOne({ id: userId }, { projection: { wishlist: 1 } })

  const wishlistIds = user?.wishlist ?? []
  if (wishlistIds.length === 0) return []

  const objectIds = wishlistIds
    .filter((id: string) => ObjectId.isValid(id))
    .map((id: string) => new ObjectId(id))

  const listings = await Listing.find({ _id: { $in: objectIds } })
    .populate("categoryId", "name image")
    .lean()

  return listings
}

export async function toggleWishlist(
  userId: string,
  listingId: string
) {
  const db = getMongoDb()

  if (!ObjectId.isValid(listingId)) {
    return {
      success: false as const,
      reason: "INVALID_ID" as const,
    }
  }

  const listing = await Listing.findById(listingId).select("_id").lean()
  if (!listing) {
    return {
      success: false as const,
      reason: "NOT_FOUND" as const,
    }
  }

  const user = await db
    .collection("user")
    .findOne({ id: userId }, { projection: { wishlist: 1 } })

  const wishlist: string[] = user?.wishlist ?? []
  const exists = wishlist.includes(listingId)

  const newWishlist = exists
    ? wishlist.filter((id) => id !== listingId)
    : [...wishlist, listingId]

  await db
    .collection("user")
    .updateOne({ id: userId }, { $set: { wishlist: newWishlist } })

  return {
    success: true as const,
    wishlisted: !exists,
    wishlistCount: newWishlist.length,
  }
}

export async function queryUsers(params: {
  search?: string
  role?: string
  sellerStatus?: string
  page: number
  limit: number
}) {
  const db = getMongoDb()
  const filter: Record<string, unknown> = {}

  if (params.role) filter.role = params.role
  if (params.sellerStatus) filter.sellerStatus = params.sellerStatus

  if (params.search) {
    const regex = new RegExp(escapeRegex(params.search), "i")
    filter.$or = [{ name: regex }, { email: regex }]
  }

  const skip = (params.page - 1) * params.limit

  const [users, total] = await Promise.all([
    db
      .collection("user")
      .find(filter, {
        projection: {
          name: 1,
          email: 1,
          role: 1,
          sellerStatus: 1,
          isBanned: 1,
          businessName: 1,
          createdAt: 1,
          image: 1,
        },
      })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(params.limit)
      .toArray(),
    db.collection("user").countDocuments(filter),
  ])

  return {
    users: users.map((u) => ({ ...u, _id: String(u._id) })),
    meta: {
      page: params.page,
      limit: params.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
    },
  }
}

const currentUserProjection = {
  name: 1,
  email: 1,
  role: 1,
  sellerStatus: 1,
  isBanned: 1,
  emailVerified: 1,
  createdAt: 1,
  image: 1,
  phone: 1,
  address: 1,
  businessName: 1,
  businessDescription: 1,
}

export async function getCurrentUser(userId: string) {
  const db = getMongoDb()

  if (!ObjectId.isValid(userId)) {
    return null
  }

  const user = await db
    .collection("user")
    .findOne(
      { $or: [{ id: userId }, { _id: new ObjectId(userId) }] },
      { projection: currentUserProjection }
    )

  if (!user) return null
  return { ...user, _id: String(user._id) }
}

export interface UpdateCurrentUserInput {
  name?: string
  image?: string
  phone?: string
  address?: string
  businessName?: string
  businessDescription?: string
}

export async function updateCurrentUser(
  userId: string,
  input: UpdateCurrentUserInput
) {
  const db = getMongoDb()

  if (!ObjectId.isValid(userId)) {
    return { updated: false as const, reason: "INVALID_ID" as const }
  }

  // Only write the fields that were actually provided (validateBody has
  // already type-checked and trimmed them). Email/role/sellerStatus are
  // intentionally not updatable here.
  const updates: Record<string, unknown> = {}
  if (input.name !== undefined) updates.name = input.name
  if (input.image !== undefined) updates.image = input.image
  if (input.phone !== undefined) updates.phone = input.phone
  if (input.address !== undefined) updates.address = input.address
  if (input.businessName !== undefined)
    updates.businessName = input.businessName
  if (input.businessDescription !== undefined)
    updates.businessDescription = input.businessDescription

  if (Object.keys(updates).length === 0) {
    return { updated: false as const, reason: "NO_CHANGES" as const }
  }

  updates.updatedAt = new Date()

  const result = await db
    .collection("user")
    .updateOne(
      { $or: [{ id: userId }, { _id: new ObjectId(userId) }] },
      { $set: updates }
    )

  if (result.matchedCount === 0) {
    return { updated: false as const, reason: "NOT_FOUND" as const }
  }

  return { updated: true as const }
}

export async function getUserDetails(userId: string) {
  const db = getMongoDb()

  if (!ObjectId.isValid(userId)) {
    return null
  }

  const user = await db
    .collection("user")
    .findOne(
      { $or: [{ id: userId }, { _id: new ObjectId(userId) }] },
      { projection: currentUserProjection }
    )

  if (!user) return null

  // Spec row: "View user/seller details, orders, and (for sellers)
  // listings & sales summary" — everything the admin dialogs need in
  // one response. Orders always reflect purchases made by this account;
  // sellers additionally get their sales + listings.
  const [orders, sales, listings] = await Promise.all([
    Order.find({ buyerId: userId })
      .populate("listingId", "title images price status")
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
    user.role === "seller"
      ? Order.find({ sellerId: userId })
          .populate("listingId", "title images price status")
          .sort({ createdAt: -1 })
          .limit(10)
          .lean()
      : Promise.resolve([]),
    user.role === "seller"
      ? Listing.find({ sellerId: userId })
          .select("title price status")
          .sort({ createdAt: -1 })
          .limit(10)
          .lean()
      : Promise.resolve([]),
  ])

  return { ...user, _id: String(user._id), orders, sales, listings }
}

export async function toggleUserBan(userId: string, banned: boolean) {
  const db = getMongoDb()

  if (!ObjectId.isValid(userId)) {
    return { updated: false as const, reason: "INVALID_ID" as const }
  }

  const result = await db
    .collection("user")
    .updateOne(
      { $or: [{ id: userId }, { _id: new ObjectId(userId) }] },
      { $set: { isBanned: banned } }
    )

  if (result.matchedCount === 0) {
    return { updated: false as const, reason: "NOT_FOUND" as const }
  }

  return { updated: true as const }
}

export async function promoteToSeller(userId: string) {
  const db = getMongoDb()

  if (!ObjectId.isValid(userId)) {
    return { updated: false as const, reason: "INVALID_ID" as const }
  }

  const result = await db
    .collection("user")
    .updateOne(
      { $or: [{ id: userId }, { _id: new ObjectId(userId) }] },
      {
        $set: {
          role: "seller",
          sellerStatus: "approved",
        },
      }
    )

  if (result.matchedCount === 0) {
    return { updated: false as const, reason: "NOT_FOUND" as const }
  }

  return { updated: true as const }
}

export async function updateSellerStatus(
  userId: string,
  sellerStatus: "approved" | "rejected"
) {
  const db = getMongoDb()

  if (!ObjectId.isValid(userId)) {
    return { updated: false as const, reason: "INVALID_ID" as const }
  }

  const filter = { $or: [{ id: userId }, { _id: new ObjectId(userId) }] }
  const user = await db.collection("user").findOne(filter, {
    projection: { _id: 1, id: 1, role: 1 },
  })

  if (!user) {
    return { updated: false as const, reason: "NOT_FOUND" as const }
  }

  await db.collection("user").updateOne(filter, {
    $set: {
      role: "seller",
      sellerStatus,
      updatedAt: new Date(),
    },
  })

  const notifyUserId = String(user.id || user._id)
  await notifyUser({
    userId: notifyUserId,
    type: "seller_application",
    title:
      sellerStatus === "approved"
        ? "Seller account approved"
        : "Seller account rejected",
    message:
      sellerStatus === "approved"
        ? "Congratulations! Your seller account has been approved. You can now create listings."
        : "Your seller account request was rejected by an administrator.",
    relatedId: notifyUserId,
  })

  return { updated: true as const }
}
