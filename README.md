# spillit-mobile

iOS + Android app for **Spillit** — a daily "who's most likely to…" game for friend groups.
Expo (SDK 58) · React Native · TypeScript · expo-router · TanStack Query · Zustand · i18next.

The full spec lives in [`../PLAN.md`](../PLAN.md) (mobile screens: §3.6, §4; design: §12; repos & contracts: §13).

## Setup

```bash
pnpm install
cp .env.example .env   # set EXPO_PUBLIC_API_URL to your machine's LAN IP, e.g. http://192.168.1.20:4000
pnpm start
```

The backend (`../spillit-backend`) runs on port 4000 — see its README.

## Scripts

| Command | What it does |
|---|---|
| `pnpm start` | Expo dev server |
| `pnpm android` / `pnpm ios` | Dev server + open on device/emulator |
| `pnpm lint` | ESLint (`expo lint`) |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm api:generate` | Regenerate `src/api/generated/` from the backend OpenAPI spec (orval) and copy `socket-events.ts` |

`api:generate` reads `../spillit-backend/contracts/openapi.json`, or `API_SPEC_URL` if set. Generated code is committed and never edited by hand.

## Layout

```
app/                 expo-router screens (file-based routes)
src/api/             fetch mutator, query client, socket; generated/ = orval output
src/components/      shared UI
src/features/        feature modules (group slots, …)
src/i18n/            en / bs / de translations + i18next init
src/theme/           design tokens (PLAN.md §12), fonts, useTheme()
src/stores/          zustand stores
scripts/             node helper scripts
```

## Builds

EAS profiles in `eas.json`: `development` (dev client), `preview` (internal), `production` (stores).
