import type { Platform } from "../../../services/types";

export const PLATFORM_LABEL: Record<Platform, string> = {
  chesscom: "Chess.com",
  lichess: "Lichess",
};

export const profileUrl = (platform: Platform, username: string): string =>
  platform === "lichess"
    ? `https://lichess.org/@/${encodeURIComponent(username)}`
    : `https://www.chess.com/member/${encodeURIComponent(username)}`;

/** Regional-indicator flag for a two-letter country code. */
export const flag = (country: string | undefined): string =>
  country && /^[A-Z]{2}$/.test(country)
    ? String.fromCodePoint(
        ...[...country].map((letter) => 0x1f1e6 + letter.charCodeAt(0) - 65),
      )
    : "";

export const timeAgo = (at: number, now = Date.now()): string => {
  const seconds = Math.max(0, Math.round((now - at) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Date(at).toLocaleDateString();
};

export const entryNumber = (entryNo: number): string =>
  `#${String(entryNo).padStart(3, "0")}`;

export const pct = (part: number, whole: number): number =>
  whole > 0 ? Math.round((part / whole) * 100) : 0;

export const openTab = (url: string): void => {
  void chrome.tabs.create({ url });
};

export const extensionPage = (file: string): string =>
  chrome.runtime.getURL(`app/${file}`);
