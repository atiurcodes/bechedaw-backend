import mongoose from "mongoose"
import { env } from "./env.js"

const DB_NAME = "bechedawDB"

interface MongooseCache {
  conn: typeof mongoose | null
  promise: Promise<typeof mongoose> | null
}

const globalForMongoose = globalThis as unknown as {
  mongooseCache?: MongooseCache
}

const cached: MongooseCache = globalForMongoose.mongooseCache ?? {
  conn: null,
  promise: null,
}

globalForMongoose.mongooseCache = cached

export async function connectDB(): Promise<typeof mongoose> {
  if (cached.conn) {
    return cached.conn
  }

  if (!cached.promise) {
    cached.promise = mongoose.connect(env.MONGODB_URI, {
      dbName: DB_NAME,
      bufferCommands: false,
    })
  }

  try {
    cached.conn = await cached.promise
  } catch (error) {
    cached.promise = null
    throw error
  }

  return cached.conn
}

export function getMongoClient() {
  if (mongoose.connection.readyState !== 1) {
    throw new Error("MongoDB connection is not ready. Call connectDB() first.")
  }
  return mongoose.connection.getClient()
}

export function getMongoDb() {
  return getMongoClient().db(DB_NAME)
}
