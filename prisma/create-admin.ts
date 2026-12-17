/**
 * Makes the first Super Admin, without touching anything else in the database.
 * ADMIN_EMAIL and ADMIN_PASSWORD come from the command that calls this (see hostinger/install.sh).
 * With RESET_ADMIN=1 it gives an existing staff member a new password and signs them out everywhere.
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client";

const db = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL ?? "" }) });
const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD ?? "";

async function main() {
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("ADMIN_EMAIL is not an email address.");
  if (password.length < 12) throw new Error("The password needs 12 characters or more.");
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await db.user.findUnique({ where: { email } });
  if (process.env.RESET_ADMIN === "1") {
    if (user?.kind !== "staff") throw new Error("There is no staff account with this email address.");
    await db.user.update({ where: { id: user.id }, data: { passwordHash, mustChangePassword: false, sessions: { deleteMany: {} } } });
    console.log("The password was changed.");
    return;
  }
  if (user) throw new Error("This email address already has an account. Use hostinger/admin-password.sh to change its password.");
  const role = await db.role.findUniqueOrThrow({ where: { name: "Super Admin" } });
  await db.user.create({ data: { name: "Administrator", email, kind: "staff", passwordHash, roles: { create: { roleId: role.id } } } });
  console.log("The admin account was made.");
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());