import { Order } from "../orders/order.model.js"
import { Review } from "../reviews/review.model.js"
import { getMongoDb } from "../../config/db.js"

export async function getUserStats(userId: string) {
  const [totalOrders, spentResult, recentOrders, recentReviews, userDoc] =
    await Promise.all([
      Order.countDocuments({ buyerId: userId }),

      // Aggregation: total amount spent (only paid orders)
      Order.aggregate([
        { $match: { buyerId: userId, paymentStatus: "paid" } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),

      Order.find({ buyerId: userId })
        .populate("listingId", "title images price status")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),

      Review.find({ reviewerId: userId })
        .populate("listingId", "title images")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),

      getMongoDb()
        .collection("user")
        .findOne({ id: userId }, { projection: { wishlist: 1 } }),
    ])

  return {
    totalOrders,
    totalSpent: spentResult[0]?.total ?? 0,
    wishlistCount: userDoc?.wishlist?.length ?? 0,
    recentOrders,
    recentReviews,
  }
}
