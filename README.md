# TypeScript Playwright Portfolio

A TypeScript and Playwright portfolio testing [Mealie](https://mealie.io/)'s UI and API. It covers recipe workflows, authentication and permissions, validation and boundary cases, and cross-browser behavior.

## Setup

Run the following commands in PowerShell from the project directory.

Prerequisites:

- Windows with Windows PowerShell (`powershell.exe`).
- Node.js 24.20.0 (see `.nvmrc`) and npm.
- Docker Desktop running with Docker Compose v2.
- Internet access for the initial dependency, browser, and Docker image downloads; port `9925` available on localhost.

```powershell
npm ci
npx playwright install
```

Tests check for the latest Mealie version, download and use it if available, wait for it to be ready at `http://localhost:9925`, and stop it afterward. The application is bound to localhost.

Test setup and teardown remove the `playwright-portfolio-mealie-test` Compose project's volume and all data in it. Run test commands one at a time; concurrent runs share the same Mealie instance.

## Common commands

```powershell
# API smoke and API tests (two workers)
npm run test:api

# UI smoke and UI tests across all browsers (one worker total)
npm run test:ui

# Run smoke tests (one worker)
npm run test:smoke

# Headed UI tests across all browsers (one worker total)
npm run test:ui -- --headed

# Type-check
npm run typecheck
```

Run smoke, API, and UI commands separately. They share the disposable Mealie Compose volume and suite-level setup/teardown, so concurrent runs can interfere with each other.

## Reports

The HTML report is written to `test-reports` after passing or failing runs. Locally, each command replaces the previous report. It opens automatically locally, but not when `CI` is set. To open it manually:

```powershell
npx playwright show-report test-reports
```

## GitHub Actions

The **Playwright Test Suite** workflow runs both suites and type-checks the project. It continues to the UI suite if the API suite fails, then merges their reports. View results under the repository's **Actions** tab; the combined HTML report is available to download from the workflow run.
