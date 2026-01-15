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
  console.log('[ChessDex] Attempting to extract opponent username...');

  // IMPORTANT: We need to get the username from the TOP player container (opponent)
  // NOT the bottom player container (current player)
  const topPlayerContainer = document.getElementById('board-layout-player-top');

  if (!topPlayerContainer) {
    console.warn(
      '[ChessDex] ❌ Could not find top player container (#board-layout-player-top)'
    );
    return null;
  }

  console.log('[ChessDex] ✅ Found top player container');

  // Try to find the username element WITHIN the top player container
  const usernameElement = topPlayerContainer.querySelector(
    '[data-test-element="user-tagline-username"]'
  );

  if (usernameElement) {
    const username = usernameElement.textContent?.trim();
    console.log(
      '[ChessDex] ✅ Found opponent username from top container:',
      username
    );
    return username || null;
  }

  // Alternative selectors within the top container
  console.log(
    '[ChessDex] Primary selector failed, trying alternative selectors in top container...'
  );
  const alternativeSelectors = [
    '.user-tagline-username',
    '.user-username-component',
    '[class*="user-tagline-username"]',
  ];

  for (const selector of alternativeSelectors) {
    const element = topPlayerContainer.querySelector(selector);
    if (element) {
      const username = element.textContent?.trim();
      console.log(
        '[ChessDex] ✅ Found opponent username via alternative selector:',
        selector,
        username
      );
      return username || null;
    }
  }

  console.warn(
    '[ChessDex] ❌ Failed to find opponent username in top container with any selector'
  );
  return null;
}

// Function to detect when a game starts
function onGameStart(): void {
  console.log('[ChessDex] 🎮 Game start detected!');

  const username = getOpponentUsername();

  if (username) {
    console.log('[ChessDex] ✅ Opponent username found:', username);
    // Fetch user information from Chess.com API
    console.log('[ChessDex] 📡 Fetching player data from Chess.com API...');
    void fetchChessComPlayer(username)
      .then((data) => {
        console.log('[ChessDex] ✅ Player data fetched successfully');
        console.log(
          '[ChessDex] 📊 Recent games count:',
          data.recentGames?.length || 0
        );

        // Analyze the games to get playstyle and opening stats
        const analysis = data.recentGames
          ? analyzeGames(data.recentGames, username)
          : null;
        if (analysis) {
          console.log('[ChessDex] 🎯 Analysis complete:', {
            playstyle: analysis.playstyle,
            mostPlayedOpening: analysis.mostPlayedOpening,
            totalGames: analysis.totalGames,
          });
        } else {
          console.warn(
            '[ChessDex] ⚠️ No analysis data available (no recent games)'
          );
        }

        // Store the data or send it to the extension popup
        const myUsername = getMyUsername();
        chrome.storage.local.set({
          currentOpponent: {
            username,
            data,
            analysis,
            timestamp: Date.now(),
          },
          myUsername,
        });
      })
      .catch((error) => {
        console.error('[ChessDex] Error fetching player data:', error);
      });
  } else {
    console.warn('[ChessDex] Could not find opponent username');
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
      console.log('[ChessDex] ⏭️ Skipping - already processed game:', currentGameId);
      return;
    }
    
    if (isGamePage()) {
      console.log('[ChessDex] 🎯 New game detected:', currentGameId);
      lastProcessedGameId = currentGameId;
      onGameStart();
    }
  }, 500);
}

// Observer to detect when a game starts on chess.com
function setupGameObserver(): void {
  // Prevent duplicate observers
  if (gameObserver) {
    console.log('[ChessDex] 👀 Game observer already active');
    return;
  }
  
  console.log('[ChessDex] 👀 Setting up game observer...');

  // Use MutationObserver to detect when game board appears
  gameObserver = new MutationObserver(() => {
    if (isGamePage()) {
      console.log('[ChessDex] 🎯 Game page detected via MutationObserver');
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
    console.log('[ChessDex] 🎯 Game page detected immediately');
    handleGameChange();
  } else {
    console.log('[ChessDex] ⏳ Not on game page yet, waiting...');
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
    console.log('[ChessDex] 🔄 URL changed (popstate):', currentPathname);
    handleGameChange();
  }
});

// Lightweight interval check for SPA navigation (runs every 1 second, very cheap)
setInterval(() => {
  const currentPathname = location.pathname;
  if (currentPathname !== lastPathname) {
    lastPathname = currentPathname;
    console.log('[ChessDex] 🔄 URL changed (interval check):', currentPathname);
    handleGameChange();
  }
}, 1000);

// Initialize on page load
console.log('[ChessDex] 🚀 ChessDex content script loaded!');
console.log('[ChessDex] 📍 Current URL:', window.location.href);
console.log('[ChessDex] 📄 Document state:', document.readyState);

if (document.readyState === 'loading') {
  console.log('[ChessDex] ⏳ Waiting for DOMContentLoaded...');
  document.addEventListener('DOMContentLoaded', () => {
    setupGameObserver();
  });
} else {
  console.log(
    '[ChessDex] ✅ DOM already loaded, setting up observer immediately'
  );
  setupGameObserver();
}

