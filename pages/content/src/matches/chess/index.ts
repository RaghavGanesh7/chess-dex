import { fetchChessComPlayer } from '@src/chess-service';
import { injectStats, clearStats, shouldInjectStats } from './stats-injector';
import { analyzeGames } from '../../../../../services/pgnAnalysisService';

// Function to extract username from the page
function getOpponentUsername(): string | null {
  console.log('[ChessDex] Attempting to extract opponent username...');
  
  // IMPORTANT: We need to get the username from the TOP player container (opponent)
  // NOT the bottom player container (current player)
  const topPlayerContainer = document.getElementById('board-layout-player-top');
  
  if (!topPlayerContainer) {
    console.warn('[ChessDex] ❌ Could not find top player container (#board-layout-player-top)');
    return null;
  }
  
  console.log('[ChessDex] ✅ Found top player container');
  
  // Try to find the username element WITHIN the top player container
  const usernameElement = topPlayerContainer.querySelector(
    '[data-test-element="user-tagline-username"]'
  );

  if (usernameElement) {
    const username = usernameElement.textContent?.trim();
    console.log('[ChessDex] ✅ Found opponent username from top container:', username);
    return username || null;
  }

  // Alternative selectors within the top container
  console.log('[ChessDex] Primary selector failed, trying alternative selectors in top container...');
  const alternativeSelectors = [
    '.user-tagline-username',
    '.user-username-component',
    '[class*="user-tagline-username"]',
  ];

  for (const selector of alternativeSelectors) {
    const element = topPlayerContainer.querySelector(selector);
    if (element) {
      const username = element.textContent?.trim();
      console.log('[ChessDex] ✅ Found opponent username via alternative selector:', selector, username);
      return username || null;
    }
  }

  console.warn('[ChessDex] ❌ Failed to find opponent username in top container with any selector');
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
        console.log('[ChessDex] 📊 Recent games count:', data.recentGames?.length || 0);

        // Analyze the games to get playstyle and opening stats
        const analysis = data.recentGames ? analyzeGames(data.recentGames, username) : null;
        if (analysis) {
          console.log('[ChessDex] 🎯 Analysis complete:', {
            playstyle: analysis.playstyle,
            mostPlayedOpening: analysis.mostPlayedOpening,
            totalGames: analysis.totalGames
          });
        } else {
          console.warn('[ChessDex] ⚠️ No analysis data available (no recent games)');
        }

        // Store the data or send it to the extension popup
        chrome.storage.local.set({
          currentOpponent: {
            username,
            data,
            timestamp: Date.now(),
          },
        });

        // Inject stats into the page if we have analysis data
        if (analysis && shouldInjectStats(username)) {
          console.log('[ChessDex] 💉 Preparing to inject stats...');
          // Wait a bit for the DOM to stabilize
          setTimeout(() => {
            console.log('[ChessDex] 🚀 Injecting stats now!');
            injectStats(analysis);
          }, 500);
        } else if (!analysis) {
          console.warn('[ChessDex] ⚠️ No analysis data to inject');
        } else if (!shouldInjectStats(username)) {
          console.warn('[ChessDex] ⚠️ shouldInjectStats returned false for:', username);
        }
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
  console.log('[ChessDex] 👀 Setting up game observer...');
  
  // Clear any existing stats from previous games
  clearStats();

  // Check if we're on a game page
  const isGamePage = (): boolean =>
    window.location.pathname.includes('/game/') ||
    window.location.pathname.includes('/play/') ||
    document.querySelector('.board') !== null;

  // Use MutationObserver to detect when game board appears
  const observer = new MutationObserver(() => {
    if (isGamePage()) {
      console.log('[ChessDex] 🎯 Game page detected via MutationObserver');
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
    console.log('[ChessDex] 🎯 Game page detected immediately');
    setTimeout(() => {
      onGameStart();
    }, 1000);
  } else {
    console.log('[ChessDex] ⏳ Not on game page yet, waiting...');
  }
}

// Listen for URL changes (for single-page app navigation)
let lastUrl = location.href;
new MutationObserver(() => {
  const currentUrl = location.href;
  if (currentUrl !== lastUrl) {
    lastUrl = currentUrl;

    setupGameObserver();
  }
}).observe(document.body, { childList: true, subtree: true });

// Listen for storage changes to update stats in real-time
chrome.storage.onChanged.addListener((changes) => {
  if (changes.currentOpponent && changes.currentOpponent.newValue) {
    console.log('[ChessDex] 🔄 Storage update detected');
    const { username, data } = changes.currentOpponent.newValue;
    console.log('[ChessDex] 📦 Updated opponent data for:', username);
    
    // Analyze games and inject stats
    if (data.recentGames) {
      console.log('[ChessDex] 🔍 Re-analyzing games from storage update...');
      const analysis = analyzeGames(data.recentGames, username);
      
      if (shouldInjectStats(username)) {
        console.log('[ChessDex] 💉 Re-injecting stats from storage update...');
        setTimeout(() => {
          injectStats(analysis);
        }, 300);
      }
    }
  }
});

// Initialize on page load
console.log('[ChessDex] 🚀 ChessDex content script loaded!');
console.log('[ChessDex] 📍 Current URL:', window.location.href);
console.log('[ChessDex] 📄 Document state:', document.readyState);

if (document.readyState === 'loading') {
  console.log('[ChessDex] ⏳ Waiting for DOMContentLoaded...');
  document.addEventListener('DOMContentLoaded', setupGameObserver);
} else {
  console.log('[ChessDex] ✅ DOM already loaded, setting up observer immediately');
  setupGameObserver();
}
