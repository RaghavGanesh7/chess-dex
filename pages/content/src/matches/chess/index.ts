import { fetchChessComPlayer } from '@src/chess-service';
import { analyzeGames } from '../../../../../services/pgnAnalysisService';

// Function to extract logged-in user's username (bottom player)
function getMyUsername(): string | null {
  const bottomPlayerContainer = document.getElementById(
    'board-layout-player-bottom'
  );

  if (!bottomPlayerContainer) {
    return null;
  }

  const usernameElement = bottomPlayerContainer.querySelector(
    '[data-test-element="user-tagline-username"]'
  );

  if (usernameElement) {
    return usernameElement.textContent?.trim() || null;
  }

  const alternativeSelectors = [
    '.user-tagline-username',
    '.user-username-component',
    '[class*="user-tagline-username"]',
  ];

  for (const selector of alternativeSelectors) {
    const element = bottomPlayerContainer.querySelector(selector);
    if (element) {
      return element.textContent?.trim() || null;
    }
  }

  return null;
}

// Function to extract opponent username from the page
function getOpponentUsername(): string | null {


  // IMPORTANT: We need to get the username from the TOP player container (opponent)
  // NOT the bottom player container (current player)
  const topPlayerContainer = document.getElementById('board-layout-player-top');

  if (!topPlayerContainer) {

    return null;
  }



  // Try to find the username element WITHIN the top player container
  const usernameElement = topPlayerContainer.querySelector(
    '[data-test-element="user-tagline-username"]'
  );

  if (usernameElement) {
    const username = usernameElement.textContent?.trim();

    return username || null;
  }

  // Alternative selectors within the top container

  const alternativeSelectors = [
    '.user-tagline-username',
    '.user-username-component',
    '[class*="user-tagline-username"]',
  ];

  for (const selector of alternativeSelectors) {
    const element = topPlayerContainer.querySelector(selector);
    if (element) {
      const username = element.textContent?.trim();

      return username || null;
    }
  }


  return null;
}

// Function to detect when a game starts
function onGameStart(): void {


  const username = getOpponentUsername();

  if (username) {

    // Fetch user information from Chess.com API

    void fetchChessComPlayer(username)
      .then((data) => {



        // Analyze the games to get playstyle and opening stats
        const analysis = data.recentGames
          ? analyzeGames(data.recentGames, username)
          : null;
        if (analysis) {

        } else {

        }

        // Store the data or send it to the extension popup
        const myUsername = getMyUsername();
        try {
          chrome.storage.local.set({
            currentOpponent: {
              username,
              data,
              analysis,
              timestamp: Date.now(),
            },
            myUsername,
          });
        } catch (error) {
          // Ignore context invalidation errors (happens when extension is reloaded/updated)
          if (
            error instanceof Error &&
            error.message.includes('Extension context invalidated')
          ) {
            console.debug(
              '[ChessDex] Extension context invalidated (reload required)'
            );
          } else {
            console.error('[ChessDex] Failed to save data:', error);
          }
        }
      })
      .catch((error) => {

      });
  } else {

  }
}

// Track the last processed game to avoid re-processing
let lastProcessedGameId: string | null = null;
let gameObserver: MutationObserver | null = null;
let processingTimeout: ReturnType<typeof setTimeout> | null = null;

// Extract the game identifier from URL (ignoring move numbers and other query params)
function getGameIdFromUrl(): string | null {
  const pathname = window.location.pathname;
  
  // Match patterns like /game/live/123456 or /analysis/game/live/123456
  const gameMatch = pathname.match(/\/game\/(?:live|daily)\/(\d+)/);
  if (gameMatch) {
    return gameMatch[1];
  }
  
  // Match /play/... patterns (live games)
  const playMatch = pathname.match(/\/play\/(?:online|computer)/);
  if (playMatch) {
    // For live play, use a combination of pathname to identify the session
    return `play-${pathname}`;
  }
  
  return null;
}

// Check if we're on a game page
function isGamePage(): boolean {
  return (
    window.location.pathname.includes('/game/') ||
    window.location.pathname.includes('/play/') ||
    document.querySelector('.board') !== null
  );
}

// Debounced game start handler
function handleGameChange(): void {
  // Clear any pending timeout
  if (processingTimeout) {
    clearTimeout(processingTimeout);
  }
  
  // Debounce: wait 500ms before processing to avoid rapid-fire calls
  processingTimeout = setTimeout(() => {
    const currentGameId = getGameIdFromUrl();
    
    // Skip if we've already processed this game
    if (currentGameId && currentGameId === lastProcessedGameId) {
      console.debug('[ChessDex] ⏭️ Skipping - already processed game:', currentGameId);
      return;
    }
    
    if (isGamePage()) {
      console.debug('[ChessDex] 🎯 New game detected:', currentGameId);
      lastProcessedGameId = currentGameId;
      onGameStart();
    }
  }, 500);
}

// Observer to detect when a game starts on chess.com
function setupGameObserver(): void {
  // Prevent duplicate observers
  if (gameObserver) {
    console.debug('[ChessDex] 👀 Game observer already active');
    return;
  }
  
  console.debug('[ChessDex] 👀 Setting up game observer...');

  // Use MutationObserver to detect when game board appears
  gameObserver = new MutationObserver(() => {
    if (isGamePage()) {
      console.debug('[ChessDex] 🎯 Game page detected via MutationObserver');
      handleGameChange();
      // Disconnect after first detection to avoid multiple calls
      gameObserver?.disconnect();
      gameObserver = null;
    }
  });

  // Start observing
  gameObserver.observe(document.body, {
    childList: true,
    subtree: true,
  });

  // Also check immediately in case the page is already loaded
  if (isGamePage()) {
    console.debug('[ChessDex] 🎯 Game page detected immediately');
    handleGameChange();
  } else {
    console.debug('[ChessDex] ⏳ Not on game page yet, waiting...');
  }
}

// Listen for URL changes using popstate and a lightweight interval check
// This avoids the expensive MutationObserver on the entire DOM
let lastPathname = location.pathname;

// Handle browser navigation (back/forward)
window.addEventListener('popstate', () => {
  const currentPathname = location.pathname;
  if (currentPathname !== lastPathname) {
    lastPathname = currentPathname;

    handleGameChange();
  }
});

// Lightweight interval check for SPA navigation (runs every 1 second, very cheap)
setInterval(() => {
  const currentPathname = location.pathname;
  if (currentPathname !== lastPathname) {
    lastPathname = currentPathname;

    handleGameChange();
  }
}, 1000);

// Initialize on page load
console.debug('[ChessDex] 🚀 ChessDex content script loaded!');



if (document.readyState === 'loading') {
  console.debug('[ChessDex] ⏳ Waiting for DOMContentLoaded...');
  document.addEventListener('DOMContentLoaded', () => {
    setupGameObserver();
  });
} else {
    console.debug(
    '[ChessDex] ✅ DOM already loaded, setting up observer immediately'
  );
  setupGameObserver();
}

