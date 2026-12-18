# CAdock frontend

Next.js (App Router), TypeScript, Tailwind. Screens only; all data comes from the backend API
(repo `CA-Dock-Backend`).

## Run locally

```
npm ci
cp .env.example .env     # points at http://localhost:4000
npm run dev              # http://localhost:3000
```

## Deploy on Vercel

Import this repo (framework: Next.js, nothing else to set). Add these environment variables, then
deploy:

| Name                  | Value                                                              |
| --------------------- | ------------------------------------------------------------------ |
| `NEXT_PUBLIC_API_URL` | `/api/v1`                                                          |
| `BACKEND_ORIGIN`      | the Render service address, e.g. `https://cadock-api.onrender.com` |

The browser only talks to the Vercel address. `next.config.ts` forwards `/api/v1` and
`/socket.io` to `BACKEND_ORIGIN`, so the login cookie stays first-party. Set the backend's
`FRONTEND_ORIGIN` to the Vercel address (no trailing slash).

Change `NEXT_PUBLIC_API_URL` and redeploy, since it is read at build time.
