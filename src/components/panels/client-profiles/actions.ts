"use server";

import { db } from "@/db";
import { clientProfiles, tasks } from "@/db/schema";
import { eq, sql } from "drizzle-orm";

export interface ClientProfileWithStats {
  id: string;
  keyContacts: string | null;
  currentFocus: string | null;
  notes: string | null;
  updatedAt: string | null;
  openTaskCount: number;
}

export async function getClientProfiles(): Promise<ClientProfileWithStats[]> {
  try {
    const profiles = await db.select().from(clientProfiles);

    const results: ClientProfileWithStats[] = await Promise.all(
      profiles.map(async (profile) => {
        const countResult = await db
          .select({ count: sql<number>`count(*)` })
          .from(tasks)
          .where(
            sql`${tasks.client} = ${profile.id} AND ${tasks.status} != 'done'`
          )
          .get();

        return {
          ...profile,
          openTaskCount: countResult?.count ?? 0,
        };
      })
    );

    return results;
  } catch (error) {
    console.error("Failed to fetch client profiles:", error);
    throw new Error("Could not load client profiles from database");
  }
}

export async function updateClientProfile(
  id: string,
  data: {
    currentFocus?: string;
    keyContacts?: string;
    notes?: string;
  }
): Promise<void> {
  try {
    const now = new Date().toISOString();
    await db
      .update(clientProfiles)
      .set({
        ...(data.currentFocus !== undefined && {
          currentFocus: data.currentFocus,
        }),
        ...(data.keyContacts !== undefined && {
          keyContacts: data.keyContacts,
        }),
        ...(data.notes !== undefined && { notes: data.notes || null }),
        updatedAt: now,
      })
      .where(eq(clientProfiles.id, id));
  } catch (error) {
    console.error("Failed to update client profile:", error);
    throw new Error("Could not update client profile");
  }
}
