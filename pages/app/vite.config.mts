import { resolve } from "node:path";
import { withPageConfig } from "@extension/vite-config";

const rootDir = resolve(import.meta.dirname);
const srcDir = resolve(rootDir, "src");

export default withPageConfig({
  resolve: {
    alias: {
      "@src": srcDir,
    },
  },
  publicDir: resolve(rootDir, "public"),
  build: {
    outDir: resolve(rootDir, "..", "..", "dist", "app"),
    rollupOptions: {
      input: {
        popup: resolve(rootDir, "popup.html"),
        panel: resolve(rootDir, "panel.html"),
        dex: resolve(rootDir, "dex.html"),
        welcome: resolve(rootDir, "welcome.html"),
      },
    },
  },
});
