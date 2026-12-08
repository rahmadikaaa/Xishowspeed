# DIKA × ISHOWSPEED Ops

Operations CMS for the debut video (Next.js, SQLite, no external services). Binds to 127.0.0.1 only.

## Run locally (Node >= 20.9)

```
cd apps/ops
npm install
npm run init-env      # creates .env.local with a random session secret
npm run migrate       # creates data/ops.db
npm run seed:owner    # prompts for Dika's username and password (no default password exists)
npm run seed          # project, canon, guardrails, CI-0001 material and checklist, team roles (safe to repeat)
npm run dev           # http://127.0.0.1:3100, sign in, open "Konten" > CI-0001
```

`npm run seed` also runs migrations. Run it again after `seed:owner` if the owner did not exist the first time (it then adds Dika's owner role and Panji as a proposed collaborator).

## Checks

`npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.

## Screens

Login, dashboard, content list, content workspace (summary, creative, tasks with Kanban and Gantt, assets, review), team. Every write goes through `/api/v1`, where permissions are enforced.
