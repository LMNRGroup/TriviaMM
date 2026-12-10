# TriviaMM

Trivia Battle rebuild on Next.js, React, TypeScript, Tailwind, Vercel KV, and Google Sheets.

## Current State

This repository now contains:

- the legacy prototype (`index.html`, `user.html`, `api/*.js`) kept as reference
- the new app in `src/`
- polling-based multiplayer room flow for up to two players
- host and player routes:
  - `/`
  - `/host/[roomCode]`
  - `/play/[roomCode]`

## Required Environment Variables

For full hosted testing on Vercel, set:

- `NEXT_PUBLIC_APP_URL`
- `KV_REST_API_URL`
- `KV_REST_API_TOKEN`
- `GOOGLE_SHEETS_SPREADSHEET_ID`
- `GOOGLE_APPLICATION_CREDENTIALS` (service account JSON), or both
  `GOOGLE_SERVICE_ACCOUNT_EMAIL` and `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY`

The shared spreadsheet contains the `Players`, `Matches`, `MatchAnswers`,
`Leaderboard`, and `LeaderboardSnapshots` tabs. Set
`GOOGLE_SHEETS_QUESTIONS_SPREADSHEET_ID` to use a separate `Questions` sheet;
this resource-specific ID overrides the shared spreadsheet for questions only.
Other resource-specific IDs in `.env.example` can override their matching tabs.
If no override is set, the app keeps using the corresponding tab in the shared
workbook. Existing player and match data remain in that workbook.

The Photo App backend uses `TRIVIA_APP_URL` and a matching, server-only
`TRIVIA_ADMIN_API_KEY` to reach the protected question-bank endpoint. Set the
same key on both services; never expose it to browser code. The question-bank
registry and bank tabs live in the questions spreadsheet.

The app requires Google Sheets for question data. If Sheets is not configured or
is unavailable, it does not substitute a built-in question bank. Local KV and
player fallbacks are intended only for development; hosted testing should use
the actual KV and Google Sheets credentials.

## Local Commands

```bash
npm install
npm run dev
npm run lint
npm run build
```

## Quick Verification

- Home screen creates a host room
- Host screen shows QR and room state
- Player screen handles registration and joining
- Host can start solo or battle mode
- Questions, answers, timers, scoring, AFK warnings, leaderboard, and reset cycle are all wired

## Health Endpoint

`GET /api/health`

Returns a simple readiness payload showing:

- build status
- required environment presence
- whether KV config is present
- whether Google Sheets config is present
