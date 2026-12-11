# Production Maintenance

## Infrastructure

- Application: https://nametendle.onrender.com
- Health check: https://nametendle.onrender.com/health
- Hosting: Render
- Database: Neon PostgreSQL 16
- Deployment branch: main
- Container port: 10000

## Production Environment Variables

Configure these variables through the Render dashboard.

| Variable | Value |
|---|---|
| ASPNETCORE_ENVIRONMENT | Production |
| ASPNETCORE_HTTP_PORTS | 10000 |
| Hosting__BehindRenderProxy | true |
| Security__TrustRenderClientIp | true |
| Security__AllowedOrigins__0 | https://nametendle.onrender.com |
| ConnectionStrings__NameTendle | Production database secret |

The database connection string must use encrypted
TLS connections with SSL Mode=VerifyFull and
Channel Binding=Require.

GSS Encryption Mode=Disable is configured for
compatibility with the Linux runtime container.

Never commit production credentials to GitHub.

Client IP header trust must be reviewed if the
hosting provider or private networking changes.

## Deployment

Render automatically deploys changes to main
after GitHub Actions checks pass.

1. Make and test changes locally.
2. Commit and push changes to GitHub.
3. Verify GitHub Actions succeeds.
4. Verify the deployment succeeds on Render.
5. Check the health endpoint and website.

For a manual Docker build, run from the repository root:

```powershell
docker build -t nametendle:local .
```

## Production Database Maintenance

Development and production databases are separate.

Before running production migrations or importing
challenges, create a database backup.

Open PowerShell at the repository root and temporarily
configure the production Npgsql connection string:

```powershell
$secureConnection = Read-Host "Production .NET connection string" -AsSecureString

$env:ConnectionStrings__NameTendle = [System.Net.NetworkCredential]::new("", $secureConnection).Password

Remove-Variable secureConnection
```

Verify the target database before continuing:

```powershell
dotnet ef dbcontext info --project backend/NameTendle.Api --startup-project backend/NameTendle.Api -- --environment Production
```

Confirm that the database host belongs to Neon
and that the database name is nametendle.

### Database Migrations

Apply pending migrations:

```powershell
dotnet ef database update --project backend/NameTendle.Api --startup-project backend/NameTendle.Api -- --environment Production
```

Database migrations must be coordinated with application
deployments to maintain schema compatibility.

### Challenge Imports

From the repository root, validate a finalized file:

```powershell
dotnet run --project backend/NameTendle.Admin -- validate "PATH_TO_CHALLENGE.json"
```

Import the validated file:

```powershell
dotnet run --project backend/NameTendle.Admin -- import "PATH_TO_CHALLENGE.json"
```

Confirm that the importer reports the production
database hostname.

Previously imported identical challenges are skipped.
Conflicting challenge content is rejected.

New challenges are picked up automatically by the
daily challenge scheduler.

### Disconnect From Production

After completing production database operations:

```powershell
Remove-Item Env:ConnectionStrings__NameTendle
Test-Path Env:ConnectionStrings__NameTendle
```

The second command should return False.

## Database Backups

Create backups:

- At least once per week initially.
- Before applying production database migrations.
- Before manually modifying production data.

Keep backups outside Git repositories and preferably
on encrypted storage.

Ensure Docker Desktop is running.

### Create a Backup

```powershell
$backupDir = Join-Path $HOME "NameTendleBackups"

New-Item -ItemType Directory -Path $backupDir -Force

$neonHost = Read-Host "Neon database hostname"

$backupFile = "nametendle-$(Get-Date -Format 'yyyyMMdd-HHmmss').dump"

docker run --rm -it `
    --mount "type=bind,source=$backupDir,target=/backups" `
    -e PGSSLMODE=verify-full `
    -e PGSSLROOTCERT=/etc/ssl/certs/ca-certificates.crt `
    -e PGCHANNELBINDING=require `
    -e PGGSSENCMODE=disable `
    postgres:16-alpine `
    pg_dump `
    --host=$neonHost `
    --port=5432 `
    --username=nametendle_owner `
    --dbname=nametendle `
    --password `
    --format=custom `
    --verbose `
    --file="/backups/$backupFile"

if ($LASTEXITCODE -ne 0) {
    throw "Database backup failed."
}
```

Enter the Neon database password when prompted.

Use the direct Neon hostname rather than the pooled
connection hostname.

### Verify a Backup

```powershell
docker run --rm `
    --mount "type=bind,source=$backupDir,target=/backups,readonly" `
    postgres:16-alpine `
    pg_restore --list "/backups/$backupFile"
```

Periodically verify that backups can be restored
successfully into an isolated local database.

### Test Restoration

Select the latest backup:

```powershell
$backupDir = Join-Path $HOME "NameTendleBackups"

$backupFile = (
    Get-ChildItem -Path $backupDir -Filter "*.dump" -File |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1
).Name
```

Create an isolated PostgreSQL container:

```powershell
docker run -d `
    --name nametendle-restore-test `
    --network none `
    -e POSTGRES_HOST_AUTH_METHOD=trust `
    -e POSTGRES_USER=nametendle_owner `
    -e POSTGRES_DB=nametendle `
    --mount "type=bind,source=$backupDir,target=/backups,readonly" `
    postgres:16-alpine
```

Verify PostgreSQL is ready:

```powershell
docker exec nametendle-restore-test pg_isready -h 127.0.0.1 -U nametendle_owner -d nametendle
```

Restore the archive:

```powershell
docker exec nametendle-restore-test `
    pg_restore `
    --username=nametendle_owner `
    --dbname=nametendle `
    --no-owner `
    --no-privileges `
    --exit-on-error `
    --verbose `
    "/backups/$backupFile"
```

Verify the restored data:

```powershell
docker exec nametendle-restore-test `
    psql -U nametendle_owner -d nametendle `
    -c "SELECT COUNT(*) FROM challenges;"
```

Also verify the daily challenges, sessions and statistics
against the state of the original backup.

Remove the temporary container after verification:

```powershell
docker rm -f -v nametendle-restore-test
```

Never perform a restoration test directly against the
production database.

## Monitoring

Regularly review:

- Render deployment status.
- Render application logs.
- Neon database storage usage.
- Neon compute usage.
- HTTP 500 errors.
- Database connection failures.

Free hosting instances may suspend during inactivity,
resulting in slower initial page loads.

## Rollback

If an application deployment introduces a regression,
use Render's rollback feature where available, or revert
the problematic Git commit and redeploy.

Application rollbacks do not automatically reverse
database migrations.