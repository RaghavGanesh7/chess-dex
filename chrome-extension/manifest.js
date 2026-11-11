import { readFileSync } from "node:fs";
const packageJson = JSON.parse(readFileSync("./package.json", "utf8"));
/**
 * ChessDex only ever touches Chess.com and Lichess:
 * - content scripts run on those two sites and nowhere else;
 * - host permissions cover the two sites and Chess.com's public data API;
 * - `storage` keeps settings and the Dex in the browser;
 * - `sidePanel` shows the full scouting report next to the game.
 */
const manifest = {
    manifest_version: 3,
    default_locale: "en",
    name: "__MSG_extensionName__",
    description: "__MSG_extensionDescription__",
    version: packageJson.version,
    minimum_chrome_version: "116",
    content_security_policy: {
        // 'wasm-unsafe-eval' lets the bundled Stockfish review finished games.
        extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'",
    },
    permissions: ["storage", "sidePanel"],
    host_permissions: [
        "https://www.chess.com/*",
        "https://api.chess.com/*",
        "https://lichess.org/*",
    ],
    background: {
        service_worker: "background.js",
        type: "module",
    },
    action: {
        default_popup: "app/popup.html",
        default_icon: "icon-34.png",
        default_title: "ChessDex",
    },
    side_panel: {
        default_path: "app/panel.html",
    },
    icons: {
        "128": "icon-128.png",
    },
    commands: {
        "toggle-card": {
            suggested_key: { default: "Alt+Shift+D" },
            description: "Show or hide the ChessDex card",
        },
    },
    content_scripts: [
        {
            matches: ["https://www.chess.com/*"],
            js: ["content/chess.iife.js"],
            run_at: "document_idle",
        },
        {
            matches: ["https://lichess.org/*"],
            js: ["content/lichess.iife.js"],
            run_at: "document_idle",
        },
    ],
};
export default manifest;
