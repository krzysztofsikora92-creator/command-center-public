"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { updateClientProfile } from "./actions";
import type { ClientProfileWithStats } from "./actions";

interface KeyContact {
  name: string;
  role: string;
}

function parseContacts(raw: string | null): KeyContact[] {
  if (!raw) return [];
  try {
    return JSON.parse(raw) as KeyContact[];
  } catch {
    return [];
  }
}

function contactsToLines(contacts: KeyContact[]): string {
  return contacts.map((c) => `${c.name}, ${c.role}`).join("\n");
}

function linesToContacts(text: string): KeyContact[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const commaIdx = line.indexOf(",");
      if (commaIdx === -1) return { name: line, role: "" };
      return {
        name: line.slice(0, commaIdx).trim(),
        role: line.slice(commaIdx + 1).trim(),
      };
    });
}

interface ClientProfileCardsProps {
  profiles: ClientProfileWithStats[];
}

export function ClientProfileCards({ profiles }: ClientProfileCardsProps) {
  if (profiles.length === 0) return null;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {profiles.map((profile) => (
        <ClientProfileCard key={profile.id} profile={profile} />
      ))}
    </div>
  );
}

interface ClientProfileCardProps {
  profile: ClientProfileWithStats;
}

function ClientProfileCard({ profile }: ClientProfileCardProps) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const contacts = parseContacts(profile.keyContacts);

  const [editFocus, setEditFocus] = useState(profile.currentFocus ?? "");
  const [editContacts, setEditContacts] = useState(contactsToLines(contacts));
  const [editNotes, setEditNotes] = useState(profile.notes ?? "");

  async function handleSave() {
    setSaving(true);
    try {
      const newContactsJson = JSON.stringify(linesToContacts(editContacts));
      await updateClientProfile(profile.id, {
        currentFocus: editFocus,
        keyContacts: newContactsJson,
        notes: editNotes,
      });
      setEditing(false);
      router.refresh();
    } catch (err) {
      console.error("Failed to save profile:", err);
    } finally {
      setSaving(false);
    }
  }

  function handleCancel() {
    setEditFocus(profile.currentFocus ?? "");
    setEditContacts(contactsToLines(contacts));
    setEditNotes(profile.notes ?? "");
    setEditing(false);
  }

  return (
    <div className="rounded-lg border border-border bg-card p-4 space-y-3">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="font-semibold text-sm leading-none">{profile.id}</h3>
          <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-400">
            {profile.openTaskCount} open{" "}
            {profile.openTaskCount === 1 ? "task" : "tasks"}
          </span>
        </div>
        {!editing && (
          <Button
            size="xs"
            variant="outline"
            className="shrink-0 text-[11px] h-6 px-2"
            onClick={() => setEditing(true)}
          >
            Edit
          </Button>
        )}
      </div>

      {/* Key Contacts */}
      {!editing && contacts.length > 0 && (
        <p className="text-[12px] text-muted-foreground leading-relaxed">
          <span className="font-medium text-foreground/70">Contacts: </span>
          {contacts.map((c) => `${c.name} (${c.role})`).join(", ")}
        </p>
      )}

      {/* Current Focus */}
      {!editing && profile.currentFocus && (
        <div>
          <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide mb-0.5">
            Current Focus
          </p>
          <p className="text-[13px] leading-relaxed">{profile.currentFocus}</p>
        </div>
      )}

      {/* Notes */}
      {!editing && profile.notes && (
        <p className="text-[12px] text-muted-foreground/80 italic leading-relaxed">
          {profile.notes}
        </p>
      )}

      {/* Edit mode */}
      {editing && (
        <div className="space-y-3">
          <div>
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
              Current Focus
            </label>
            <textarea
              className="mt-1 w-full min-h-[64px] rounded-md border border-border bg-secondary px-3 py-2 text-[13px] resize-none placeholder:text-muted-foreground/60"
              value={editFocus}
              onChange={(e) => setEditFocus(e.target.value)}
              placeholder="Current focus areas..."
            />
          </div>
          <div>
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
              Key Contacts (one &quot;Name, Role&quot; per line)
            </label>
            <textarea
              className="mt-1 w-full min-h-[80px] rounded-md border border-border bg-secondary px-3 py-2 text-[13px] font-mono resize-none placeholder:text-muted-foreground/60"
              value={editContacts}
              onChange={(e) => setEditContacts(e.target.value)}
              placeholder={"Sarah, Marketing Manager\nJames, Recruiter"}
            />
          </div>
          <div>
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
              Notes
            </label>
            <textarea
              className="mt-1 w-full min-h-[48px] rounded-md border border-border bg-secondary px-3 py-2 text-[13px] resize-none placeholder:text-muted-foreground/60"
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              placeholder="Any additional notes..."
            />
          </div>
          <div className="flex gap-2">
            <Button
              size="xs"
              onClick={handleSave}
              disabled={saving}
              className="text-[12px] h-6 px-3"
            >
              {saving ? "Saving..." : "Save"}
            </Button>
            <Button
              size="xs"
              variant="outline"
              onClick={handleCancel}
              disabled={saving}
              className="text-[12px] h-6 px-3"
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
