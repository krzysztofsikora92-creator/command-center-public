# Reference implementations

This file grows as the project develops. After completing each panel, add patterns worth preserving here.

## Tasks Panel (reference implementation)

### File structure

```
src/components/panels/tasks/
├── index.tsx              # Main panel component ("use client")
├── actions.ts             # Server actions ("use server") for DB operations
├── types.ts               # TypeScript interfaces for this panel's data
├── utils.ts               # Pure helper functions (filtering, sorting, formatting)
├── utils.test.ts          # Unit tests for utils
└── tasks-panel.test.tsx   # Component tests
```

### Panel component pattern (`index.tsx`)

```tsx
"use client";

import { useState } from "react";
import { PanelShell } from "@/components/panels/PanelShell";
import type { Task, TaskFilters } from "./types";

interface TasksPanelProps {
  tasks: Task[];           // Data passed as props from server component
  loading?: boolean;
  error?: string | null;
  initialView?: string;    // From URL ?view= param
  initialClient?: string;  // From URL ?client= param
}

export function TasksPanel({ tasks, loading, error, initialView, initialClient }: TasksPanelProps) {
  const [filters, setFilters] = useState<TaskFilters>({ ... });

  // Client-side filtering and sorting
  const filtered = filterTasks(tasks, filters, initialView);
  const displayed = initialView === "priority" ? sortByPriority(filtered) : filtered;

  return (
    <PanelShell title="Tasks" loading={loading} error={error}>
      {tasks.length === 0 && !loading && !error ? (
        <p className="text-sm text-muted-foreground">No tasks found.</p>
      ) : (
        <>
          <FilterBar ... />
          <DataTable ... />
          {dialogOpen && <CreateDialog ... />}
        </>
      )}
    </PanelShell>
  );
}
```

Key patterns:
- Data fetched server-side, passed as props — no client-side data fetching for initial load
- Client-side filtering/sorting via pure utility functions
- PanelShell wraps everything and handles loading/error states
- View-specific behavior driven by `initialView` / `initialClient` props
- Named export: `export function TasksPanel`

### Server action pattern (`actions.ts`)

```tsx
"use server";

import { db } from "@/db";
import { tasks } from "@/db/schema";
import { desc } from "drizzle-orm";

export async function getTasks(): Promise<Task[]> {
  try {
    const rows = await db.select().from(tasks).orderBy(desc(tasks.createdAt));
    return rows as Task[];
  } catch (error) {
    console.error("Failed to fetch tasks:", error);
    throw new Error("Could not load tasks from database");
  }
}
```

Key patterns:
- `"use server"` directive at top
- Import `db` from `@/db` and schema from `@/db/schema`
- Wrap in try/catch, log detailed error server-side, throw user-facing message
- Return typed data

### Dashboard page integration (`src/app/dashboard/page.tsx`)

```tsx
import { TasksPanel } from "@/components/panels/tasks";
import { getTasks } from "@/components/panels/tasks/actions";

export default async function DashboardPage({ searchParams }) {
  const { view, client } = await searchParams;

  let tasks;
  let tasksError: string | null = null;
  try {
    tasks = await getTasks();
  } catch {
    tasks = [];
    tasksError = "Could not load tasks from database";
  }

  return (
    <TasksPanel tasks={tasks} error={tasksError} initialView={view} initialClient={client} />
  );
}
```

Key patterns:
- Server component fetches data, handles errors, passes to client panel
- `searchParams` is a Promise (Next.js 16) — must `await` it
- View and client come from URL query parameters

### Test patterns

**Utils tests (`utils.test.ts`):**
- Test pure functions in isolation
- Use a `makeTask()` factory with sensible defaults + overrides
- Test each filter dimension independently, then combinations
- Test edge cases (null values, empty arrays)

**Component tests (`tasks-panel.test.tsx`):**
- Mock server actions: `vi.mock("./actions", () => ({ createTask: vi.fn() }))`
- Pass data as props (don't mock the database)
- Test 4 required states: loading, error, empty, populated
- Use native `<select>` elements for filters — testable with `userEvent.selectOptions()`
- Use `aria-label` on filter selects for `getByLabelText()`
- Test view-specific behavior by passing `initialView` / `initialClient` props
- For create dialog: click button → check dialog renders → verify form fields exist

### Filter and view integration

Filters use native `<select>` elements (not shadcn Select) for two reasons:
1. Testable with jsdom (Base UI Select uses portals)
2. Accessible by default

Views handled by props:
- `initialView="client"` + `initialClient="Acme Corp"` → pre-sets client filter
- `initialView="priority"` → sorts by priority after filtering
- `initialView="today"` → `filterTasks()` keeps only tasks with `dueDate === today`

---

## News Feed Panel

### File structure

```
src/components/panels/news-feed/
├── index.tsx              # NewsFeedPanel ("use client")
├── actions.ts             # getNewsItems() server action
├── types.ts               # NewsItem, NewsFilters interfaces
├── utils.ts               # filterNewsItems(), formatScrapedDate()
├── utils.test.ts          # 9 utils tests
└── news-panel.test.tsx    # 9 component tests
```

### Differences from Tasks panel

- **Card layout** instead of table — news items render as stacked Card components
- **Date range filters** — uses two `<input type="date">` elements (dateFrom, dateTo) instead of a single select
- **No create dialog** — news items are ingested by external scraper, not created from UI
- **Link titles** — title renders as `<a>` when `url` is present, plain text otherwise
- **View integration** — `initialView="today"` filters by `scrapedAt` date instead of `dueDate`

### Test pattern: duplicate text in select options

When a filter `<select>` option text matches content elsewhere on the page (e.g., source name appears in both the dropdown and a card), use `getAllByText` instead of `getByText`:

```tsx
const sourceTexts = screen.getAllByText("TechCrunch");
expect(sourceTexts.length).toBeGreaterThanOrEqual(1);
```

---

## Workload Overview Panel

### File structure

```
src/components/panels/workload/
├── index.tsx                   # WorkloadPanel ("use client") with Recharts
├── types.ts                    # ChartDatum interface
├── utils.ts                    # aggregateByClient(), aggregateByPriority(), aggregateByStatus()
├── utils.test.ts               # 8 utils tests
└── workload-panel.test.tsx     # 5 component tests
```

### Differences from other panels

- **No server action** — reuses `tasks` data already fetched by the dashboard page
- **Recharts integration** — uses `BarChart`, `PieChart`, `ResponsiveContainer`, `Cell`, `Legend`
- **No filters** — chart data is derived from aggregation functions in utils.ts
- **Client view** — when `initialClient` is set, hides the "Tasks by Client" chart (redundant) and shows only that client's priority/status breakdown
- **Three chart types**: vertical bar (client), donut (priority), horizontal bar (status)

### Test pattern: ResizeObserver mock for Recharts

Recharts uses `ResizeObserver` which doesn't exist in jsdom. Use a class mock:

```tsx
class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal("ResizeObserver", MockResizeObserver);
```

**Do not** use `vi.fn().mockImplementation(() => ({...}))` — it won't work as a constructor.

### Aggregation pattern (utils.ts)

Aggregation functions take `Task[]` and return `ChartDatum[]` (`{ name, value }`):
- Use `Map<string, number>` for counting
- Return results in a defined order (e.g., high → medium → low)
- Omit entries with zero count
- Map null values to a label ("Unassigned", "Unset")

---

## Meetings Panel

### File structure

```
src/components/panels/meetings/
├── index.tsx                    # MeetingsPanel ("use client")
├── actions.ts                   # getMeetings() server action
├── types.ts                     # Meeting interface
├── utils.ts                     # filterMeetings(), sortByDate(), parseAttendees(), formatMeetingDate()
├── utils.test.ts                # 11 utils tests
└── meetings-panel.test.tsx      # 9 component tests
```

### Differences from other panels

- **Card list layout** — meetings render as stacked Card components sorted by date (ascending)
- **No client-side filter controls** — filtering is driven entirely by `initialClient` and `initialView` props
- **Expandable summary** — long summaries are truncated with `line-clamp-2` and toggled via a "Show more"/"Show less" button
- **JSON attendees** — `attendees` column stores a JSON-stringified array; `parseAttendees()` safely parses it with fallback to `[]`
- **Attendees as badges** — each attendee name renders as a `<Badge variant="secondary">`

### Test pattern: expand/collapse

Test the CSS class toggle rather than measuring rendered height:

```tsx
it("shows truncated summary by default", () => {
  render(<MeetingsPanel meetings={[meeting]} />);
  const summary = screen.getByText(/summary text/);
  expect(summary.className).toContain("line-clamp");
});

it("expands summary on click", async () => {
  const user = userEvent.setup();
  render(<MeetingsPanel meetings={[meeting]} />);
  await user.click(screen.getByRole("button", { name: /show more/i }));
  const summary = screen.getByText(/summary text/);
  expect(summary.className).not.toContain("line-clamp");
});
```

### Test pattern: sort order verification

Use `getAllByRole("heading", { level: 3 })` to get ordered meeting titles and assert the expected sort:

```tsx
const titles = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
expect(titles).toEqual(["Yesterday Meeting", "Today Meeting", "Tomorrow Meeting"]);
```

---

## Quick Notes Panel

### File structure

```
src/components/panels/notes/
├── index.tsx                # NotesPanel ("use client")
├── actions.ts               # getNotes(), createNote(), updateNote(), deleteNote()
├── types.ts                 # Note interface
├── utils.ts                 # sortByNewest(), formatNoteTimestamp()
├── utils.test.ts            # 5 utils tests
└── notes-panel.test.tsx     # 11 component tests
```

### Differences from other panels

- **Optimistic local state** — notes are stored in `useState(notes)` and updated locally after each server action, avoiding a full page refresh
- **CRUD operations** — only panel with create, update (edit), and delete; all three are server actions
- **Inline edit mode** — clicking "Edit" replaces the note card content with a textarea + Save/Cancel buttons
- **No view/filter integration** — notes are not filtered by `initialView` or `initialClient`

### Test pattern: mocking multiple server actions

Mock the entire actions module and track calls with `vi.fn()`:

```tsx
const mockCreateNote = vi.fn().mockResolvedValue({ id: 99 });
const mockUpdateNote = vi.fn().mockResolvedValue(undefined);
const mockDeleteNote = vi.fn().mockResolvedValue(undefined);

vi.mock("./actions", () => ({
  createNote: (...args: unknown[]) => mockCreateNote(...args),
  updateNote: (...args: unknown[]) => mockUpdateNote(...args),
  deleteNote: (...args: unknown[]) => mockDeleteNote(...args),
}));
```

Use wrapper functions (`(...args) => mock(...args)`) so the mock reference can be swapped in `beforeEach` via `mockClear()`.

### Test pattern: inline edit flow

Test the full edit cycle — enter edit mode, modify content, save:

```tsx
await user.click(screen.getByRole("button", { name: /edit/i }));
const editArea = screen.getByDisplayValue("Original content");
await user.clear(editArea);
await user.type(editArea, "Updated content");
await user.click(screen.getByRole("button", { name: /save/i }));
expect(mockUpdateNote).toHaveBeenCalledWith(1, "Updated content");
```
