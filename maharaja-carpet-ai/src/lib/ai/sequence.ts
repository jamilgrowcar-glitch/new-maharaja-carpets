import "server-only";
import { db } from "@/lib/db";
import { nextSequence as next } from "@/lib/orders";

/** Next number of a named series (complaints), using the shop's own gap-free sequence table. */
export const nextSequence = (key: string) => db.$transaction((tx) => next(tx, key));
