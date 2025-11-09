import "@src/Popup.css";
import { t } from "@extension/i18n";
import {
  PROJECT_URL_OBJECT,
  useStorage,
  withErrorBoundary,
  withSuspense,
} from "@extension/shared";
import { exampleThemeStorage } from "@extension/storage";
import { cn, ErrorDisplay, LoadingSpinner, ToggleButton } from "@extension/ui";

const Popup = () => {
  const { isLight } = useStorage(exampleThemeStorage);
  const logo = isLight
    ? "popup/logo_vertical.svg"
    : "popup/logo_vertical_dark.svg";

  const goGithubSite = () => chrome.tabs.create(PROJECT_URL_OBJECT);

  const openChessCom = () => {
    chrome.tabs.create({ url: "https://www.chess.com" });
  };

  return (
    <div className={cn("App", isLight ? "bg-slate-50" : "bg-gray-800")}>
      <header
        className={cn(
          "App-header",
          isLight ? "text-gray-900" : "text-gray-100",
        )}
      >
        <button onClick={goGithubSite}>
          <img
            src={chrome.runtime.getURL(logo)}
            className="App-logo"
            alt="logo"
          />
        </button>
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">♟️ ChessDex</h1>
          <p className="text-sm mb-4">A Pokédex for Chess.com opponents</p>
        </div>
        <p className="text-sm text-center mb-4">
          Navigate to any Chess.com game to see your opponent&apos;s stats
          automatically!
        </p>
        <button
          className={cn(
            "mt-4 rounded px-4 py-2 font-bold shadow hover:scale-105 transition-transform",
            isLight ? "bg-green-500 text-white" : "bg-green-600 text-white",
          )}
          onClick={openChessCom}
        >
          Go to Chess.com
        </button>
        <ToggleButton>{t("toggleTheme")}</ToggleButton>
      </header>
    </div>
  );
};

export default withErrorBoundary(
  withSuspense(Popup, <LoadingSpinner />),
  ErrorDisplay,
);
