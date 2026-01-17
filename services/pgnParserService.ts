/**
 * Custom PGN parser that doesn't use eval (CSP-compliant for Chrome extensions)
 */

export interface ParsedMoveMeta {
  ply: number;
  san: string;
  clockSeconds: number | null;
}

export interface ParsedGame {
  headers: Record<string, string>;
  moves: ParsedMoveMeta[];
}

const HEADER_REGEX = /\[(\w+)\s+"([^"]*)"\]/g;
const CLOCK_TAG_REGEX = /\[%clk\s+(\d+):([0-5]\d):([0-5]\d)\]/;
const CLOCK_VALUE_REGEX = /^(\d+):([0-5]\d):([0-5]\d)$/;

// Regex to match move tokens: move number, SAN move, comments, NAGs, result
const MOVE_TOKEN_REGEX = /(\d+\.+)|([KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?)|([O-O-O]+[+#]?)|(\{[^}]*\})|(\$\d+)|(1-0|0-1|1\/2-1\/2|\*)/g;

export const parseClockTag = (comment: string): number | null => {
  const match = comment.match(CLOCK_TAG_REGEX);
  if (!match) return null;
  return parseClockParts(match);
};

const parseClockParts = (match: RegExpMatchArray): number | null => {
  const hours = Number.parseInt(match[1], 10);
  const minutes = Number.parseInt(match[2], 10);
  const seconds = Number.parseInt(match[3], 10);
  if (
    Number.isNaN(hours) ||
    Number.isNaN(minutes) ||
    Number.isNaN(seconds)
  ) {
    return null;
  }
  return hours * 3600 + minutes * 60 + seconds;
};

const parseClockValue = (value: string): number | null => {
  const tagMatch = value.match(CLOCK_TAG_REGEX);
  if (tagMatch) return parseClockParts(tagMatch);
  const valueMatch = value.match(CLOCK_VALUE_REGEX);
  if (valueMatch) return parseClockParts(valueMatch);
  return null;
};

const extractClockFromComment = (comment: string): number | null => {
  // Try to find [%clk H:MM:SS] pattern in the comment
  const clockMatch = comment.match(CLOCK_TAG_REGEX);
  if (clockMatch) {
    return parseClockParts(clockMatch);
  }
  return null;
};

const extractHeaders = (pgn: string): Record<string, string> => {
  const headers: Record<string, string> = {};
  let match;
  while ((match = HEADER_REGEX.exec(pgn)) !== null) {
    headers[match[1]] = match[2];
  }
  return headers;
};

const extractMoveSection = (pgn: string): string => {
  // Find the last header and take everything after it
  const lines = pgn.split('\n');
  let moveStartIndex = 0;
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.startsWith('[') && line.endsWith(']')) {
      moveStartIndex = i + 1;
    }
  }
  
  return lines.slice(moveStartIndex).join(' ').trim();
};

const isSanMove = (token: string): boolean => {
  // Check if token looks like a chess move
  // Castling
  if (/^O-O(-O)?[+#]?$/.test(token)) return true;
  // Standard moves: e4, Nf3, Bxe5, exd5, Qh4+, etc.
  if (/^[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?[+#]?$/.test(token)) return true;
  return false;
};

const parseMoves = (moveSection: string): ParsedMoveMeta[] => {
  const moves: ParsedMoveMeta[] = [];
  let ply = 1;
  let pendingComment: string | null = null;
  
  // Tokenize the move section
  const tokens: string[] = [];
  let match;
  
  while ((match = MOVE_TOKEN_REGEX.exec(moveSection)) !== null) {
    const token = match[0];
    tokens.push(token);
  }
  
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    
    // Skip move numbers (1. 1... 2. etc.)
    if (/^\d+\.+$/.test(token)) {
      continue;
    }
    
    // Skip NAGs ($1, $2, etc.)
    if (/^\$\d+$/.test(token)) {
      continue;
    }
    
    // Skip results
    if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(token)) {
      continue;
    }
    
    // Handle comments
    if (token.startsWith('{') && token.endsWith('}')) {
      pendingComment = token.slice(1, -1);
      continue;
    }
    
    // Handle moves (including castling)
    if (isSanMove(token)) {
      let clockSeconds: number | null = null;
      
      // Check if next token is a comment with clock
      if (i + 1 < tokens.length && tokens[i + 1].startsWith('{')) {
        const commentToken = tokens[i + 1];
        const comment = commentToken.slice(1, -1);
        clockSeconds = extractClockFromComment(comment);
      }
      
      // Also check pending comment (for comments before moves)
      if (clockSeconds === null && pendingComment) {
        clockSeconds = extractClockFromComment(pendingComment);
      }
      
      moves.push({
        ply,
        san: token,
        clockSeconds,
      });
      
      ply += 1;
      pendingComment = null;
    }
  }
  
  return moves;
};

export const parsePgn = (pgn: string): ParsedGame => {
  const headers = extractHeaders(pgn);
  const moveSection = extractMoveSection(pgn);
  const moves = parseMoves(moveSection);
  
  // Also check for Result in headers if not already present
  if (!headers.Result) {
    // Try to find result at end of moves
    const resultMatch = moveSection.match(/(1-0|0-1|1\/2-1\/2|\*)$/);
    if (resultMatch) {
      headers.Result = resultMatch[1];
    }
  }
  
  return { headers, moves };
};
