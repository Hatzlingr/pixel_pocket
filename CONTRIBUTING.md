# Contributing to Pixel Pocket

Thanks for considering a contribution to Pixel Pocket.

## Core principles

Every change and pull request should keep these four guarantees intact:

1. **100% offline-first:** Do not add network dependencies, remote font/icon CDNs, analytics, or required cloud services to the core app flow.
2. **Ad-free and clutter-free:** The launch screen (`CATAT`) should stay focused on immediate amount entry without banners, upsells, or extra menus.
3. **Exact integer accounting:** Store and calculate all monetary amounts as safe integers. Never use floating-point math for balances or transaction values.
4. **License compatibility:** Only add third-party libraries with permissive, MIT-compatible licenses (MIT, Apache-2.0, BSD, ISC).

## Development workflow

1. Keep pure business logic (no React Native or Expo imports) inside `src/domain/` with unit tests in `__tests__/domain/`.
2. Any database schema change must use a new versioned migration in `src/db/migrations.ts` (increment `CURRENT_DB_VERSION`) and include integration coverage in `__tests__/db/repository.test.ts`.
3. Before opening a pull request, make sure typechecking and the full test suite pass:

```bash
npm run lint
npm run typecheck
npm test
```
