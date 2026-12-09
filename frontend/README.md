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

## Testing

The frontend uses Vitest, React Testing Library and jsdom
for utility, storage, component, hook and application tests.

All tests are located in `tests/`, separate from application
source code in `src/`.

Run all tests:

```powershell
npm test
```

Run tests in watch mode:

```powershell
npm run test:watch
```

Run a specific test directory or file:

```powershell
npm test -- tests/utils
npm test -- tests/storage
npm test -- tests/components
npm test -- tests/hooks
npm test -- tests/application
npm test -- useGameSession.test
```

The backend, frontend development server, PostgreSQL and Docker
do not need to be running.

### Code Coverage

Generate a coverage report:

```powershell
npm run test:coverage
```

Coverage statistics are displayed in the terminal. Open the
interactive HTML report with:

```powershell
Invoke-Item coverage/index.html
```

Coverage reports are generated in `coverage/` and excluded from
version control.

## Other Commands

```powershell
npm run lint
npm run build
npm run preview
```

The production build is generated in `dist/`. Preview serves the built frontend locally; it is not a full-stack deployment configuration.
