# NameTendle Frontend

React, TypeScript and Vite frontend for NameTendle.

## Prerequisites

- Node.js 24 (recommended) and npm
- Running NameTendle backend (see [Backend README](../backend/README.md))

## Setup

Run all commands from `frontend/`.

Install dependencies:

```powershell
npm ci
```

## Run

Start the backend first, then run:

```powershell
npm run dev
```

Open http://localhost:5173.

Vite proxies `/api` requests to `https://localhost:7201`. Use the backend's `https` launch profile. The frontend requires port 5173.

## Other Commands

```powershell
npm run lint
npm run build
npm run preview
```

The production build is generated in `dist/`. Preview serves the built frontend locally; it is not a full-stack deployment configuration.
