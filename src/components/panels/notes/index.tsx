"use client";

import { useState } from "react";
import { PanelShell } from "@/components/panels/PanelShell";
import { Button } from "@/components/ui/button";
import { Pencil, Trash2, Send } from "lucide-react";
import { cn } from "@/lib/utils";
import { sortByNewest, formatNoteTimestamp } from "./utils";
import { createNote, updateNote, deleteNote } from "./actions";
import type { Note } from "./types";

interface NotesPanelProps {
  notes: Note[];
  loading?: boolean;
  error?: string | null;
  fullPage?: boolean;
}

export function NotesPanel({ notes, loading, error, fullPage }: NotesPanelProps) {
  const [localNotes, setLocalNotes] = useState(notes);
  const [newContent, setNewContent] = useState("");
  const sorted = sortByNewest(localNotes);

  async function handleCreate() {
    const trimmed = newContent.trim();
    if (!trimmed) return;
    const result = await createNote(trimmed);
    const now = new Date().toISOString();
    setLocalNotes((prev) => [
      ...prev,
      { id: result.id, content: trimmed, createdAt: now, updatedAt: now },
    ]);
    setNewContent("");
  }

  async function handleUpdate(id: number, content: string) {
    await updateNote(id, content);
    const now = new Date().toISOString();
    setLocalNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, content, updatedAt: now } : n)),
    );
  }

  async function handleDelete(id: number) {
    await deleteNote(id);
    setLocalNotes((prev) => prev.filter((n) => n.id !== id));
  }

  return (
    <PanelShell title="Quick Notes" accent="coral" loading={loading} error={error} fullPage={fullPage}>
      <div className="space-y-3">
        <div className="flex gap-2">
          <textarea
            placeholder="Write a note..."
            className="flex-1 min-h-[48px] rounded-md border border-border bg-secondary px-3 py-2 text-[13px] resize-none placeholder:text-muted-foreground/60"
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
          />
          <Button
            size="sm"
            className="self-end gap-1"
            onClick={handleCreate}
          >
            <Send className="w-3 h-3" />
            Add
          </Button>
        </div>

        {localNotes.length === 0 && !loading && !error && (
          <p className="text-xs text-muted-foreground">No notes yet.</p>
        )}

        <div className={cn(
          "grid grid-cols-1 md:grid-cols-2 gap-2",
          fullPage ? "xl:grid-cols-4" : "xl:grid-cols-3"
        )}>
          {sorted.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              onUpdate={handleUpdate}
              onDelete={handleDelete}
            />
          ))}
        </div>
      </div>
    </PanelShell>
  );
}

interface NoteCardProps {
  note: Note;
  onUpdate: (id: number, content: string) => void;
  onDelete: (id: number) => void;
}

function NoteCard({ note, onUpdate, onDelete }: NoteCardProps) {
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(note.content);

  function handleSave() {
    onUpdate(note.id, editContent);
    setEditing(false);
  }

  function handleCancel() {
    setEditContent(note.content);
    setEditing(false);
  }

  return (
    <div className="rounded-lg border border-border/50 p-3 hover:border-border transition-colors group">
      {editing ? (
        <div className="space-y-2">
          <textarea
            className="w-full min-h-[48px] rounded-md border border-border bg-secondary px-2 py-1.5 text-xs resize-none"
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
          />
          <div className="flex gap-1.5">
            <Button size="xs" onClick={handleSave}>
              Save
            </Button>
            <Button size="xs" variant="outline" onClick={handleCancel}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <>
          <p className="text-[13px] whitespace-pre-wrap leading-relaxed">
            {note.content}
          </p>
          <div className="flex items-center justify-between mt-2">
            <span className="text-[10px] text-muted-foreground font-mono">
              {formatNoteTimestamp(note.updatedAt ?? note.createdAt)}
            </span>
            <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
              <Button
                size="icon-xs"
                variant="ghost"
                className="h-5 w-5"
                aria-label="Edit"
                onClick={() => setEditing(true)}
              >
                <Pencil className="w-3 h-3" />
              </Button>
              <Button
                size="icon-xs"
                variant="ghost"
                className="h-5 w-5 text-destructive hover:text-destructive"
                aria-label="Delete"
                onClick={() => onDelete(note.id)}
              >
                <Trash2 className="w-3 h-3" />
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
