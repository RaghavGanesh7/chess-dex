# ChessDex

ChessDex is a Chrome extension that acts as a real-time analytics companion for live chess games on Chess.com and Lichess. When playing or observing a live match, ChessDex detects current game details, opponent statistics, opening classifications, and Stockfish engine evaluation insights via an integrated popup and background service workers.

---

## Key Features

- **Opponent Analytics**: Automatic username detection and public stat summaries using official platform APIs.
- **Engine Evaluation**: Integrated Stockfish 17.1 WebAssembly engine providing evaluation metrics and move insights.
- **Opening Identification**: ECO-based opening detection with direct links to theory databases.
- **Visual Analytics**: Interactive win progress visualization, evaluation graphs, and grandmaster profile match-ups.
- **Multi-Threaded Calculation**: Offloaded background computations using dedicated Web Worker pools.
- **Cross-Platform Support**: Injected content scripts designed for both Chess.com and Lichess.
- **Customization**: Built-in glassmorphism theme system with customizable UI themes and localization options.

---

## Tech Stack

- **Core**: React 19, TypeScript, Tailwind CSS
- **Build System**: Vite, Turborepo, pnpm
- **Engine**: Stockfish 17.1 (Lite WebAssembly)
- **State & Storage**: Chrome Storage API wrapper (`@extension/storage`)
- **Internationalization**: Built-in i18n support (`@extension/i18n`)

---

## Project Structure

```text
chessDex/
├── chrome-extension/         # Extension manifest, background service worker, static assets
├── pages/                    # Extension UI entry points
│   ├── popup/                # Extension popup interface and components
│   ├── options/              # Extension configuration page
│   ├── side-panel/           # Chrome side-panel interface
│   ├── new-tab/              # New tab override interface
│   ├── devtools/             # Custom DevTools entry point
│   └── content/              # Injected content scripts for Chess.com and Lichess
├── packages/                 # Monorepo shared packages
│   ├── dev-utils/            # Build and development utilities
│   ├── env/                  # Environment variable handling
│   ├── hmr/                  # Hot module replacement utilities
│   ├── i18n/                 # Internationalization helpers
│   ├── module-manager/       # Internal module management
│   ├── shared/               # Shared utilities, types, and constants
│   ├── storage/              # Typed Chrome storage wrapper
│   ├── ui/                   # Shared UI component library
│   ├── vite-config/          # Shared Vite configuration presets
│   └── zipper/               # Automated ZIP build packager
├── services/                 # Business logic and external API services
│   ├── apiService.ts         # Chess.com published API integrations
│   ├── dbService.ts          # Local storage and state persistence
│   ├── engineAnalysisService.ts # Stockfish engine integration logic
│   ├── lichessApiService.ts # Lichess API integrations
│   ├── pgnAnalysisService.ts # PGN parsing and move analysis
│   └── workerPool.ts         # Multi-threaded Web Worker pool manager
└── dist/                     # Extension build output directory
```

---

## Getting Started

### Prerequisites

- Node.js >= 22.15.1
- pnpm >= 10.11.0

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/RaghavGanesh7/chess-dex.git
   cd chessDex
   ```

2. Install dependencies:
   ```bash
   pnpm install
   ```

### Development

Run the development server with Hot Module Replacement (HMR):

```bash
pnpm dev
```

To run in Firefox mode:

```bash
pnpm dev:firefox
```

### Loading the Extension in Chrome

1. Build the development version (`pnpm dev`) or production version (`pnpm build`).
2. Open Chrome and navigate to `chrome://extensions`.
3. Enable **Developer mode** using the toggle switch in the top right.
4. Click **Load unpacked** and select the `dist` directory in the repository root.

---

## Scripts & Commands

- `pnpm dev`: Start the development server for Chrome.
- `pnpm build`: Build the extension for production release.
- `pnpm zip`: Build production output and package it into a `.zip` artifact under `dist-zip/`.
- `pnpm type-check`: Run TypeScript type checking across all monorepo packages.
- `pnpm lint`: Run ESLint analysis across workspace files.
- `pnpm format`: Format files using Prettier.

---

## License

MIT License. See [LICENSE](LICENSE) for details.
