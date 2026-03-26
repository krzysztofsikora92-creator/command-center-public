"use server";

import { db } from "@/db";
import { newsItems } from "@/db/schema";
import { desc } from "drizzle-orm";
import type { NewsItem } from "./types";

export async function getNewsItems(): Promise<NewsItem[]> {
  try {
    const rows = await db
      .select()
      .from(newsItems)
      .orderBy(desc(newsItems.scrapedAt));
    return rows as NewsItem[];
  } catch (error) {
    console.error("Failed to fetch news items:", error);
    throw new Error("Could not load news from database");
  }
}
