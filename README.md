# JobTrackr

A full-stack job application tracker. Log in, paste your resume once, add jobs with their descriptions, and get an explainable match score (with matched and missing keywords) for each job. Move applications across a board: wishlist, applied, interview, offer, rejected.

## Tech stack

- Frontend: React 18, TypeScript, Vite
- Backend: Node.js, Express, TypeScript
- Database: SQLite (better-sqlite3)
- Auth: JWT + bcrypt password hashing
- Validation: Zod
- Tests: Vitest + Supertest

## Features

- Register / login with JWT authentication; every record is scoped to its owner
- CRUD for applications with server-side input validation
- Resume-to-job match scoring: keyword coverage (70%) plus cosine similarity of term-frequency vectors (30%), with a boosted weight for tech skills
- "Check match" preview before saving, showing matched (green) and missing (red) keywords
- Scores recomputed automatically when the resume changes
- Dashboard stats and a status board

## Run locally

Requires Node 18+.

    npm run install:all
    npm run dev:server     # API on http://localhost:4000
    npm run dev:client     # UI on http://localhost:5173 (proxies /api to the server)
    npm test               # backend tests

Set JWT_SECRET in the environment for any real deployment.

## API

    POST   /api/auth/register      { email, password }
    POST   /api/auth/login         { email, password }
    GET    /api/resume             PUT /api/resume { resume }
    GET    /api/applications       POST /api/applications
    PUT    /api/applications/:id   DELETE /api/applications/:id
    POST   /api/match              { jobDescription }

## Project structure

    server/src/app.ts      routes, auth middleware, validation
    server/src/match.ts    tokenizer and scoring logic
    server/src/db.ts       SQLite schema
    server/src/app.test.ts API and matcher tests
    client/src/            React components and typed API client

## Possible improvements

- Swap the matcher for sentence embeddings (semantic similarity)
- Drag and drop on the board, reminders for follow-ups
- Deploy: API on Render, frontend on Vercel, Postgres instead of SQLite
