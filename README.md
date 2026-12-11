# NameTendle

NameTendle is a daily browser game where players race
to name 10 or 20 things that satisfy a daily prompt.

**Play:** https://nametendle.onrender.com

## Features

- Daily challenges with automatically rotating prompts.
- Normal Mode (10 answers) and Hard Mode (20 answers).
- Server-authoritative timing and answer validation.
- Alternative answer names and typo tolerance.
- Session recovery and persistent personal statistics.
- Global completion-time histograms.
- Daily answer popularity statistics.
- Shareable results.
- Light and dark themes.
- Responsive design.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | ASP.NET Core, C#, .NET 10 |
| Database | PostgreSQL, Entity Framework Core |
| Backend Testing | xUnit, Testcontainers |
| Frontend Testing | Vitest, React Testing Library |
| Containerization | Docker |
| CI/CD | GitHub Actions |
| Application Hosting | Render |
| Database Hosting | Neon |

## Architecture

During development, the frontend and backend run
independently, with Vite proxying API requests.

In production, a multi-stage Docker build compiles
the frontend and publishes the backend. ASP.NET Core
serves both the frontend and REST API through a
single web service.

Production infrastructure:

Browser -> Render -> ASP.NET Core -> Neon PostgreSQL

## Local Development

See the component documentation for setup,
development and testing instructions:

- [Backend README](backend/README.md)
- [Frontend README](frontend/README.md)

## Challenge Content

Challenge generation tools and finalized answer sets
are maintained in a separate repository:

https://github.com/nnguyen426/nametendle-content

## Continuous Integration

GitHub Actions automatically runs:

- Backend unit tests.
- PostgreSQL integration tests.
- Frontend unit and component tests.
- ESLint.
- Production frontend builds.
- Code coverage reporting.

Production deployments are automatically triggered
after successful CI checks.

## Production

NameTendle is deployed using Docker on Render,
with a managed PostgreSQL database on Neon.

See [Production Maintenance](docs/production.md)
for deployment, database import and backup procedures.