import { getAllEntries, onDexChanged } from "../../../services/dex";
import {
  getMe,
  getSettings,
  onSettingsChanged,
  saveSettings,
  setMe,
} from "../../../services/settings";
import { DEFAULT_SETTINGS } from "../../../services/types";
import { useCallback, useEffect, useState } from "react";
import type { MyUsernames } from "../../../services/settings";
import type {
  CurrentScout,
  DexEntry,
  Platform,
  ScoutRequest,
  ScoutResponse,
  Settings,
} from "../../../services/types";

export const useSettings = (): [
  Settings,
  (patch: Partial<Settings>) => void,
  boolean,
] => {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    void getSettings().then((stored) => {
      setSettings(stored);
      setLoaded(true);
    });
    return onSettingsChanged(setSettings);
  }, []);

  // The chosen theme applies to every ChessDex page.
  useEffect(() => {
    if (settings.theme === "auto")
      delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = settings.theme;
  }, [settings.theme]);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((current) => ({ ...current, ...patch }));
    void saveSettings(patch);
  }, []);

  return [settings, update, loaded];
};

export const useMe = (): [
  MyUsernames,
  (platform: Platform, username: string) => void,
] => {
  const [me, setMeState] = useState<MyUsernames>({});

  useEffect(() => {
    void getMe().then(setMeState);
    const handler = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string,
    ) => {
      if (area === "local" && changes.me)
        setMeState((changes.me.newValue as MyUsernames) ?? {});
    };
    chrome.storage.onChanged.addListener(handler);
    return () => chrome.storage.onChanged.removeListener(handler);
  }, []);

  const update = useCallback((platform: Platform, username: string) => {
    void setMe(platform, username).then(setMeState);
  }, []);

  return [me, update];
};

/** A value kept in chrome.storage.session by the background worker. */
export const useSessionValue = <T>(key: string): T | null => {
  const [value, setValue] = useState<T | null>(null);

  useEffect(() => {
    void chrome.storage.session
      .get(key)
      .then((stored) => setValue((stored[key] as T) ?? null));
    const handler = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string,
    ) => {
      if (area === "session" && changes[key])
        setValue((changes[key].newValue as T) ?? null);
    };
    chrome.storage.onChanged.addListener(handler);
    return () => chrome.storage.onChanged.removeListener(handler);
  }, [key]);

  return value;
};

export const useCurrentScout = (): CurrentScout | null =>
  useSessionValue<CurrentScout>("currentScout");

export const useDex = (): { entries: DexEntry[]; loaded: boolean } => {
  const [entries, setEntries] = useState<DexEntry[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const load = () =>
      void getAllEntries()
        .then((all) => setEntries(all))
        .catch(() => setEntries([]))
        .finally(() => setLoaded(true));
    load();
    return onDexChanged(load);
  }, []);

  return { entries, loaded };
};

/** Looks a player up by hand. The result arrives through useCurrentScout. */
export const scoutPlayer = (
  platform: Platform,
  username: string,
  force = false,
): Promise<ScoutResponse> => {
  const request: ScoutRequest = {
    type: "scout",
    platform,
    username,
    spectating: true,
    force,
  };
  return chrome.runtime.sendMessage(request) as Promise<ScoutResponse>;
};
