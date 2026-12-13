A TypeScript and Playwright test automation portfolio for the Mealie web application and API.

## Running tests

Run commands from the project directory.

**Full suite** (one worker):

```powershell
npx playwright test
```

**API tests and API smoke** (up to two workers):

```powershell
npx playwright test api --project=primary --workers=2
```

**Headed UI tests** (all browser projects):

```powershell
npx playwright test --project='ui-*' --headed --workers=1
```
