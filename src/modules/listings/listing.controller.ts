import type { NextFunction, Request, Response } from "express"
import { isValidObjectId } from "mongoose"
import * as listingService from "./listing.service.js"

export async function getPublicListings(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const page = Math.max(1, Number(req.query.page) || 1)
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12))

    const result = await listingService.queryPublicListings({
      search:
        typeof req.query.search === "string"
          ? req.query.search.trim()
          : undefined,
      category:
        typeof req.query.category === "string" ? req.query.category : undefined,
      minPrice:
        req.query.minPrice !== undefined
          ? Number(req.query.minPrice)
          : undefined,
      maxPrice:
        req.query.maxPrice !== undefined
          ? Number(req.query.maxPrice)
          : undefined,
      condition:
        typeof req.query.condition === "string"
          ? req.query.condition
          : undefined,
      location:
        typeof req.query.location === "string"
          ? req.query.location.trim()
          : undefined,
      sort: typeof req.query.sort === "string" ? req.query.sort : undefined,
      page,
      limit,
    })

    res.status(200).json({
      success: true,
      data: result.listings,
      meta: result.meta,
    })
  } catch (error) {
    next(error)
  }
}

export async function getFeaturedListings(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const limit = Math.min(20, Math.max(1, Number(req.query.limit) || 8))
    const listings = await listingService.getFeaturedListings(limit)
    res.status(200).json({ success: true, data: listings })
  } catch (error) {
    next(error)
  }
}

export async function getListingDetails(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id)
    if (!isValidObjectId(id)) {
      res.status(400).json({ success: false, message: "Invalid listing ID" })
      return
    }

    const listing = await listingService.getListingByIdAndIncrementViews(id)
    if (!listing) {
      res.status(404).json({ success: false, message: "Listing not found" })
      return
    }

    res.status(200).json({ success: true, data: listing })
  } catch (error) {
    next(error)
  }
}

export async function getMyListings(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const listings = await listingService.getSellerListings(req.user!.id)
    res.status(200).json({ success: true, data: listings })
  } catch (error) {
    next(error)
  }
}

export async function createListing(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await listingService.createListing(req.user!.id, req.body)
    if (!result.created) {
      res.status(400).json({
        success: false,
        message: "Selected category does not exist or is inactive",
      })
      return
    }

    res.status(201).json({
      success: true,
      message: "Listing submitted for admin approval",
      data: result.listing,
    })
  } catch (error) {
    next(error)
  }
}

export async function updateListing(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id)
    if (!isValidObjectId(id)) {
      res.status(400).json({ success: false, message: "Invalid listing ID" })
      return
    }

    const result = await listingService.updateSellerListing(
      id,
      req.user!.id,
      req.body
    )

    if (!result.updated) {
      if (result.reason === "NOT_FOUND") {
        res.status(404).json({ success: false, message: "Listing not found" })
        return
      }
      if (result.reason === "FORBIDDEN") {
        res.status(403).json({
          success: false,
          message: "You can only update your own listings",
        })
        return
      }
      if (result.reason === "ALREADY_SOLD") {
        res.status(400).json({
          success: false,
          message: "Sold listings cannot be edited",
        })
        return
      }
      res.status(400).json({
        success: false,
        message: "Selected category does not exist or is inactive",
      })
      return
    }

    res.status(200).json({
      success: true,
      message: "Listing updated successfully",
      data: result.listing,
    })
  } catch (error) {
    next(error)
  }
}

export async function deleteListing(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id)
    if (!isValidObjectId(id)) {
      res.status(400).json({ success: false, message: "Invalid listing ID" })
      return
    }

    const result = await listingService.deleteSellerListing(id, req.user!.id)
    if (!result.deleted) {
      if (result.reason === "FORBIDDEN") {
        res.status(403).json({
          success: false,
          message: "You can only delete your own listings",
        })
        return
      }
      res.status(404).json({ success: false, message: "Listing not found" })
      return
    }

    res.status(200).json({
      success: true,
      message: "Listing deleted successfully",
    })
  } catch (error) {
    next(error)
  }
}

export async function getAdminListings(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const page = Math.max(1, Number(req.query.page) || 1)
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20))

    const result = await listingService.queryAdminListings({
      status:
        typeof req.query.status === "string" ? req.query.status : undefined,
      sellerId:
        typeof req.query.sellerId === "string" ? req.query.sellerId : undefined,
      search:
        typeof req.query.search === "string"
          ? req.query.search.trim()
          : undefined,
      page,
      limit,
    })

    res.status(200).json({
      success: true,
      data: result.listings,
      meta: result.meta,
    })
  } catch (error) {
    next(error)
  }
}

export async function updateListingStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id)
    if (!isValidObjectId(id)) {
      res.status(400).json({ success: false, message: "Invalid listing ID" })
      return
    }

    const updated = await listingService.adminUpdateListingStatus(
      id,
      req.body.status
    )
    if (!updated) {
      res.status(404).json({ success: false, message: "Listing not found" })
      return
    }

    res.status(200).json({
      success: true,
      message: `Listing status updated to ${req.body.status}`,
      data: updated,
    })
  } catch (error) {
    next(error)
  }
}

export async function toggleFeatureListing(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id)
    if (!isValidObjectId(id)) {
      res.status(400).json({ success: false, message: "Invalid listing ID" })
      return
    }

    const updated = await listingService.adminToggleFeatureListing(
      id,
      req.body.isFeatured
    )
    if (!updated) {
      res.status(404).json({ success: false, message: "Listing not found" })
      return
    }

    res.status(200).json({
      success: true,
      message: `Listing ${req.body.isFeatured ? "featured" : "unfeatured"}`,
      data: updated,
    })
  } catch (error) {
    next(error)
  }
}

export async function adminRemoveListing(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id)
    if (!isValidObjectId(id)) {
      res.status(400).json({ success: false, message: "Invalid listing ID" })
      return
    }

    const deleted = await listingService.adminDeleteListing(id)
    if (!deleted) {
      res.status(404).json({ success: false, message: "Listing not found" })
      return
    }

    res.status(200).json({
      success: true,
      message: "Listing removed by admin",
    })
  } catch (error) {
    next(error)
  }
}
