import { Order } from "../orders/order.model.js"
import { Listing } from "../listings/listing.model.js"
import { Review } from "../reviews/review.model.js"
import { SellerApplication } from "../sellerApplications/sellerApplication.model.js"
import { getMongoDb } from "../../config/db.js"

export async function getUserStats(userId: string) {
  const [totalOrders, spentResult, recentOrders, recentReviews, userDoc] =
    await Promise.all([
      Order.countDocuments({ buyerId: userId }),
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

export async function getSellerStats(sellerId: string) {
  const [
    totalListings,
    activeListings,
    pendingListings,
    soldListings,
    totalOrders,
    paidOrders,
    revenueResult,
    pendingShipments,
    recentOrders,
    salesTrend,
  ] = await Promise.all([
    Listing.countDocuments({ sellerId }),
    Listing.countDocuments({
      sellerId,
      status: { $in: ["active", "approved"] },
    }),
    Listing.countDocuments({ sellerId, status: "pending" }),
    Listing.countDocuments({ sellerId, status: "sold" }),
    Order.countDocuments({ sellerId }),
    Order.countDocuments({ sellerId, paymentStatus: "paid" }),
    Order.aggregate([
      { $match: { sellerId, paymentStatus: "paid" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
    Order.countDocuments({
      sellerId,
      status: { $in: ["confirmed", "pending"] },
      paymentStatus: "paid",
    }),
    Order.find({ sellerId })
      .populate("listingId", "title images")
      .populate("buyerId", "name")
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
    Order.aggregate([
      { $match: { sellerId, paymentStatus: "paid" } },
      {
        $group: {
          _id: {
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" },
          },
          total: { $sum: "$amount" },
          count: { $sum: 1 },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
      { $limit: 12 },
    ]),
  ])

  return {
    totalListings,
    activeListings,
    pendingListings,
    soldListings,
    totalOrders,
    paidOrders,
    totalRevenue: revenueResult[0]?.total ?? 0,
    pendingShipments,
    recentOrders,
    salesTrend: salesTrend.map((s) => ({
      year: s._id.year,
      month: s._id.month,
      total: s.total,
      count: s.count,
    })),
  }
}

export async function getAdminStats() {
  const db = getMongoDb()

  const [
    totalUsers,
    totalSellers,
    pendingSellers,
    approvedSellers,
    totalListings,
    activeListings,
    pendingListings,
    soldListings,
    totalOrders,
    paidOrders,
    revenueResult,
    pendingApplications,
    monthlyOrders,
    monthlyListings,
    topCategories,
    sellerApplicationTrends,
  ] = await Promise.all([
    db.collection("user").countDocuments(),
    db.collection("user").countDocuments({ role: "seller" }),
    db
      .collection("user")
      .countDocuments({ role: "seller", sellerStatus: "pending" }),
    db
      .collection("user")
      .countDocuments({ role: "seller", sellerStatus: "approved" }),
    Listing.countDocuments(),
    Listing.countDocuments({
      status: { $in: ["active", "approved"] },
    }),
    Listing.countDocuments({ status: "pending" }),
    Listing.countDocuments({ status: "sold" }),
    Order.countDocuments(),
    Order.countDocuments({ paymentStatus: "paid" }),
    Order.aggregate([
      { $match: { paymentStatus: "paid" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
    SellerApplication.countDocuments({ status: "pending" }),
    Order.aggregate([
      {
        $group: {
          _id: {
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { "_id.year": -1, "_id.month": -1 } },
      { $limit: 12 },
    ]),
    Listing.aggregate([
      {
        $group: {
          _id: {
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { "_id.year": -1, "_id.month": -1 } },
      { $limit: 12 },
    ]),
    Listing.aggregate([
      {
        $match: { status: { $in: ["active", "approved", "sold"] } },
      },
      { $group: { _id: "$categoryId", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 6 },
      {
        $lookup: {
          from: "categories",
          localField: "_id",
          foreignField: "_id",
          as: "category",
        },
      },
      { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
      { $project: { _id: 0, name: "$category.name", count: 1 } },
    ]),
    SellerApplication.aggregate([
      {
        $group: {
          _id: {
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" },
          },
          total: { $sum: 1 },
          approved: {
            $sum: { $cond: [{ $eq: ["$status", "approved"] }, 1, 0] },
          },
          rejected: {
            $sum: { $cond: [{ $eq: ["$status", "rejected"] }, 1, 0] },
          },
          pending: {
            $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] },
          },
        },
      },
      { $sort: { "_id.year": -1, "_id.month": -1 } },
      { $limit: 12 },
      {
        $project: {
          _id: 0,
          year: "$_id.year",
          month: "$_id.month",
          total: 1,
          approved: 1,
          rejected: 1,
          pending: 1,
        },
      },
    ]),
  ])

  return {
    totalUsers,
    totalSellers,
    pendingSellers,
    approvedSellers,
    totalListings,
    activeListings,
    pendingListings,
    soldListings,
    totalOrders,
    paidOrders,
    totalRevenue: revenueResult[0]?.total ?? 0,
    pendingApplications,
    monthlyOrders: monthlyOrders.map((m) => ({
      year: m._id.year,
      month: m._id.month,
      count: m.count,
    })),
    monthlyListings: monthlyListings.map((m) => ({
      year: m._id.year,
      month: m._id.month,
      count: m.count,
    })),
    topCategories,
    sellerApplicationTrends,
  }
}
