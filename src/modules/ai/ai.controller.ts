import type { NextFunction, Request, Response } from "express"
import * as aiService from "./ai.service.js"

export async function chat(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await aiService.generateAssistantReply(req.body)
    if (!result.ok) {
      res.status(result.status).json({
        success: false,
        message: result.message,
      })
      return
    }

    res.status(200).json({
      success: true,
      data: result.data,
    })
  } catch (error) {
    next(error)
  }
}
