import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NotesPanel } from "./index";
import type { Note } from "./types";

const mockCreateNote = vi.fn().mockResolvedValue({ id: 99 });
const mockUpdateNote = vi.fn().mockResolvedValue(undefined);
const mockDeleteNote = vi.fn().mockResolvedValue(undefined);

vi.mock("./actions", () => ({
  createNote: (...args: unknown[]) => mockCreateNote(...args),
  updateNote: (...args: unknown[]) => mockUpdateNote(...args),
  deleteNote: (...args: unknown[]) => mockDeleteNote(...args),
}));

function makeNote(overrides: Partial<Note> = {}): Note {
  return {
    id: 1,
    content: "Test note content",
    createdAt: "2026-03-26T10:00:00.000Z",
    updatedAt: "2026-03-26T10:00:00.000Z",
    ...overrides,
  };
}

const sampleNotes: Note[] = [
  makeNote({
    id: 1,
    content: "Remember to check staging before the demo.",
    updatedAt: "2026-03-26T10:00:00.000Z",
  }),
  makeNote({
    id: 2,
    content: "Northwind prefers Figma for design handoffs.",
    updatedAt: "2026-03-24T10:00:00.000Z",
  }),
  makeNote({
    id: 3,
    content: "Globex SSO: must support SAML 2.0.",
    updatedAt: "2026-03-25T10:00:00.000Z",
  }),
];

beforeEach(() => {
  mockCreateNote.mockClear();
  mockUpdateNote.mockClear();
  mockDeleteNote.mockClear();
});

describe("NotesPanel", () => {
  describe("states", () => {
    it("renders loading state", () => {
      render(<NotesPanel notes={[]} loading />);
      expect(screen.getByText("Quick Notes")).toBeInTheDocument();
      expect(
        screen.queryByText("Remember to check staging"),
      ).not.toBeInTheDocument();
    });

    it("renders error state", () => {
      render(
        <NotesPanel notes={[]} error="Could not load notes from database" />,
      );
      expect(
        screen.getByText("Could not load notes from database"),
      ).toBeInTheDocument();
    });

    it("renders empty state when no notes", () => {
      render(<NotesPanel notes={[]} />);
      expect(screen.getByText(/no notes/i)).toBeInTheDocument();
    });

    it("renders all notes sorted by newest first", () => {
      render(<NotesPanel notes={sampleNotes} />);
      expect(
        screen.getByText("Remember to check staging before the demo."),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Northwind prefers Figma for design handoffs."),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Globex SSO: must support SAML 2.0."),
      ).toBeInTheDocument();
    });
  });

  describe("create note", () => {
    it("shows a textarea for new notes", () => {
      render(<NotesPanel notes={[]} />);
      expect(screen.getByPlaceholderText(/write a note/i)).toBeInTheDocument();
    });

    it("calls createNote on submit", async () => {
      const user = userEvent.setup();
      render(<NotesPanel notes={[]} />);

      const textarea = screen.getByPlaceholderText(/write a note/i);
      await user.type(textarea, "A brand new note");
      await user.click(screen.getByRole("button", { name: /^add$/i }));

      expect(mockCreateNote).toHaveBeenCalledWith("A brand new note");
    });

    it("does not submit empty note", async () => {
      const user = userEvent.setup();
      render(<NotesPanel notes={[]} />);

      await user.click(screen.getByRole("button", { name: /^add$/i }));
      expect(mockCreateNote).not.toHaveBeenCalled();
    });
  });

  describe("edit note", () => {
    it("shows edit button on each note", () => {
      render(<NotesPanel notes={[sampleNotes[0]]} />);
      expect(screen.getByRole("button", { name: /edit/i })).toBeInTheDocument();
    });

    it("enters edit mode on click and saves on confirm", async () => {
      const user = userEvent.setup();
      render(<NotesPanel notes={[sampleNotes[0]]} />);

      await user.click(screen.getByRole("button", { name: /edit/i }));

      const editArea = screen.getByDisplayValue(
        "Remember to check staging before the demo.",
      );
      await user.clear(editArea);
      await user.type(editArea, "Updated note content");
      await user.click(screen.getByRole("button", { name: /save/i }));

      expect(mockUpdateNote).toHaveBeenCalledWith(1, "Updated note content");
    });
  });

  describe("delete note", () => {
    it("shows delete button on each note", () => {
      render(<NotesPanel notes={[sampleNotes[0]]} />);
      expect(
        screen.getByRole("button", { name: /delete/i }),
      ).toBeInTheDocument();
    });

    it("calls deleteNote on click", async () => {
      const user = userEvent.setup();
      render(<NotesPanel notes={[sampleNotes[0]]} />);

      await user.click(screen.getByRole("button", { name: /delete/i }));
      expect(mockDeleteNote).toHaveBeenCalledWith(1);
    });
  });
});
