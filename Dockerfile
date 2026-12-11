# Stage 1: Build the React frontend.
FROM node:24-bookworm-slim AS frontend-build

WORKDIR /src/frontend

COPY frontend/package.json frontend/package-lock.json ./

RUN npm ci

COPY frontend/ ./

RUN npm run build


# Stage 2: Build and publish the ASP.NET Core backend.
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS backend-build

WORKDIR /src/backend

COPY backend/NameTendle.Api/ NameTendle.Api/

RUN dotnet publish NameTendle.Api/NameTendle.Api.csproj \
    --configuration Release \
    --output /app/publish


# Stage 3: Create the final runtime image.
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime

WORKDIR /app

ENV ASPNETCORE_ENVIRONMENT=Production
ENV ASPNETCORE_HTTP_PORTS=10000

COPY --from=backend-build /app/publish/ ./
COPY --from=frontend-build /src/frontend/dist/ ./wwwroot/

EXPOSE 10000

USER $APP_UID

ENTRYPOINT ["dotnet", "NameTendle.Api.dll"]