# Command Center Dashboard

## Project overview

This is a personal command center dashboard. A local web application that aggregates tasks, meetings, news, and workload data into a single browser-based interface with multiple views and filtering.

The sole user is the project owner. This is not a multi-user application.

## Tech stack

- Next.js 15+ (App Router) with TypeScript (strict: true)
- Tailwind CSS v4
- shadcn/ui component library
- SQLite database via Drizzle ORM
- Vitest for unit tests, Playwright for E2E tests

## Critical commands

- Dev server: `npm run dev`
- Build: `npm run build`
- Lint: `npm run lint`
- Format: `npx prettier --write .`
- Test (unit): `npm run test`
- Test (E2E): `npx playwright test`
- DB migrate: `npm run db:migrate`
- DB seed: `npm run db:seed`

## Mandatory initialization

Before doing anything on a new session:

1. Load all files in the `.llm/` folder
2. Confirm: "I have loaded the project guidelines and am ready."
3. Do not proceed without completing steps 1 and 2

## Key reference files

- `.llm/guidelines.md`: Coding patterns, component conventions, styling rules
- `.llm/commands.md`: All available dev commands and when to use them
- `.llm/architecture.md`: Dashboard panel structure, data flow, database schema
- `.llm/examples.md`: Reference implementations of completed panels

## Development workflow

Use Plan Mode for every task. Outline the approach, wait for approval, then execute.

### Required TDD cycle

Wait for user confirmation after completing each step.

1. RED: Write failing tests first
   - Cover all requirements, edge cases, error conditions
   - Run tests to verify they fail with meaningful messages
   - STOP. Do not proceed until confirmed.

2. GREEN: Write minimal implementation
   - Only the code needed to make tests pass
   - No extra features or premature optimization
   - Run tests to verify they pass
   - STOP. Do not proceed until confirmed.

3. REFACTOR: Clean up while keeping tests green
   - Improve structure, readability, naming
   - Run tests after each change
   - Run formatter and linter before finishing

### After completing a panel

- Run full test suite
- Run linter and formatter
- Update `.llm/examples.md` with any new patterns worth preserving
- Suggest compacting context before starting the next panel

## Constraints

- All state persists in SQLite. Never use in-memory-only storage.
- Every panel is a self-contained component in `src/components/panels/`
- Each panel has its own data fetching logic using server actions or API routes
- No `any` types. No `console.log` in committed code.
- Default to Server Components. Only add `"use client"` when necessary.
- Error states must be specific and user-facing, not just console logs.
- All interactive elements need `data-testid` attributes.
