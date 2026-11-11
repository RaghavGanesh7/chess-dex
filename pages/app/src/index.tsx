import "@src/index.css";
import { DexPage } from "@src/views/DexPage";
import { Panel } from "@src/views/Panel";
import { Popup } from "@src/views/Popup";
import { Welcome } from "@src/views/Welcome";
import { createRoot } from "react-dom/client";

const views = {
  popup: Popup,
  panel: Panel,
  dex: DexPage,
  welcome: Welcome,
} as const;

const container = document.querySelector("#app-container");
if (!container) throw new Error("Cannot find #app-container");

const View =
  views[(document.body.dataset.view ?? "panel") as keyof typeof views] ?? Panel;
createRoot(container).render(<View />);
