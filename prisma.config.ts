import "dotenv/config";
import { defineConfig, env } from "prisma/config";

// Tells the Prisma tools where the database design (schema), migrations and seed script live.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});
