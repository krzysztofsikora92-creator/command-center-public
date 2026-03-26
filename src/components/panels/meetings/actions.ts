"use server";

import { db } from "@/db";
import { meetings } from "@/db/schema";
import { asc } from "drizzle-orm";
import type { Meeting } from "./types";

export async function getMeetings(): Promise<Meeting[]> {
  try {
    const rows = await db.select().from(meetings).orderBy(asc(meetings.date));
    return rows as Meeting[];
  } catch (error) {
    console.error("Failed to fetch meetings:", error);
    throw new Error("Could not load meetings from database");
  }
}
