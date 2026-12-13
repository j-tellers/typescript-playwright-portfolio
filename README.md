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

Tests automatically start the pinned Mealie v3.31.0 container, wait for it to be ready at `http://localhost:9925`, and stop it afterward. The application is bound to localhost.

Test setup and teardown remove the `playwright-portfolio-mealie-test` Compose project's volume and all data in it. Run test commands one at a time; concurrent runs share the same Mealie instance.

## Common commands

```powershell
# Full suite: smoke, API, then each UI browser
npm test

# Run smoke tests (one worker)
npm run test:smoke

# API tests (up to two workers)
npx playwright test --project=api --no-deps

# Headed UI tests across all browsers (one worker total)
npx playwright test --project='ui-*' --headed --workers=1 --no-deps

# Type-check
npm run typecheck
```

The full suite runs project dependencies in order. Use `--no-deps` to run a selected project without its prerequisites.

## Reports

The HTML report is written to `test-reports` after passing or failing runs. It opens automatically locally, but not when `CI` is set. To open it manually:

```powershell
npx playwright show-report test-reports
```

## GitHub Actions

The **Playwright Test Suite** workflow runs the tests and type-checks the project. View results under the repository's **Actions** tab; the full HTML report is available to download from the workflow run.
