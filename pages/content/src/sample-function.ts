// Chess.com username extraction utility
export const extractChessComUsername = (): string | null => {
  const usernameElement = document.querySelector(
    '[data-test-element="user-tagline-username"]'
  );

  if (usernameElement) {
    const username = usernameElement.textContent?.trim() || null;
    console.log('[ChessDex] Username:', username);
    return username;
  } else {
    console.log('[ChessDex] Username element not found');
    return null;
  }
};
