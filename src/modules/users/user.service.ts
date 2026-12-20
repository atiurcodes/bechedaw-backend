import { getMongoDb } from "../../config/db.js"
import { ObjectId } from "mongodb"
import { Listing } from "../listings/listing.model.js"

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

export async function getUserDetails(userId: string) {
  const db = getMongoDb()

  if (!ObjectId.isValid(userId)) {
    return null
  }

  const user = await db
    .collection("user")
    .findOne(
      { $or: [{ id: userId }, { _id: new ObjectId(userId) }] },
      {
        projection: {
          name: 1,
          email: 1,
          role: 1,
          sellerStatus: 1,
          isBanned: 1,
          emailVerified: 1,
          createdAt: 1,
          image: 1,
          phone: 1,
          businessName: 1,
          businessDescription: 1,
        },
      }
    )

  if (!user) return null
  return { ...user, _id: String(user._id) }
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
