import { getAuth } from "./config/auth.js"
import { connectDB, getMongoDb } from "./config/db.js"
import { Category } from "./modules/categories/category.model.js"
import { Listing } from "./modules/listings/listing.model.js"

const SEED_USERS = [
  {
    name: "Bechedaw Admin",
    email: "admin@bechedaw.com",
    password: "Password123",
    role: "admin" as const,
    sellerStatus: "approved" as const,
  },
  {
    name: "TechVault BD",
    email: "seller@bechedaw.com",
    password: "Password123",
    role: "seller" as const,
    sellerStatus: "approved" as const,
    businessName: "TechVault BD",
    businessDescription:
      "Verified pre-owned electronics, laptops, and accessories in Dhaka.",
  },
  {
    name: "Nusrat Jahan",
    email: "buyer@bechedaw.com",
    password: "Password123",
    role: "user" as const,
    sellerStatus: "pending" as const,
  },
]

const SEED_CATEGORIES = [
  {
    name: "Electronics",
    description:
      "Smartphones, laptops, cameras, audio gear, and verified tech accessories.",
    image: "/images/listings/camera.svg",
    isActive: true,
  },
  {
    name: "Furniture",
    description:
      "Sofas, study desks, ergonomic chairs, bookshelves, and home decor.",
    image: "/images/listings/chair.svg",
    isActive: true,
  },
  {
    name: "Vehicles",
    description:
      "Pre-owned cars, motorbikes, bicycles, and trusted commuter accessories.",
    image: "/images/listings/bike.svg",
    isActive: true,
  },
  {
    name: "Books",
    description:
      "University textbooks, programming guides, novels, and exam prep books.",
    image: "/images/listings/books.svg",
    isActive: true,
  },
  {
    name: "Fashion",
    description:
      "Watches, bags, sneakers, and gently worn apparel in great condition.",
    image: "/images/listings/watch.svg",
    isActive: true,
  },
  {
    name: "Home Appliances",
    description:
      "Refrigerators, microwaves, air coolers, and everyday household appliances.",
    image: "/images/listings/appliance.svg",
    isActive: true,
  },
]

async function ensureSeedUsers() {
  const db = getMongoDb()
  const auth = getAuth()
  const userIds: Record<string, string> = {}

  for (const account of SEED_USERS) {
    let existing = await db
      .collection("user")
      .findOne({ email: account.email })

    if (!existing) {
      await auth.api.signUpEmail({
        body: {
          name: account.name,
          email: account.email,
          password: account.password,
          role: account.role === "seller" ? "seller" : "user",
        },
      })
      existing = await db.collection("user").findOne({ email: account.email })
    }

    if (existing) {
      const id = String(existing.id || existing._id)
      userIds[account.email] = id

      await db.collection("user").updateOne(
        { email: account.email },
        {
          $set: {
            role: account.role,
            sellerStatus: account.sellerStatus,
            isBanned: false,
            ...(account.businessName
              ? {
                  businessName: account.businessName,
                  businessDescription: account.businessDescription,
                }
              : {}),
          },
        }
      )
    }
  }

  return userIds
}

async function ensureSeedCategories() {
  const categoryIds: Record<string, string> = {}

  for (const cat of SEED_CATEGORIES) {
    const doc = await Category.findOneAndUpdate(
      { name: cat.name },
      { $setOnInsert: cat },
      { upsert: true, new: true }
    )
    categoryIds[cat.name] = String(doc._id)
  }

  return categoryIds
}

async function ensureSeedListings(
  sellerId: string,
  categoryIds: Record<string, string>
) {
  const existingCount = await Listing.countDocuments({
    status: { $in: ["active", "approved"] },
  })

  if (existingCount >= 12) {
    console.log(
      `Skipping listings seed (${existingCount} active listings already exist).`
    )
    return existingCount
  }

  const sampleListings = [
    {
      title: "iPhone 12 (128GB, Factory Unlocked) — Battery 88%",
      description:
        "Clean used iPhone 12 in Dhaka with original box, 88% battery health, True Tone and Face ID working 100%. No scratches or repairs.",
      images: ["/images/listings/camera.svg"],
      price: 28500,
      categoryId: categoryIds["Electronics"],
      condition: "used" as const,
      location: "Dhanmondi, Dhaka",
      sellerId,
      status: "active" as const,
      isFeatured: true,
      views: 142,
    },
    {
      title: "Sony Alpha a6400 Mirrorless Camera (16-50mm Kit)",
      description:
        "Low shutter count Sony a6400 mirrorless camera with 16-50mm kit lens, 2 batteries, and carry bag. Ideal for photography and 4K video.",
      images: ["/images/listings/camera.svg"],
      price: 68500,
      categoryId: categoryIds["Electronics"],
      condition: "like-new" as const,
      location: "Banani, Dhaka",
      sellerId,
      status: "active" as const,
      isFeatured: true,
      views: 98,
    },
    {
      title: "MacBook Air M1 (8GB RAM / 256GB SSD) Space Gray",
      description:
        "Well-maintained MacBook Air M1 with 92% battery health, original MagSafe/USB-C charger, and zero dents.",
      images: ["/images/listings/camera.svg"],
      price: 62000,
      categoryId: categoryIds["Electronics"],
      condition: "like-new" as const,
      location: "Gulshan, Dhaka",
      sellerId,
      status: "active" as const,
      isFeatured: true,
      views: 165,
    },
    {
      title: "Ergonomic Mesh High-Back Study & Office Chair",
      description:
        "Comfortable lumbar-support mesh chair with adjustable height and tilt lock. Used for 6 months in a home office.",
      images: ["/images/listings/chair.svg"],
      price: 12500,
      categoryId: categoryIds["Furniture"],
      condition: "used" as const,
      location: "Uttara, Dhaka",
      sellerId,
      status: "active" as const,
      isFeatured: true,
      views: 76,
    },
    {
      title: "Solid Teak Wood 4-Drawer Study Desk",
      description:
        "Sturdy handcrafted Chittagong teak wood study desk with smooth drawer channels and spacious tabletop.",
      images: ["/images/listings/chair.svg"],
      price: 16500,
      categoryId: categoryIds["Furniture"],
      condition: "like-new" as const,
      location: "Mirpur 10, Dhaka",
      sellerId,
      status: "active" as const,
      isFeatured: false,
      views: 54,
    },
    {
      title: "Phoenix Alloy 21-Speed Hybrid Commuter Bicycle",
      description:
        "Lightweight aluminum frame hybrid bicycle with Shimano 21-speed gears and disc brakes. Barely ridden.",
      images: ["/images/listings/bike.svg"],
      price: 19800,
      categoryId: categoryIds["Vehicles"],
      condition: "like-new" as const,
      location: "Agrabad, Chattogram",
      sellerId,
      status: "active" as const,
      isFeatured: false,
      views: 88,
    },
    {
      title: "Yamaha FZ-S V3 Matte Black (2022 Model)",
      description:
        "Single-owner Yamaha FZ-S V3 with up-to-date digital registration papers, 14,000 km ridden, serviced regularly.",
      images: ["/images/listings/bike.svg"],
      price: 185000,
      categoryId: categoryIds["Vehicles"],
      condition: "used" as const,
      location: "Mohakhali, Dhaka",
      sellerId,
      status: "active" as const,
      isFeatured: false,
      views: 210,
    },
    {
      title: "Clean Code & System Design Interview Book Bundle (3 Books)",
      description:
        "Bundle of Clean Code, Designing Data-Intensive Applications, and Cracking the Coding Interview in crisp condition.",
      images: ["/images/listings/books.svg"],
      price: 2400,
      categoryId: categoryIds["Books"],
      condition: "new" as const,
      location: "Nilkhet, Dhaka",
      sellerId,
      status: "active" as const,
      isFeatured: false,
      views: 64,
    },
    {
      title: "IELTS Cambridge 14-18 Complete Practice Set",
      description:
        "Unmarked Cambridge IELTS Academic practice books with audio access code.",
      images: ["/images/listings/books.svg"],
      price: 1150,
      categoryId: categoryIds["Books"],
      condition: "new" as const,
      location: "Zindabazar, Sylhet",
      sellerId,
      status: "active" as const,
      isFeatured: false,
      views: 41,
    },
    {
      title: "Seiko 5 Sports Automatic Wristwatch — Stainless Steel",
      description:
        "Authentic Seiko 5 automatic mechanical watch with exhibition caseback and extra bracelet links.",
      images: ["/images/listings/watch.svg"],
      price: 16200,
      categoryId: categoryIds["Fashion"],
      condition: "used" as const,
      location: "Bashundhara, Dhaka",
      sellerId,
      status: "active" as const,
      isFeatured: false,
      views: 73,
    },
    {
      title: "Samsung 253L Digital Inverter Frost-Free Refrigerator",
      description:
        "Energy-efficient Samsung refrigerator in excellent working condition. Selling due to relocation.",
      images: ["/images/listings/appliance.svg"],
      price: 34500,
      categoryId: categoryIds["Home Appliances"],
      condition: "used" as const,
      location: "Banasree, Dhaka",
      sellerId,
      status: "active" as const,
      isFeatured: false,
      views: 59,
    },
    {
      title: "LG 28L Convection Microwave Oven (Refurbished)",
      description:
        "Factory-refurbished LG convection microwave oven with grill mode and stainless steel cavity.",
      images: ["/images/listings/appliance.svg"],
      price: 14800,
      categoryId: categoryIds["Home Appliances"],
      condition: "refurbished" as const,
      location: "Khulna Sadar, Khulna",
      sellerId,
      status: "active" as const,
      isFeatured: false,
      views: 37,
    },
  ]

  for (const item of sampleListings) {
    const exists = await Listing.exists({ title: item.title })
    if (!exists) {
      await Listing.create(item)
    }
  }

  return Listing.countDocuments({ status: { $in: ["active", "approved"] } })
}

async function runSeed() {
  await connectDB()
  const userIds = await ensureSeedUsers()
  const categoryIds = await ensureSeedCategories()
  const sellerId = userIds["seller@bechedaw.com"]
  const totalActiveListings = await ensureSeedListings(sellerId, categoryIds)

  console.log("Seed complete:")
  console.log("- Users:", Object.keys(userIds))
  console.log("- Categories:", Object.keys(categoryIds).length)
  console.log("- Active Listings:", totalActiveListings)
  process.exit(0)
}

runSeed().catch((error) => {
  console.error("Seed failed:", error)
  process.exit(1)
})
