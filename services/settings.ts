import { DEFAULT_SETTINGS } from "./types";
import type { Platform, Settings } from "./types";

const KEY = "settings";
const ME_KEY = "me";

export type MyUsernames = Partial<Record<Platform, string>>;

export const mergeSettings = (
  stored: Partial<Settings> | undefined,
): Settings => ({
  ...DEFAULT_SETTINGS,
  ...(stored ?? {}),
  chips: { ...DEFAULT_SETTINGS.chips, ...(stored?.chips ?? {}) },
});

export const getSettings = async (): Promise<Settings> => {
  const stored = await chrome.storage.local.get(KEY);
  return mergeSettings(stored[KEY] as Partial<Settings> | undefined);
};

export const saveSettings = async (
  patch: Partial<Settings>,
): Promise<Settings> => {
  const next = mergeSettings({ ...(await getSettings()), ...patch });
  await chrome.storage.local.set({ [KEY]: next });
  return next;
};

export const onSettingsChanged = (
  listener: (settings: Settings) => void,
): (() => void) => {
  const handler = (
    changes: Record<string, chrome.storage.StorageChange>,
    area: string,
  ) => {
    if (area === "local" && changes[KEY])
      listener(mergeSettings(changes[KEY].newValue as Partial<Settings>));
  };
  chrome.storage.onChanged.addListener(handler);
  return () => chrome.storage.onChanged.removeListener(handler);
};

export const getMe = async (): Promise<MyUsernames> => {
  const stored = await chrome.storage.local.get(ME_KEY);
  return (stored[ME_KEY] as MyUsernames | undefined) ?? {};
};

export const setMe = async (
  platform: Platform,
  username: string | null,
): Promise<MyUsernames> => {
  const me = await getMe();
  if (username && username.trim()) me[platform] = username.trim();
  else delete me[platform];
  await chrome.storage.local.set({ [ME_KEY]: me });
  return me;
};
