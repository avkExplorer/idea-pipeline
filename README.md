# Idea Pipeline

A personal Kanban board for ideas, from first spark to a live app. Works in any modern browser, installs on phone
and computer, works offline, and syncs through Supabase. Design and data model: [ARCHITECTURE.md](ARCHITECTURE.md).

## Run it on this PC

    npm install
    npm run dev          # http://127.0.0.1:4790

Or press Launch on the Wall. Without a `.env` file the board is saved in this browser only.

## Turn on sync (once)

1. Create a free project at https://supabase.com.
2. In **SQL Editor**, paste and run [supabase/schema.sql](supabase/schema.sql).
3. In **Authentication**, add your own user (email and password, marked as confirmed), then turn **off** "Allow new
   users to sign up".
4. Put the project URL and the **publishable** key (`sb_publishable_...`) in `.env.production`, using the names in
   `.env.example`, and in `.env` for local runs. The publishable key is public by design, so `.env.production` is
   committed. Never use the secret or service_role key.
5. Release (below) and sign in.

## Use it from anywhere

The app is on the AVK platform as a static app: https://idea-pipeline.avkaiexplorer.com. The `Dockerfile` tests and
builds it, and the platform pipeline scans, signs and deploys the image. To release a change, open a pull request,
merge it, and approve the `prod` deployment in GitHub.

The site is served from the home PC. Once installed on a device it opens and syncs even when the PC is off; a first
visit and app updates need the PC on.

Then open the address on each device and sign in:

- **Android (Chrome):** menu, then Add to Home screen / Install app.
- **iPhone (Safari):** Share, then Add to Home Screen.
- **Windows (Edge or Chrome):** the Install icon in the address bar.

Ideas created at `127.0.0.1` stay in that browser. Move them with **Backup** (download there, restore
on the hosted site).

## How sync behaves

- Changes are saved on the device first, then sent about a second later. Other devices pick them up when you return
  to them, or within 30 seconds while open.
- Conflicts are settled per idea: the most recently edited copy wins. Editing the same idea on two devices while one
  is offline keeps only the later edit.
- Signing out removes the board from that device. It stays in your account.
- Free Supabase projects can be paused after a period without use. The board keeps working on each device; restore
  the project in the Supabase dashboard to resume syncing.

## Tests

    npm test             # store, ordering, import and sync rules
    npm run e2e          # tests-browser/ and tests-sync/, in Edge: desktop and phone flows, then two-device sync against a stand-in Supabase

[supabase/test.sql](supabase/test.sql) checks the database rules on a plain Postgres.

`e2e/` holds the platform's smoke and accessibility tests, which the release pipeline runs against the image.
