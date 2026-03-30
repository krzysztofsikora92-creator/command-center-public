# Coding guidelines

## Component conventions

- Functional components with named exports: `export function TaskPanel() {}`
- Props defined with `interface`, not `type`, when the component is public
- Colocate tests with components in the same directory
- Extract repeated logic into custom hooks in `src/hooks/`
- Extract repeated UI patterns into shared components in `src/components/ui/`

## Data fetching

- Use Next.js server actions for data mutations
- Use server components for initial data loading where possible
- For client-side dynamic data (polling, user interactions), use React Query (TanStack Query)
- Wrap all fetch calls in try/catch with specific error messages

## Styling

- Tailwind CSS v4 utility classes only. No CSS-in-JS, no CSS modules.
- v4 configuration lives in `src/app/globals.css` using `@theme`, not in tailwind.config.ts
- Use shadcn/ui components as the base. Customize via Tailwind utilities.
- Dark mode support from the start using Tailwind's `dark:` variant

## Error handling

- Every panel handles three states: loading, error, and loaded
- Error messages are user-facing and specific: "Could not load tasks from database" not "Error"
- Log detailed errors server-side, show friendly messages client-side

## Testing

- Unit tests with Vitest and React Testing Library
- Test behavior, not implementation: test what the user sees and does
- Every panel must have tests for: loading state, error state, empty state, populated state
- Mock external dependencies (database, APIs) at the boundary

## Code quality

- Run `npm run lint` and `npx prettier --write .` after every change
- No unused imports, no unused variables
- Prefer early returns over nested conditionals
- Maximum function length: 40 lines. Extract if longer.
