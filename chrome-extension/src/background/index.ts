import 'webextension-polyfill';

const triggeredTabs = new Set<number>();

// Listen for tab updates to detect navigation to chess.com or lichess.org
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (
    changeInfo.status === 'complete' &&
    tab.url &&
    (tab.url.includes('chess.com') || tab.url.includes('lichess.org'))
  ) {
    triggeredTabs.add(tabId);
    if (chrome.sidePanel && typeof chrome.sidePanel.setOptions === 'function') {
      try {
        await chrome.sidePanel.setOptions({
          tabId,
          path: 'side-panel/index.html',
          enabled: true,
        });
      } catch (err) {
        console.debug('[ChessDex] sidePanel setOptions not supported:', err);
      }
    }
  }
});

// Clean up triggered tabs set when tabs are closed
chrome.tabs.onRemoved.addListener(async (tabId) => {
  if (triggeredTabs.has(tabId)) {
    triggeredTabs.delete(tabId);

    const allTabs = await chrome.tabs.query({});
    const hasSupportedTab = allTabs.some(
      (t) => t.url?.includes('chess.com') || t.url?.includes('lichess.org')
    );

    if (!hasSupportedTab) {
      void chrome.storage.local.remove('currentOpponent');
    }
  }
});

// Clean up when tabs are navigated away from supported sites
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (
    changeInfo.status === 'complete' &&
    tab.url &&
    !tab.url.includes('chess.com') &&
    !tab.url.includes('lichess.org') &&
    triggeredTabs.has(tabId)
  ) {
    triggeredTabs.delete(tabId);
  }
});
