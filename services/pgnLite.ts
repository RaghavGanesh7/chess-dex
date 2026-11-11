/**
 * Minimal PGN helpers. Scouting needs headers and a move count only, so this
 * avoids loading a full chess engine for every fetched game.
 */

export const pgnHeader = (pgn: string, name: string): string | undefined => {
  const match = pgn.match(new RegExp(`\\[${name} "([^"]*)"\\]`));
  return match ? match[1] : undefined;
};

/** The moves of a PGN in SAN, without headers, comments, variations or move numbers. */
export const sanMoves = (pgn: string): string[] => {
  const start = pgn.lastIndexOf("]\n");
  const body = (start === -1 ? pgn : pgn.slice(start + 1))
    .replace(/\{[^}]*\}/g, " ")
    .replace(/\([^)]*\)/g, " ")
    .replace(/\$\d+/g, " ");
  const moves: string[] = [];
  for (const raw of body.split(/\s+/)) {
    // "12.Nf3" and "12...Nf6" carry the move number without a space.
    const token = raw.replace(/^\d+\.+/, "");
    if (!token) continue;
    if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(token)) continue;
    moves.push(token);
  }
  return moves;
};

/** Number of half-moves in the movetext. */
export const countPlies = (pgn: string): number => sanMoves(pgn).length;

/** Build a PGN the engine review can load from a space-separated SAN list. */
export const pgnFromSanMoves = (
  moves: string,
  headers: Record<string, string> = {},
): string => {
  const tags = Object.entries(headers)
    .map(([key, value]) => `[${key} "${value.replace(/"/g, "'")}"]`)
    .join("\n");
  const sans = moves.trim().split(/\s+/).filter(Boolean);
  const parts: string[] = [];
  sans.forEach((san, i) => {
    if (i % 2 === 0) parts.push(`${i / 2 + 1}.`);
    parts.push(san);
  });
  return `${tags}${tags ? "\n\n" : ""}${parts.join(" ")} ${headers.Result ?? "*"}`;
};
