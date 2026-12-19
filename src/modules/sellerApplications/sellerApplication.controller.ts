import type { NextFunction, Request, Response } from "express"
import { isValidObjectId } from "mongoose"
import * as sellerAppService from "./sellerApplication.service.js"

export async function submitApplication(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (req.user!.role === "seller" && req.user!.sellerStatus === "approved") {
      res.status(400).json({
        success: false,
        message: "You are already an approved seller.",
      })
      return
    }

    const result = await sellerAppService.submitApplication(
      req.user!.id,
      req.body
    )

    if (!result.created) {
      res.status(409).json({
        success: false,
        message: "You already have a pending seller application.",
      })
      return
    }

    res.status(201).json({
      success: true,
      message: "Seller application submitted for admin review.",
      data: result.application,
    })
  } catch (error) {
    next(error)
  }
}

export async function getMyApplication(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const application = await sellerAppService.getMyLatestApplication(
      req.user!.id
    )
    res.status(200).json({
      success: true,
      data: application,
    })
  } catch (error) {
    next(error)
  }
}

export async function listApplications(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined
    const applications = await sellerAppService.listApplications(status)
    res.status(200).json({
      success: true,
      data: applications,
    })
  } catch (error) {
    next(error)
  }
}

export async function reviewApplication(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id)
    if (!isValidObjectId(id)) {
      res
        .status(400)
        .json({ success: false, message: "Invalid application ID" })
      return
    }

    const result = await sellerAppService.reviewApplication(
      id,
      req.user!.id,
      req.body.status
    )

    if (!result.updated) {
      res
        .status(404)
        .json({ success: false, message: "Seller application not found" })
      return
    }

    res.status(200).json({
      success: true,
      message: `Seller application ${req.body.status}.`,
      data: result.application,
    })
  } catch (error) {
    next(error)
  }
}
