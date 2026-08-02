import { analyzeGames } from '../../../../../services/pgnAnalysisService';
import { fetchChessComPlayer } from '@src/chess-service';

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
  const topPlayerContainer = document.getElementById('board-layout-player-top');

  if (!topPlayerContainer) {
    return null;
  }

  const usernameElement = topPlayerContainer.querySelector(
    '[data-test-element="user-tagline-username"]'
  );

  if (usernameElement) {
    const username = usernameElement.textContent?.trim();
    return username || null;
  }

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
    void fetchChessComPlayer(username)
      .then((data) => {
        const analysis = data.recentGames
          ? analyzeGames(data.recentGames, username)
          : null;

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
        console.error('[ChessDex] Error fetching Chess.com player:', error);
      });
  }
}

// Track the last processed game to avoid re-processing
let lastProcessedGameId: string | null = null;
let gameObserver: MutationObserver | null = null;
let processingTimeout: ReturnType<typeof setTimeout> | null = null;

// Extract the game identifier from URL (ignoring move numbers and other query params)
function getGameIdFromUrl(): string | null {
  const pathname = window.location.pathname;

  const gameMatch = pathname.match(/\/game\/(?:live|daily)\/(\d+)/);
  if (gameMatch) {
    return gameMatch[1];
  }

  const playMatch = pathname.match(/\/play\/(?:online|computer)/);
  if (playMatch) {
    return `play-${pathname}`;
  }

  return null;
}

function isGamePage(): boolean {
  return (
    window.location.pathname.includes('/game/') ||
    window.location.pathname.includes('/play/') ||
    document.querySelector('.board') !== null
  );
}

function handleGameChange(): void {
  if (processingTimeout) {
    clearTimeout(processingTimeout);
  }

  processingTimeout = setTimeout(() => {
    const currentGameId = getGameIdFromUrl();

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

function setupGameObserver(): void {
  if (gameObserver) {
    console.debug('[ChessDex] 👀 Game observer already active');
    return;
  }

  console.debug('[ChessDex] 👀 Setting up game observer...');

  gameObserver = new MutationObserver(() => {
    if (isGamePage()) {
      console.debug('[ChessDex] 🎯 Game page detected via MutationObserver');
      handleGameChange();
      gameObserver?.disconnect();
      gameObserver = null;
    }
  });

  gameObserver.observe(document.body, {
    childList: true,
    subtree: true,
  });

  if (isGamePage()) {
    console.debug('[ChessDex] 🎯 Game page detected immediately');
    handleGameChange();
  } else {
    console.debug('[ChessDex] ⏳ Not on game page yet, waiting...');
  }
}

let lastPathname = location.pathname;

window.addEventListener('popstate', () => {
  const currentPathname = location.pathname;
  if (currentPathname !== lastPathname) {
    lastPathname = currentPathname;
    handleGameChange();
  }
});

setInterval(() => {
  const currentPathname = location.pathname;
  if (currentPathname !== lastPathname) {
    lastPathname = currentPathname;
    handleGameChange();
  }
}, 1000);

console.debug('[ChessDex] 🚀 ChessDex content script loaded!');

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    setupGameObserver();
  });
} else {
  setupGameObserver();
}
