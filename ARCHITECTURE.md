# Idea Pipeline: architecture and build spec

A personal Kanban board for tracking ideas from first spark to a live production app. Hand this file to Claude Code (for example, save it as `SPEC.md` in an empty folder and say "build this app from SPEC.md") to get a standalone version you host and own.

A working reference already exists as a single HTML page (`index.html` next to this file). It can be used as the visual and behavioural reference.

---

## 1. Goals

- Track every idea as a card that moves through clearly defined stages.
- Let each card grow: notes per stage, checklist, tags, links, priority, and an automatic history of stage moves.
- Fast and private: one user, works offline, data stays on the user's machine unless they choose to sync.
- Runs in any modern browser on Windows; optionally installable as a PWA (Start menu, own window).

Non-goals for v1: multi-user collaboration, comments, notifications, attachments.

## 2. Stages

| # | id | Name | Purpose | Note prompt shown in the card |
|---|----|------|---------|-------------------------------|
| 1 | `backlog` | Backlog | Raw ideas land here | What is the idea, and why might it matter? |
| 2 | `research` | Research | Validate before investing | Who has this problem? What exists already? Proof people want it? |
| 3 | `req` | Requirement Gathering | Define what it must do | Users, must-have features, constraints, definition of done |
| 4 | `design` | Design & Planning | Shape and plan the build | Screens/flows, tech stack, architecture, milestones, effort |
| 5 | `dev` | Development | Being built | What got built, blockers, decisions, repo links |
| 6 | `test` | Testing & QA | Prove it works | Test results, bugs, first-user feedback |
| 7 | `deploy` | Deployment | Ship to users | Hosting, release steps, domain, launch checklist |
| 8 | `prod` | Production App | Live and growing | Usage, feedback, metrics, next-version ideas |
| – | `parked` | Parked | On hold or dropped | Why parked, what would bring it back |

Stages are a constant array in code (id, name, colour, description, prompt) so they can be renamed or extended in one place.

## 3. Recommended stack

| Layer | Choice | Why |
|-------|--------|-----|
| Build | Vite + React 18 + TypeScript | Fast dev server, simple static build |
| Styling | Plain CSS modules or Tailwind | Either works; keep CSS variables for light/dark |
| Drag and drop | `@dnd-kit/core` + `@dnd-kit/sortable` | Mouse, touch and keyboard support out of the box |
| State | Zustand store | Small, no boilerplate |
| Persistence | IndexedDB via `dexie` | Durable local storage, handles large boards |
| Install/offline | `vite-plugin-pwa` | Installable on Windows from Edge/Chrome, works offline |
| Dates | `date-fns` | "4d in stage" style durations |
| Tests | Vitest + React Testing Library; Playwright for one end-to-end flow | |

Optional later: sync through Supabase or Firebase (one table `ideas`, row per card, user-scoped row-level security), or wrap in Tauri for a native `.exe` installer.

## 4. Data model

```ts
type StageId = 'backlog'|'research'|'req'|'design'|'dev'|'test'|'deploy'|'prod'|'parked';
type Priority = 'low'|'med'|'high';

interface Idea {
  id: string;              // random id
  title: string;
  summary: string;
  stage: StageId;
  order: number;           // sort key within a column (fractional, so inserts need no renumbering)
  priority: Priority;
  tags: string[];          // lowercase, unique
  links: { id: string; label: string; url: string }[];
  checklist: { id: string; text: string; done: boolean }[];
  notes: { id: string; stage: StageId; at: number; text: string }[]; // stage = stage the idea was in when written
  history: { stage: StageId; at: number }[];  // appended on every stage change; first entry = creation
  created: number;         // epoch ms
  updated: number;         // epoch ms, set on every change
}
```

Storage: one IndexedDB table `ideas` keyed by `id`. Keep `version` in a `meta` table for future migrations.

Backup format (also the import format, compatible with the reference page):

```json
{ "app": "idea-pipeline", "version": 1, "exported": "2026-12-08T10:00:00Z", "ideas": [ /* Idea[] */ ] }
```

Import merges by `id` and keeps whichever copy has the larger `updated`.

## 5. Components

```
App
├─ Header            title, search box, "+ New idea", Show/Hide parked, Backup
├─ PipelineStrip     one segment per stage with count; click scrolls to column
├─ TagFilter         chips for all tags in use; one active at a time
├─ Board             horizontal scroll container, DndContext
│  └─ Column ×9      header (name, count, description), SortableContext, quick-add
│     └─ IdeaCard    title, summary (2 lines), tags, time in stage, #notes, #links, checklist bar, priority edge
├─ IdeaDrawer        right-side panel (full screen under 600px)
│  ├─ TitleEditor
│  ├─ StageStepper   all stages as buttons + "Move to <next> →"
│  ├─ SummaryField, PrioritySegmented, TagsInput
│  ├─ StageNotes     prompt for current stage, add note (Ctrl+Enter), list newest first with stage pill
│  ├─ Checklist      add / tick / remove
│  ├─ Links          label + url, only http(s) rendered as links
│  ├─ StageTimeline  history with time spent in each stage
│  └─ Footer         created/updated, Park idea, Delete (with Undo toast)
├─ BackupDialog      copy JSON, download .json, restore from file or pasted text
└─ Toast             short confirmations and Undo
```

## 6. Behaviour rules

1. **Moving a card** (drag, stepper, "Move to next", or Alt+←/→ on a focused card) sets `stage`, appends `{stage, at: now}` to `history`, sets `updated`. Reordering inside a column only changes `order`.
2. **Order**: dropping between cards A and B sets `order = (A.order + B.order) / 2`; at the top, `first.order - 1`; at the bottom, `last.order + 1`.
3. **Notes** are always tagged with the card's current stage, so the journal shows what was learned at each step.
4. **Time in stage** = now minus the last history entry; refresh card labels every minute.
5. **Search** matches title, summary, tags, note text and links (case-insensitive). Tag filter combines with search.
6. **New idea** opens the drawer with the title focused; closing a still-blank idea discards it.
7. **Delete** shows an Undo toast for 6 seconds.
8. **Saving** is automatic: every change writes the card to IndexedDB (debounce text input ~400 ms). Show a small "Saved" indicator.
9. **Security**: render all user text as text (React does this by default); never use `dangerouslySetInnerHTML`; open links with `rel="noopener"` and only for `http(s)` URLs.

## 7. Keyboard and accessibility

- Cards are focusable; Enter opens, Alt+←/→ moves stage, Esc closes the drawer.
- dnd-kit keyboard sensor for drag with Space + arrows.
- 44px touch targets, visible focus ring, light and dark themes via `prefers-color-scheme`.

## 8. Folder layout

```
idea-pipeline/
├─ index.html
├─ vite.config.ts            (vite-plugin-pwa configured: name "Idea Pipeline", icons 192/512)
├─ public/icons/
└─ src/
   ├─ main.tsx, App.tsx
   ├─ stages.ts              STAGES constant
   ├─ types.ts               Idea, StageId, Priority
   ├─ db.ts                  Dexie schema + load/save/delete/import/export
   ├─ store.ts               Zustand store: ideas, filters, openId, actions (add, update, move, reorder, remove, undo)
   ├─ components/            Header, PipelineStrip, TagFilter, Board, Column, IdeaCard, IdeaDrawer/*, BackupDialog, Toast
   ├─ styles.css
   └─ tests/                 store.test.ts (move/order/history), e2e/board.spec.ts
```

## 9. Build steps for Claude Code

1. `npm create vite@latest idea-pipeline -- --template react-ts`, then add `zustand dexie @dnd-kit/core @dnd-kit/sortable date-fns vite-plugin-pwa` (+ `vitest @testing-library/react @playwright/test` as dev deps).
2. Create `types.ts` and `stages.ts` from sections 2 and 4.
3. Implement `db.ts` (Dexie) and `store.ts`; write unit tests for move, reorder, history and import merge first.
4. Build Board → Column → IdeaCard with dnd-kit (cross-column move + within-column sort).
5. Build IdeaDrawer sections; wire every edit to the store.
6. Add search, tag filter, pipeline strip, parked toggle, toast with undo.
7. Add Backup dialog (export JSON, import file/paste with merge).
8. Configure PWA (manifest + offline cache), then `npm run build`.
9. Playwright test: add idea, drag to Research, add note, reload, verify it persisted.

## 10. Running it on Windows

- Dev: `npm install` then `npm run dev`, open the printed localhost URL.
- Production: `npm run build`, then host the `dist/` folder anywhere static (GitHub Pages, Netlify, Vercel, or `npx serve dist` locally).
- Install: open the site in Edge or Chrome, then the address bar's **Install app** icon (or menu, Apps, Install this site as an app). It gets its own window and Start menu entry and works offline.
- Native `.exe` later: add Tauri (`npm create tauri-app` or `npx tauri init` in the project) and run `npx tauri build`.

## 11. Ideas for v2

- Due dates and a "stale" warning when a card sits too long in one stage.
- Swimlanes by tag or priority; WIP limits per column.
- Markdown in notes; image attachments.
- Optional cloud sync (Supabase) so the board follows you across devices.
- Stats view: ideas shipped per month, average time per stage.
