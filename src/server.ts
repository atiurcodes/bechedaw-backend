import app from "./app.js"
import { connectDB } from "./config/db.js"
import { env } from "./config/env.js"

if (process.env.VERCEL !== "1") {
  connectDB()
    .then(() => {
      app.listen(env.PORT, () => {
        console.log(`Bechedaw API running on http://localhost:${env.PORT}`)
      })
    })
    .catch((error) => {
      console.error("Failed to connect to MongoDB:", error)
      process.exit(1)
    })
}

export default app
