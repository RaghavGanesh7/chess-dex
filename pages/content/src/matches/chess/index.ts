import { fetchChessComPlayer } from '@src/chess-service';

console.log('[ChessDex] Chess.com content script loaded');

// Function to extract username from the page
function getOpponentUsername(): string | null {
  // Try to find the username element
  const usernameElement = document.querySelector(
    '[data-test-element="user-tagline-username"]'
  );

  if (usernameElement) {
    const username = usernameElement.textContent?.trim();
    console.log('[ChessDex] Found opponent username:', username);
    return username || null;
  }

  // Alternative selectors for chess.com
  const alternativeSelectors = [
    '.user-tagline-username',
    '.user-username-component',
    '[class*="user-tagline-username"]',
  ];

  for (const selector of alternativeSelectors) {
    const element = document.querySelector(selector);
    if (element) {
      const username = element.textContent?.trim();
      console.log(
        '[ChessDex] Found opponent username (alternative):',
        username
      );
      return username || null;
    }
  }

  console.log('[ChessDex] Username element not found');
  return null;
}

// Function to detect when a game starts
function onGameStart(): void {
  console.log('[ChessDex] Game started! Fetching opponent data...');

  const username = getOpponentUsername();

  if (username) {
    // Fetch user information from Chess.com API
    void fetchChessComPlayer(username)
      .then((data) => {
        console.log('[ChessDex] Player data received:', data);
        // Store the data or send it to the extension popup
        chrome.storage.local.set({
          currentOpponent: {
            username,
            data,
            timestamp: Date.now(),
          },
        });
      })
      .catch((error) => {
        console.error('[ChessDex] Error fetching player data:', error);
      });
  } else {
    console.warn('[ChessDex] Could not find opponent username');
  }
}

// Observer to detect when a game starts on chess.com
function setupGameObserver(): void {
  // Check if we're on a game page
  const isGamePage = (): boolean =>
    window.location.pathname.includes('/game/') ||
    window.location.pathname.includes('/play/') ||
    document.querySelector('.board') !== null;

  // Use MutationObserver to detect when game board appears
  const observer = new MutationObserver(() => {
    if (isGamePage()) {
      // Wait a bit for the DOM to fully load
      setTimeout(() => {
        onGameStart();
      }, 1000);
      // Disconnect after first detection to avoid multiple calls
      observer.disconnect();
    }
  });

  // Start observing
  observer.observe(document.body, {
    childList: true,
    subtree: true,
  });

  // Also check immediately in case the page is already loaded
  if (isGamePage()) {
    setTimeout(() => {
      onGameStart();
    }, 1000);
  }
}

// Listen for URL changes (for single-page app navigation)
let lastUrl = location.href;
new MutationObserver(() => {
  const currentUrl = location.href;
  if (currentUrl !== lastUrl) {
    lastUrl = currentUrl;
    console.log('[ChessDex] URL changed:', currentUrl);
    setupGameObserver();
  }
}).observe(document.body, { childList: true, subtree: true });

// Initialize on page load
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupGameObserver);
} else {
  setupGameObserver();
}
