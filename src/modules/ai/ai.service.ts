import { GoogleGenAI, Type } from "@google/genai"
import { env } from "../../config/env.js"
import { Category } from "../categories/category.model.js"
import { Listing } from "../listings/listing.model.js"
import type { AiChatInput } from "./ai.validation.js"

let geminiClient: GoogleGenAI | null = null

function getGeminiClient(): GoogleGenAI | null {
  if (!env.GEMINI_API_KEY) return null
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY })
  }
  return geminiClient
}

interface SafeCatalogListing {
  _id: string
  title: string
  description: string
  price: number
  condition: string
  location: string
  category: string
  image?: string
}

export async function generateAssistantReply(input: AiChatInput) {
  const ai = getGeminiClient()
  if (!ai) {
    return {
      ok: false as const,
      status: 503,
      message:
        "Bechedaw Assistant is not configured yet. Please add GEMINI_API_KEY in api/.env.",
    }
  }

  // Load only safe, public catalog data (never expose user PII)
  const [categories, rawListings] = await Promise.all([
    Category.find({ isActive: true }).select("name description").lean(),
    Listing.find({ status: { $in: ["active", "approved"] } })
      .populate("categoryId", "name")
      .select("_id title description price condition location images categoryId")
      .sort({ createdAt: -1 })
      .limit(30)
      .lean(),
  ])

  const catalog: SafeCatalogListing[] = rawListings.map((item) => {
    const categoryName =
      typeof item.categoryId === "object" &&
      item.categoryId !== null &&
      "name" in item.categoryId
        ? String((item.categoryId as { name: string }).name)
        : "General"

    return {
      _id: String(item._id),
      title: item.title,
      description: item.description.slice(0, 180),
      price: item.price,
      condition: item.condition,
      location: item.location,
      category: categoryName,
      image: Array.isArray(item.images) ? item.images[0] : undefined,
    }
  })

  const catalogById = new Map(catalog.map((c) => [c._id, c]))

  const systemInstruction = `You are "Bechedaw Assistant", the official AI shopping assistant for Bechedaw.com, a community marketplace for pre-owned goods in Bangladesh.

STRICT RULES:
1. ONLY recommend products that exist in the "ACTIVE LISTINGS CATALOG" JSON provided below.
2. NEVER invent, guess, or fabricate listing IDs, titles, prices, locations, or availability.
3. If no listings in the catalog match the user's request, honestly tell them no exact match is currently available and suggest checking related categories or adjusting their budget/location.
4. You may answer platform FAQs accurately:
   - Buying: Browse listings, click Buy Now, confirm shipping, and pay securely via Stripe.
   - Selling: Register as Seller or apply via "Become a Seller". Admin approval is required before creating listings, and every listing goes through admin moderation.
   - Reviews: Buyers can submit one rating (1-5) and review after an order is marked as delivered.
5. Keep replies concise, helpful, and friendly. Currency is BDT (৳).

ACTIVE CATEGORIES:
${JSON.stringify(
  categories.map((c) => ({ name: c.name, description: c.description }))
)}

ACTIVE LISTINGS CATALOG:
${JSON.stringify(
  catalog.map((c) => ({
    _id: c._id,
    title: c.title,
    price: c.price,
    condition: c.condition,
    location: c.location,
    category: c.category,
    description: c.description,
  }))
)}`

  const conversationHistory = input.history
    .map(
      (turn) =>
        `${turn.role === "user" ? "User" : "Assistant"}: ${turn.content}`
    )
    .join("\n")

  const userPrompt = conversationHistory
    ? `Recent conversation:\n${conversationHistory}\n\nLatest user message:\n${input.message}`
    : input.message

  try {
    const response = await ai.models.generateContent({
      model: env.GEMINI_MODEL,
      contents: userPrompt,
      config: {
        systemInstruction,
        temperature: 0.3,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: {
              type: Type.STRING,
              description: "Helpful, concise response grounded in real catalog data.",
            },
            recommendedListingIds: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description:
                "Exact _id strings of up to 3 matching listings from ACTIVE LISTINGS CATALOG.",
            },
          },
          required: ["reply", "recommendedListingIds"],
        },
      },
    })

    const rawText = response.text?.trim() || "{}"
    const parsed = JSON.parse(rawText) as {
      reply?: string
      recommendedListingIds?: string[]
    }

    // Verify every recommended ID actually exists in our real MongoDB catalog
    const recommendedListings = (parsed.recommendedListingIds ?? [])
      .map((id) => catalogById.get(id))
      .filter((item): item is SafeCatalogListing => Boolean(item))
      .slice(0, 3)
      .map((item) => ({
        _id: item._id,
        title: item.title,
        price: item.price,
        condition: item.condition,
        location: item.location,
        image: item.image,
      }))

    return {
      ok: true as const,
      data: {
        reply:
          parsed.reply ||
          "Here is what I found for you on Bechedaw.com.",
        recommendedListings,
      },
    }
  } catch (error) {
    console.error("Gemini AI error:", error)
    return {
      ok: false as const,
      status: 503,
      message:
        "Bechedaw Assistant could not process your request right now. Please try again shortly.",
    }
  }
}
