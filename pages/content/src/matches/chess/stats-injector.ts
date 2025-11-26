import { PlayerAnalysis } from '../../../../../services/pgnAnalysisService';

// CSS class names for our custom stats badges
const STATS_CONTAINER_CLASS = 'chessdex-stats-container';
const STAT_BADGE_CLASS = 'chessdex-stat-badge';
const BADGE_PLAYSTYLE_CLASS = 'chessdex-badge-playstyle';
const BADGE_OPENING_CLASS = 'chessdex-badge-opening';

/**
 * Inject CSS styles for stat badges into the page
 */
function injectStyles(): void {
  // Check if styles are already injected
  if (document.getElementById('chessdex-stats-styles')) {
    console.log('[ChessDex] ℹ️ Styles already injected, skipping...');
    return;
  }

  console.log('[ChessDex] 💅 Injecting custom styles...');

  const styleElement = document.createElement('style');
  styleElement.id = 'chessdex-stats-styles';
  styleElement.textContent = `
    .${STATS_CONTAINER_CLASS} {
      display: inline-flex;
      gap: 6px;
      margin-left: 8px;
      align-items: center;
      vertical-align: middle;
    }

    .${STAT_BADGE_CLASS} {
      display: inline-flex;
      align-items: center;
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 10px;
      font-weight: 600;
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      text-transform: uppercase;
      letter-spacing: 0.3px;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.15);
      transition: all 0.2s ease;
    }

    .${STAT_BADGE_CLASS}:hover {
      transform: translateY(-1px);
      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
    }

    .${BADGE_PLAYSTYLE_CLASS} {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: #ffffff;
    }

    .${BADGE_OPENING_CLASS} {
      background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
      color: #ffffff;
      max-width: 150px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    /* Playstyle-specific colors */
    .${BADGE_PLAYSTYLE_CLASS}[data-playstyle="Aggressive"] {
      background: linear-gradient(135deg, #ff6b6b 0%, #c92a2a 100%);
    }

    .${BADGE_PLAYSTYLE_CLASS}[data-playstyle="Defensive"] {
      background: linear-gradient(135deg, #51cf66 0%, #2f9e44 100%);
    }

    .${BADGE_PLAYSTYLE_CLASS}[data-playstyle="Positional"] {
      background: linear-gradient(135deg, #339af0 0%, #1864ab 100%);
    }

    .${BADGE_PLAYSTYLE_CLASS}[data-playstyle="Balanced"] {
      background: linear-gradient(135deg, #ffd43b 0%, #fab005 100%);
      color: #000000;
    }
  `;

  document.head.appendChild(styleElement);
  console.log('[ChessDex] ✅ Custom styles injected successfully');
}

/**
 * Create a stat badge element
 */
function createStatBadge(
  text: string,
  className: string,
  title?: string,
  dataAttr?: { key: string; value: string }
): HTMLSpanElement {
  const badge = document.createElement('span');
  badge.className = `${STAT_BADGE_CLASS} ${className}`;
  badge.textContent = text;
  
  if (title) {
    badge.title = title;
  }

  if (dataAttr) {
    badge.setAttribute(dataAttr.key, dataAttr.value);
  }

  return badge;
}

/**
 * Create the stats container with playstyle and opening badges
 */
function createStatsContainer(analysis: PlayerAnalysis): HTMLDivElement {
  const container = document.createElement('div');
  container.className = STATS_CONTAINER_CLASS;

  // Add playstyle badge
  const playstyleBadge = createStatBadge(
    analysis.playstyle,
    BADGE_PLAYSTYLE_CLASS,
    `Playstyle: ${analysis.playstyle}`,
    { key: 'data-playstyle', value: analysis.playstyle }
  );
  container.appendChild(playstyleBadge);

  // Add opening badge
  const openingText = analysis.mostPlayedOpening || 'N/A';
  const openingBadge = createStatBadge(
    openingText,
    BADGE_OPENING_CLASS,
    `Most Played Opening: ${openingText}`
  );
  container.appendChild(openingBadge);

  return container;
}

/**
 * Find the player tagline element where we should inject stats
 */
function findPlayerTaglineElement(): Element | null {
  console.log('[ChessDex] 🔍 Searching for player tagline element...');
  
  // Target the top player container (opponent)
  const topPlayerContainer = document.getElementById('board-layout-player-top');
  if (!topPlayerContainer) {
    console.warn('[ChessDex] ⚠️ Could not find #board-layout-player-top element');
    return null;
  }
  console.log('[ChessDex] ✅ Found top player container');

  // Find the username element within the top player container
  const usernameElement = topPlayerContainer.querySelector(
    '[data-test-element="user-tagline-username"]'
  );

  if (!usernameElement) {
    console.warn('[ChessDex] ⚠️ Could not find username element in top player container');
    return null;
  }
  
  console.log('[ChessDex] ✅ Found username element:', usernameElement.textContent);
  const parentElement = usernameElement.parentElement;
  
  if (!parentElement) {
    console.warn('[ChessDex] ⚠️ Username element has no parent');
    return null;
  }
  
  console.log('[ChessDex] ✅ Found parent element for injection');
  return parentElement;
}

/**
 * Remove existing stats badges
 */
export function clearStats(): void {
  const existingContainers = document.querySelectorAll(`.${STATS_CONTAINER_CLASS}`);
  if (existingContainers.length > 0) {
    console.log(`[ChessDex] 🧹 Clearing ${existingContainers.length} existing stat badge(s)`);
    existingContainers.forEach(container => container.remove());
  }
}

/**
 * Inject stats badges beside the opponent's username
 */
export function injectStats(analysis: PlayerAnalysis): void {
  console.log('[ChessDex] 🚀 injectStats() called with:', {
    playstyle: analysis.playstyle,
    mostPlayedOpening: analysis.mostPlayedOpening
  });
  
  // Inject styles first
  injectStyles();

  // Clear any existing stats
  clearStats();

  // Find the target element
  const targetElement = findPlayerTaglineElement();
  if (!targetElement) {
    console.error('[ChessDex] ❌ Could not find player tagline element to inject stats');
    console.log('[ChessDex] 🔍 Dumping DOM for debugging:');
    console.log('[ChessDex] - board-layout-player-top exists?', !!document.getElementById('board-layout-player-top'));
    console.log('[ChessDex] - username elements found:', document.querySelectorAll('[data-test-element="user-tagline-username"]').length);
    return;
  }

  // Create and inject stats container
  console.log('[ChessDex] 🎨 Creating stats container...');
  const statsContainer = createStatsContainer(analysis);
  targetElement.appendChild(statsContainer);

  console.log('[ChessDex] ✅ Stats injected successfully!');
  console.log('[ChessDex] 📍 Stats injected at:', targetElement);
}

/**
 * Check if we should inject stats (only for opponent, not for current player)
 */
export function shouldInjectStats(username: string): boolean {
  console.log('[ChessDex] 🤔 Checking if should inject stats for:', username);
  
  const topPlayerContainer = document.getElementById('board-layout-player-top');
  if (!topPlayerContainer) {
    console.warn('[ChessDex] ⚠️ Top player container not found for validation');
    return false;
  }

  const usernameElement = topPlayerContainer.querySelector(
    '[data-test-element="user-tagline-username"]'
  );

  const topPlayerUsername = usernameElement?.textContent?.trim();
  const shouldInject = topPlayerUsername === username;
  
  console.log('[ChessDex] 📊 Validation result:', {
    expectedUsername: username,
    topPlayerUsername: topPlayerUsername,
    shouldInject: shouldInject
  });
  
  return shouldInject;
}
