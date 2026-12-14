# Repository Guidelines

## Project Structure & Module Organization

Events App is the frontend of a school event planner (events, event groups, semesters, registration periods, Untis timetables and iCal subscriptions), built with Docusaurus, React, TypeScript and MobX. The backend is [events-api](https://github.com/lebalz/events-api) (Express, Prisma, Socket.io, better-auth).

- `src/` contains components, hooks, models, stores, API clients, theme overrides and Docusaurus/remark plugins.
- `docs/` holds the user and developer documentation (`docs/10-dev/` documents the architecture, including the events-api).
- `i18n/` holds the German (default) and French translations.
- `static/` holds static assets.

Refer to ARCHITECTURE.md for detailed architecture documentation.

## Instructions

You're an expert in the following areas:

- TypeScript
- React
- MobX and MobX-React
- Docusaurus
- HTML, SCSS
- Axios
- Socket.io

## Build, Test, and Development Commands

Use Node.js 24.13 or newer (`engines` in `package.json`) and Yarn (classic, `yarn.lock` v1). Run commands from the repository root. Copy `.env-example` to `.env` and set at least `BACKEND_URL`; see the README for all variables.

- `yarn install`: install dependencies.
- `yarn run start`: start the Docusaurus dev server (`yarn run start --locale fr` for French).
- `yarn build`: build the static site.
- `yarn serve`: preview the production build.
- `yarn typecheck`: run TypeScript checks.
- `yarn vitest run`: run the Vitest tests once; `yarn vitest` enables watch mode.
- `yarn format:check` / `yarn format`: check or apply Prettier formatting.
- `yarn write-translations --locale de` / `--locale fr`: extract new translation keys into `i18n/`.

## General Guidelines

- Use early returns for readability.
- Emphasize type safety and static analysis.
- Humans review all the code: always write code that is easy to read and review, following the [`code-style` skill](.agents/skills/code-style/SKILL.md).

Follow existing TypeScript/TSX patterns and `.prettierrc`: four-space indentation, single quotes, semicolons, no trailing commas, and a 110-character print width. Markdown, `docs/` and `i18n/` are excluded from Prettier checks; format them consistently by hand.

Use PascalCase for components and classes, `useCamelCase` for hooks. Import from `src/` with the `@site/src/...` alias or relative paths, following the surrounding file.

### Libraries

Use what the project already depends on before adding a dependency:

- `es-toolkit` (mostly `es-toolkit/compat`) for collection helpers, not lodash.
- `@mdi/js` with `@mdi/react` for icons.
- `moment` only for the react-big-calendar localizer, never for date logic.
- `joi` for validating event records (`src/api/event.ts`).
- `react-select` for dropdowns and `reactjs-popup` for popups and tooltips.

### Dates and times

The events-api stores event dates as local wall-clock time in UTC: 08:00 at school is stored as `08:00Z`. Convert at the model boundary with the helpers from `src/models/helpers/time.ts`:

- `toLocalDate(new Date(props.start))` when reading a record from the api (see `Event`).
- `toGlobalDate(date)` when sending a date back to the api.

Do not use `new Date(...)` on api dates without this conversion, and format dates with the helpers in `time.ts` (`formatDate`, `formatTime`, `formatDateTime`, `getKW`, …).

### Permissions

The events-api enforces permissions; frontend checks only decide what to show. Ask the model or store (`event.isEditable`, `event.canChangeState`, `eventStore.canEdit(event)`, `user.isAdmin`, …) instead of combining role and author checks in a component. Add a new rule as a getter on the model or a method on its store.

### Internationalization

Always use Docusaurus i18n for anything user-facing; never hard-code display text. This includes labels, buttons, headings, tooltips and `title`s, `aria-label`s, `alt` texts, placeholders, empty states, error and confirmation messages (`window.confirm`, `window.alert`), and labels of enum values.

- Use `<Translate id="...">` in JSX and `translate({ id, message })` everywhere else (props, stores, models, `src/api/`), both from `@docusaurus/Translate`.
- Write the default `message` in German. Use descriptive, dotted ids (e.g. `event.state.draft`), and add a `description` when the meaning is ambiguous (e.g. `'[noun] Event state draft'`).
- Insert dynamic values with placeholders (`message: 'Termin {title} gelöscht'`, `values: { title }`) instead of concatenating translated fragments, since word order differs between languages.
- Translate enum values once, in a map next to the enum (like `EventStateTranslation` in `src/api/event.ts`), and use that map everywhere.
- After adding keys, run `yarn write-translations --locale fr` and fill in the French translation in `i18n/fr/code.json`. Check the page with `yarn run start --locale fr`.
- Not translated: data from the api (event titles, names, class names), technical identifiers, and log messages.

### Components & Styling

- Put new components in `<ComponentName>/index.tsx` with a co-located `styles.module.scss`. Use `clsx` for conditional class names.
- Write SCSS modules as plain CSS plus nesting: no SCSS variables, mixins, functions, or loops.
- Prefer Infima `--ifm-*` variables. Add a custom property only when no Infima variable fits; define global ones in `src/css/custom.scss` (`:root`, plus a `[data-theme='dark']` override for colors).
- Avoid inline styles and global CSS. Exception: runtime-computed values (e.g. a width, position or a department color). If the value only affects the element it is set on, an inline style (`style={{ width }}`) is fine. If children, pseudo-elements, or multiple rules need it, pass it as a CSS custom property (`style={{ '--x': value }}`) and consume it in the SCSS module. Static styles always belong in the SCSS module.
- Avoid `!important`; to override Infima, increase specificity via nesting instead.
- Use the shared UI building blocks in `src/components/shared/` (`Button`, `Badge`, `Modal`, `DatePicker`, …) and icons from `@mdi/js` before creating new ones.

Use MobX for state management and only use local React component state for component-specific state that does not need to be shared or persisted after unmounting. Use `useStore('eventStore')` (from `src/stores/hooks.ts`) to access stores.

## React Usage

- Use functional components with hooks; wrap components that read observables in `observer` from `mobx-react-lite`.
- Event handlers should be prefixed with "handle", like "handleClick" for onClick.
- Avoid unnecessary re-renders by using React.memo, useMemo, and useCallback appropriately.
- Use descriptive prop types with TypeScript interfaces.
- Give stable props to memoized and `observer` components, especially list rows (event tables can render hundreds of rows). Do not create new arrays, objects, or JSX on each render; use shared constants for empty arrays.
- Do not read `ref.current` during render to pass it to props or context. Keep the element in state with a callback ref.
- If the initial value of `useState` reads observables, use a lazy initializer. Otherwise the expression runs, and subscribes, on every render.
- Code runs during server-side rendering in `yarn build`: access browser APIs (`window`, `localStorage`, …) only in effects or behind `ExecutionEnvironment.canUseDOM`, or render with `<BrowserOnly>`.

## MobX State Management

- Stores are created once in `RootStore` (`src/stores/stores.ts`) and live as long as the app. Register them with `subscribeTo(store, ['load', 'reset', 'semester'])` as needed.
- Use the `@observable accessor`, `@action` and `@computed` decorators (TC39 decorators, see `babel.config.js`).
- Prefer computed values over manual calculations in render; use `computedFn` from `mobx-utils` for parameterized lookups.
- Keep business logic in stores and models, not components.
- Do not read an observable during render only for an effect or a per-item check. Derive a narrow computed value (e.g. `isActive`) so only affected components re-render.
- Use `observable.map` rather than a set when observers check membership by key. `ObservableSet.has()` tracks the whole set, so any change re-renders every observer.
- Store lookups called for each row of a list must not scan a computed list such as a filtered or sorted event list, as this subscribes the component to every item in the store.
- A context value provided near the app root must not change on navigation. Expose frequently changing store values as getters read on access, not values read during render.
- Wrap observable updates after `await` or in promise callbacks in `action(...)`.

## Skills

Task-specific instructions live in skills, following the [Agent Skills](https://agentskills.io) format. Read the matching `SKILL.md` before starting one of these tasks. Claude Code looks for skills in `.claude/skills`, which is not committed: link it once with `mkdir -p .claude && ln -s ../.agents/skills .claude/skills`.

- [`code-style`](.agents/skills/code-style/SKILL.md) - Write or modify code that humans can easily review
- [`design-reviewer`](.agents/skills/design-reviewer/SKILL.md) - Keep one model per concern and justify new complexity, for tasks that add a mechanism and before each pull request
- [`docs`](.agents/skills/docs/SKILL.md) - Write or edit the user and developer documentation in `docs/` and its French translation

### Design review

Review with [`design-reviewer`](.agents/skills/design-reviewer/SKILL.md) before reporting back to the user:

- After a task that adds a new mechanism (store, api module, async flow, socket event, error reporting or dependency), review the task's full diff. When working on several tasks in parallel, run the review once all of them are complete.
- Before opening a pull request, always review the whole branch.

Run each review in a fresh context with a subagent that follows the skill; it reports findings and does not edit files.

1. Implement the resulting changes in the main agent, following [`code-style`](.agents/skills/code-style/SKILL.md).
2. Rerun the validation commands and commit the changes.
3. Do not implement findings that need an owner decision, such as larger migrations, backend (events-api) changes or changed requirements. Report them to the user with concrete options.

## Testing Guidelines

Only add a test if it adds real value: it must protect behavior that could plausibly break, and most senior developers would agree that it is worth maintaining. When in doubt, leave it out, also for bug fixes. Skip tests that restate the implementation, check trivial getters or library behavior, or mostly exercise mocks.

Tests are allowed for:

- remark plugins (`src/plugins/remark-*/tests/`)
- pure helper functions (e.g. `src/models/helpers/`)
- models and stores (`src/models/`, `src/stores/`), for non-trivial logic such as permissions, filters, date conversion or merging out-of-order records

Do not test React components or hooks. If a component contains logic worth testing, move it to a model, store or helper first.

Use Vitest with descriptive `describe` and `it` blocks. Name tests `*.test.ts` under the relevant module's `tests/` directory. Plugin tests commonly use inline snapshots; review snapshot changes for intended output differences. No coverage threshold is configured.

There are no model or store tests yet, and `vitest.config.ts` does not support them: it neither compiles decorators nor resolves `@site`, `@docusaurus/*` and `@generated/*` imports. Extend it together with the first such test and remove this note.

## Commit & Pull Request Guidelines

Recent commits use short, imperative subjects, often with a prefix such as `fix:`, `feature:`, `polish:` or `chore:` (e.g. `fix: only update outdated models`). Follow that style and keep commits focused.

In pull requests, describe the behavior change, link relevant issues, report validation commands, and include screenshots for visual changes. Mention when the change depends on an events-api change. Ensure the Prettier CI check (`.github/workflows/prettier-check.yml`) passes; Drone (`.drone.yml`) builds and deploys the site. Add a postfix `(AI-Assisted)` to the PR title if AI tools were used to generate code or content.

## Configuration & Secrets

Use `.env-example` and the README to configure local settings; environment variables reach the client only through `customFields` in `docusaurus.config.ts`. Keep credentials and tokens (`.env`, Sentry tokens) out of commits.

## Agent delegation

For complex tasks, delegate independent work to subagents:

- Use a subagent to investigate relevant code and existing patterns (and the events-api, when the backend contract matters).
- Use a subagent with a fresh context to run the [design review](#design-review) on the completed changes.
- The main agent implements changes and runs validation.
- Avoid having multiple agents edit the same files.
- Keep simple tasks in the main agent.
