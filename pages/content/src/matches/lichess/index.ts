import { fetchLichessPlayer } from '../../../../../services/lichessApiService';
import { analyzeGames } from '../../../../../services/pgnAnalysisService';

function extractCleanLichessUsername(el: Element | null): string | null {
  if (!el) return null;

  // 1. Try to extract username directly from href attribute (e.g. /@/username or /user/username)
  const href = el.getAttribute('href');
  if (href) {
    const match = href.match(/\/@\/([A-Za-z0-9_-]+)/) || href.match(/\/user\/([A-Za-z0-9_-]+)/);
    if (match && match[1]) {
      return match[1];
    }
  }

  // 2. Clean textContent by stripping titles (GM, IM, FM, WGM, WIM, CM, NM, BOT) and ratings
  let text = el.textContent?.trim() || '';
  if (!text) return null;

  text = text.replace(/^(GM|IM|FM|WGM|WIM|CM|NM|BOT)\s+/i, '');
  text = text.replace(/\s*\(\d+\).*/, '').replace(/\s+\d+$/, '').trim();

  if (
    !text ||
    text.toLowerCase().startsWith('stockfish') ||
    text.toLowerCase().includes('anonymous')
  ) {
    return null;
  }

  return text;
}

// Function to extract logged-in user's username on Lichess
function getMyLichessUsername(): string | null {
  const bottomUserLink =
    document.querySelector('.ruser-bottom a.user-link') ||
    document.querySelector('.ruser-bottom .user-link');
  if (bottomUserLink) {
    const extracted = extractCleanLichessUsername(bottomUserLink);
    if (extracted) return extracted;
  }

  const headerUser =
    document.querySelector('#user_tag') || document.querySelector('.user-link.text');
  if (headerUser) {
    const extracted = extractCleanLichessUsername(headerUser);
    if (extracted) return extracted;
  }

  return null;
}

// Function to extract opponent username on Lichess
function getOpponentLichessUsername(): string | null {
  const topUserLink =
    document.querySelector('.ruser-top a.user-link') ||
    document.querySelector('.ruser-top .user-link');
  if (topUserLink) {
    const extracted = extractCleanLichessUsername(topUserLink);
    if (extracted) return extracted;
  }

  const altSelectors = [
    '.ruser-top a',
    '.game__meta a.user-link',
    'a.user-link[href*="/@/"]',
  ];

  for (const selector of altSelectors) {
    const els = document.querySelectorAll(selector);
    for (const el of Array.from(els)) {
      const extracted = extractCleanLichessUsername(el);
      if (extracted) return extracted;
    }
  }

  return null;
}

function onLichessGameStart(): void {
  const username = getOpponentLichessUsername();

  if (username) {
    void fetchLichessPlayer(username)
      .then((data) => {
        const analysis = data.recentGames
          ? analyzeGames(data.recentGames, username)
          : null;

        const myUsername = getMyLichessUsername();
        try {
          chrome.storage.local.set({
            currentOpponent: {
              username,
              data,
              analysis,
              platform: 'lichess',
              timestamp: Date.now(),
            },
            myUsername,
            platform: 'lichess',
          });
          console.debug('[ChessDex] Lichess opponent data stored for:', username);
        } catch (error) {
          if (
            error instanceof Error &&
            error.message.includes('Extension context invalidated')
          ) {
            console.debug('[ChessDex] Extension context invalidated');
          } else {
            console.error('[ChessDex] Failed to save Lichess data:', error);
          }
        }
      })
      .catch((err) => {
        console.error('[ChessDex] Error fetching Lichess player data:', err);
      });
  }
}

let lastLichessPathname = location.pathname;

function checkLichessGameChange(): void {
  const currentPath = location.pathname;
  if (currentPath !== lastLichessPathname) {
    lastLichessPathname = currentPath;
    onLichessGameStart();
  }
}

// Initialize Lichess match observer
console.debug('[ChessDex] 🚀 Lichess content script loaded!');

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    onLichessGameStart();
  });
} else {
  onLichessGameStart();
}

window.addEventListener('popstate', checkLichessGameChange);
setInterval(checkLichessGameChange, 1000);
