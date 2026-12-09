# NameTendle Backend

ASP.NET Core REST API using .NET 10, Entity Framework Core and PostgreSQL. `NameTendle.Admin` provides challenge validation and import commands.

## Prerequisites

- .NET 10 SDK
- PostgreSQL
- pgAdmin (optional)

## Setup

Run all commands from `backend/`.

Create a local PostgreSQL database (for example, `nametendle`) and make sure PostgreSQL is running.

Configure the API connection string using user secrets. Replace the example database name, username and password with your local values:

```powershell
dotnet user-secrets set "ConnectionStrings:NameTendle" "Host=localhost;Port=5432;Database=nametendle;Username=postgres;Password=YOUR_PASSWORD" --project NameTendle.Api
```

Restore dependencies and trust the local HTTPS development certificate:

```powershell
dotnet restore NameTendle.Api
dotnet dev-certs https --trust
```

Install the EF Core CLI if it is not already installed:

```powershell
dotnet tool install --global dotnet-ef --version 10.0.15
```

Apply database migrations (also run this after new migrations are added):

```powershell
dotnet ef database update --project NameTendle.Api --startup-project NameTendle.Api -- --environment Development
```

## Run

```powershell
dotnet run --project NameTendle.Api --launch-profile https
```

- HTTPS: https://localhost:7201 (used by the frontend proxy)
- HTTP: http://localhost:5023

Keep the backend running and start the frontend in a separate terminal (see [Frontend README](../frontend/README.md)). The configured development frontend origin is `http://localhost:5173`.

## Challenge Content

To validate and import a finalized challenge file:

```powershell
dotnet run --project NameTendle.Admin -- validate "PATH_TO_CHALLENGE.json"
dotnet run --project NameTendle.Admin -- import "PATH_TO_CHALLENGE.json"
```

Replace `PATH_TO_CHALLENGE.json` with the actual file path. The admin tool reuses the API's database connection string. Challenge generation instructions are in the `nametendle-content` repository.

Importing creates reusable challenge content; a daily challenge must also be scheduled for the current UTC date before the game can be played.
