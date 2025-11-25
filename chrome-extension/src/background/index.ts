import 'webextension-polyfill';
import { exampleThemeStorage } from '@extension/storage';

exampleThemeStorage.get().then((theme) => {
});



// Track which tabs have already triggered the side panel
const triggeredTabs = new Set<number>();
// Listen for tab updates to detect navigation to chess.com
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  // Check if the tab has finished loading and is on chess.com
  if (changeInfo.status === 'complete' && tab.url?.includes('chess.com')) {
    triggeredTabs.add(tabId);
    await chrome.sidePanel.setOptions({
      tabId,
      path: 'side-panel/index.html',
      enabled: true,
    });
  }
});

// Clean up the triggered tabs set when tabs are closed
chrome.tabs.onRemoved.addListener(async (tabId) => {
  if (triggeredTabs.has(tabId)) {
    triggeredTabs.delete(tabId);

    // Check if there are any other tabs still on chess.com
    const allTabs = await chrome.tabs.query({});
    const hasChessComTab = allTabs.some((t) => t.url?.includes('chess.com'));

    // Only clear the opponent data if no chess.com tabs remain
    if (!hasChessComTab) {
      chrome.storage.local.remove('currentOpponent');

    }
  }
});

// Also clean up when tabs are navigated away from chess.com
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (
    changeInfo.status === 'complete' &&
    tab.url &&
    !tab.url.includes('chess.com') &&
    triggeredTabs.has(tabId)
  ) {
    triggeredTabs.delete(tabId);

    // Check if there are any other tabs still on chess.com
    const activeTab = await chrome.tabs.query({
      active: true,
      lastFocusedWindow: true,
    });

    return activeTab[0]?.url?.includes('chess.com');
  }
  return false;
});
