"use server";

import { db } from "@/db";
import { notes } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import type { Note } from "./types";

export async function getNotes(): Promise<Note[]> {
  try {
    const rows = await db.select().from(notes).orderBy(desc(notes.updatedAt));
    return rows as Note[];
  } catch (error) {
    console.error("Failed to fetch notes:", error);
    throw new Error("Could not load notes from database");
  }
}

export async function createNote(content: string): Promise<{ id: number }> {
  try {
    const now = new Date().toISOString();
    return db
      .insert(notes)
      .values({ content, createdAt: now, updatedAt: now })
      .returning({ id: notes.id })
      .get();
  } catch (error) {
    console.error("Failed to create note:", error);
    throw new Error("Could not create note");
  }
}

export async function updateNote(id: number, content: string): Promise<void> {
  try {
    const now = new Date().toISOString();
    db.update(notes)
      .set({ content, updatedAt: now })
      .where(eq(notes.id, id))
      .run();
  } catch (error) {
    console.error("Failed to update note:", error);
    throw new Error("Could not update note");
  }
}

export async function deleteNote(id: number): Promise<void> {
  try {
    db.delete(notes).where(eq(notes.id, id)).run();
  } catch (error) {
    console.error("Failed to delete note:", error);
    throw new Error("Could not delete note");
  }
}
