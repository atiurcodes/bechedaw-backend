import { ObjectId } from "mongodb"
import { getMongoDb } from "../../config/db.js"
import { SellerApplication } from "./sellerApplication.model.js"
import type { CreateSellerApplicationInput } from "./sellerApplication.validation.js"

export async function submitApplication(
  userId: string,
  input: CreateSellerApplicationInput
) {
  const existingPending = await SellerApplication.exists({
    userId,
    status: "pending",
  })

  if (existingPending) {
    return { created: false as const, reason: "ALREADY_PENDING" as const }
  }

  const application = await SellerApplication.create({
    userId,
    ...input,
    status: "pending",
  })

  return { created: true as const, application }
}

export async function getMyLatestApplication(userId: string) {
  return SellerApplication.findOne({ userId })
    .sort({ createdAt: -1 })
    .lean()
}

export async function listApplications(status?: string) {
  const filter: Record<string, unknown> = {}
  if (status && ["pending", "approved", "rejected"].includes(status)) {
    filter.status = status
  }

  return SellerApplication.find(filter).sort({ createdAt: -1 }).lean()
}

export async function reviewApplication(
  applicationId: string,
  adminId: string,
  status: "approved" | "rejected"
) {
  const application = await SellerApplication.findById(applicationId)
  if (!application) {
    return { updated: false as const, reason: "NOT_FOUND" as const }
  }

  application.status = status
  application.reviewedBy = adminId
  application.reviewedAt = new Date()
  await application.save()

  const db = getMongoDb()
  const userFilters: Record<string, unknown>[] = [{ id: application.userId }]
  if (ObjectId.isValid(application.userId)) {
    userFilters.push({ _id: new ObjectId(application.userId) })
  }

  if (status === "approved") {
    await db.collection("user").updateOne(
      { $or: userFilters },
      {
        $set: {
          role: "seller",
          sellerStatus: "approved",
          businessName: application.businessName,
          businessDescription: application.businessDescription,
        },
      }
    )
  } else {
    await db.collection("user").updateOne(
      { $or: userFilters },
      {
        $set: {
          sellerStatus: "rejected",
        },
      }
    )
  }

  return { updated: true as const, application }
}
