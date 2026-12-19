# TypeScript Playwright Portfolio

A TypeScript and Playwright portfolio testing [Mealie](https://mealie.io/)'s UI and API. It covers recipe workflows, authentication and permissions, validation and boundary cases, and cross-browser behavior.

Mealie is an open-source, self-hosted application for managing recipes and planning meals. It provides a place to organize recipes, build meal plans, and create shopping lists based on those plans. Mealie is designed to run on your own server and is accessed through a web browser.

## Project links

- [Smoke tests](tests/smoke/)
- [API tests](tests/api/) and [UI tests](tests/ui/)
- [API framework](src/api/), [fixtures](src/fixtures/), and [page objects](src/pages/)

## Setup

Prerequisites:

- Windows with Windows PowerShell (`powershell.exe`).
- Node.js 24.20.0 (see `.nvmrc`) and npm.
- Docker Desktop running with Docker Compose v2.
- Internet access for the initial dependency, browser, and Docker image downloads; port `9925` available on localhost.

From PowerShell in the project directory, install dependencies and browsers:

```powershell
npm ci
npx playwright install
```

Tests pull the latest stable Mealie image. If that pull fails locally, setup may use a cached, version-tagged stable image and warns it may be older. Each run records image and startup details, including version and digest when available; missing details are marked unavailable.

Test setup and teardown remove the `playwright-portfolio-mealie-test` volume. Run commands one at a time because they share the same Mealie instance.

## Common commands

```powershell
# API smoke and API tests (two workers)
npm run test:api

# UI smoke and UI tests across all browsers (one worker)
npm run test:ui

# Run smoke tests (one worker)
npm run test:smoke

# Headed UI tests across all browsers (one worker)
npm run test:ui -- --headed

# Type-check
npm run typecheck
```

## Reports

The HTML report is written to `test-reports` after passing or failing runs. Each local command replaces the previous report. To open it manually:

```powershell
npx playwright show-report test-reports
```

## GitHub Actions

The **Playwright Test Suite** workflow runs on pushes to `main` and manual dispatch. It requires the latest stable Mealie image to be pulled successfully. The nightly workflow uses its explicitly selected nightly image. CI runs on Ubuntu and provides a `powershell.exe` compatibility shim for the setup scripts.

The workflow type-checks the project and runs the API and UI suites. It continues to the UI suite if the API suite fails, then merges their reports. CI summaries and artifacts include the recorded Mealie image and startup details, including when tests fail. View results under the repository's **Actions** tab; the combined HTML report is available to download from the workflow run.
