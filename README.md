# TypeScript Playwright Portfolio

A TypeScript and Playwright portfolio testing the UI and API of [Mealie](https://mealie.io/), an open-source, self-hosted web app for managing recipes, meal plans, and shopping lists. It covers recipe workflows, authentication and permissions, validation and boundary cases, and cross-browser behavior.

## Project links

- [Smoke tests](tests/smoke/)
- [API tests](tests/api/) and [UI tests](tests/ui/)
- [API framework](src/api/), [fixtures](src/fixtures/), and [page objects](src/pages/)

## Test coverage

- [Recipe creation and editing](tests/ui/recipe-creation.spec.ts): data-driven UI workflows verify saved recipe details after reload.
- [Recipe permissions](tests/ui/recipe-permissions.spec.ts): separate browser contexts exercise owner and member access.
- [Authentication](tests/api/authentication-and-authorization.spec.ts): isolated API contexts check session and token lifecycles.
- [Recipe search](tests/api/recipe-search.spec.ts): filtered, ordered results are checked across pages using Zod-validated responses.
- [Invalid inputs and conflicts](tests/api/validation-and-conflict-errors.spec.ts): API cases check validation and saved data.
- [Shopping-list totals](tests/api/shopping-list-totals.spec.ts): cases check ingredient quantities across recipe sections and units.

API response-contract checks use Zod schemas to validate selected live responses, alongside status, behavior, and persisted-state assertions. API setup supports UI workflows, keeping checks focused on user-visible behavior. The UI suite runs in Chromium, Firefox, and WebKit. Current results and reports are available in [GitHub Actions](https://github.com/j-tellers/typescript-playwright-portfolio/actions).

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

The **Playwright Test Suite** workflow runs on pushes to `main` and manual dispatch, using the latest stable Mealie image. A scheduled workflow tests the Mealie nightly image.

CI type-checks the project, then runs the API and UI suites together in one Playwright run with two workers. UI tests run in parallel with each other and with API tests, across Chromium, Firefox, and WebKit, against one shared Mealie instance; each test owns and cleans up its data. Workflow runs provide image and startup details and an HTML report when available.

## Found bugs

| Bug report | Summary | Test |
| --- | --- | --- |
| [Mealie issue #9567: incorrect shopping-list totals for repeated ingredients](https://github.com/mealie-recipes/mealie/issues/9567) | The same ingredient in different units produces an incorrect total when added to a shopping list. | [Shopping-list totals test](tests/api/shopping-list-totals.spec.ts) |
