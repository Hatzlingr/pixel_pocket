<div align="center">
  <img src="./assets/icon.png" alt="Pixel Pocket app icon" width="96" height="96" />

  <h1>Pixel Pocket</h1>

  <p>
    An ad-free, 100% offline personal finance app for Android (and iOS-ready) styled like a retro 8-bit RPG.
  </p>

  <p>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-FFD166?style=flat-square&labelColor=221C35" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/Expo-React%20Native-63B3ED?style=flat-square&labelColor=221C35" alt="Expo and React Native" />
    <img src="https://img.shields.io/badge/Offline-100%25%20Local-4CC97A?style=flat-square&labelColor=221C35" alt="100% Offline" />
  </p>

  <p>
    <a href="#why-pixel-pocket">Why</a> &middot;
    <a href="#features">Features</a> &middot;
    <a href="#privacy-and-data-safety">Privacy</a> &middot;
    <a href="#getting-started">Getting Started</a> &middot;
    <a href="#project-structure">Architecture</a> &middot;
    <a href="#contributing">Contributing</a>
  </p>
</div>

---

## Why Pixel Pocket?

Most expense trackers make a five-second purchase feel like filling out a form. You open the app, dismiss a banner or paywall, hunt for an "Add" button, and stop using it two weeks later.

Pixel Pocket opens straight to a numpad. You type the amount, tap a category, and save. Everything stays on your phone in a local SQLite database with no account, no cloud sync, and no ads.

| Typical finance apps | Pixel Pocket |
| --- | --- |
| Cluttered dashboard behind ads and paywalls | Opens straight to the numpad on launch |
| Account signup and cloud storage required | Zero accounts, zero network calls |
| Transfers mixed into spending totals | Transfers keep spending totals clean; optional admin fees are tracked separately |
| Floating-point rounding issues | Exact integer accounting (`IDR`) |

> **Note on language and currency:** The current in-app interface is in Indonesian (`CATAT`, `RIWAYAT`, `RINGKASAN`) and formats amounts in Indonesian Rupiah (`IDR`).

---

## Features

### Fast entry (`CATAT`)
- Opens directly to an Expense / Income / Transfer keypad with a `000` shortcut for Rupiah amounts.
- Remembers your last used wallet and category so repeat entries take a few taps.
- Optional detail sheet for notes, custom date and time via native Android/iOS pickers, and transfer admin fees.
- Optional 8-bit coin sound and subtle numpad haptics.
- Confirmation popup after saving with an instant Undo (`URUNGKAN`) action.

### Wallets and history (`RIWAYAT`)
- Track multiple wallets (Cash, Bank, E-Wallet, or custom accounts) with initial balances and archive support.
- One-tap balance masking (`Rp ••••••`) when checking your phone in public.
- Filter transactions by wallet, type, search text, or date presets (Today, Last 7 Days, Current Cycle) as well as custom single-day or date-range filters.
- Tap any entry to edit or delete it; wallet balances recalculate automatically.

### Payday cycle summary (`RINGKASAN`)
- Set your own monthly cycle start day (`1–31`). Short months and leap years clamp cleanly without gaps or overlapping days.
- View total income, total expenses, net cashflow, and per-category breakdowns. Tap any category row to jump into its filtered history.
- Optional RPG touches: a daily logging streak and a Cycle Cash HP bar. Both can be turned off in Settings.

### Two bundled themes
- **Dark RPG** (default): deep indigo surfaces with gold accents.
- **Retro Cream**: warm paper-toned light mode with darkened accent colors tuned for contrast.
- All fonts (`Silkscreen`, `VT323`, `Plus Jakarta Sans`), 24x24 pixel SVG icons, and 8-bit audio assets are bundled locally in the app.

---

## Privacy and data safety

- **100% offline runtime.** No analytics, telemetry, ads, or remote API requests.
- **Local SQLite storage** running in WAL mode with foreign key constraints enabled.
- **Hardened Android defaults.** `android.allowBackup` is set to `false` so unencrypted financial data is not uploaded to cloud backups, and legacy external storage permissions are blocked.
- **Validated JSON backup & restore.** Restoring validates schema version, foreign keys, active wallet/category counts, and color values before running an atomic SQLite transaction (full rollback on failure), then deletes the temporary cache file.
- **Spreadsheet-safe CSV export.** Generates RFC 4180 CSV for Excel and Google Sheets with leading formula characters neutralized.

---

## Getting started

### Prerequisites
- [Node.js](https://nodejs.org/) 20+ (Node 24+ recommended for SQLite integration tests via `node:sqlite`)
- An Android device with **Expo Go**, or a local Android/iOS environment

### Run locally

```bash
# 1. Clone the repository
git clone https://github.com/Hatzlingr/pixel_pocket.git
cd pixel_pocket

# 2. Install dependencies
npm install

# 3. Run typecheck and tests (domain + SQLite integration)
npm run typecheck
npm test

# 4. Start the Expo dev server (or run `npm run web` for a browser preview)
npx expo start
```

### Build an Android APK

```bash
npx eas-cli@latest build -p android --profile preview
```

If you fork this repository, remove `extra.eas.projectId` in `app.json` and run `npx eas-cli@latest init` to link your own Expo account before building.

---

## Project structure

Built with Expo SDK 58, React Native 0.88, TypeScript 6, `expo-sqlite`, `react-native-svg`, and Jest.

```text
src/
├── domain/      # Pure TypeScript business logic (accounting, cycles, streaks, backup, formatting)
├── db/          # Local SQLite migrations, seed data, repository, and web preview adapter
├── state/       # AppStore context with isolated popup state
├── hooks/       # Shared hooks (midnight date refresh, keyboard-aware sheets, reduce motion)
├── theme/       # Dark RPG & Retro Cream palettes, typography, and 24x24 pixel SVG icon paths
├── components/  # Pixel UI primitives, numpad, pager-safe horizontal scroll, pickers, popups
├── screens/     # RecordScreen, HistoryScreen, SummaryScreen, SettingsModal
└── services/    # Local haptics/8-bit audio feedback and offline file import/export
```

---

## Contributing

Bug reports, test coverage, and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a PR.

## Notes

The maintainer directed product design, UX choices, accounting rules, and on-device Android testing while using AI coding tools to write and refactor the codebase.

## License

Released under the [MIT License](LICENSE).
