export const ECO_OPENINGS: { [eco: string]: string } = {
  // A – Flank Openings
  A00: "Uncommon Opening",
  A01: "Nimzowitsch-Larsen Attack",
  A02: "Bird's Opening",
  A03: "Bird's Opening",
  A04: "Reti Opening",
  A05: "Reti Opening",
  A06: "Reti Opening",
  A07: "King's Indian Attack",
  A08: "King's Indian Attack",
  A09: "Reti Opening",

  // English Opening
  A10: "English Opening",
  A11: "English Opening",
  A12: "English Opening",
  A13: "English Opening",
  A14: "English Opening",
  A15: "English Opening",
  A16: "English Opening",
  A17: "English Opening",
  A18: "English Opening",
  A19: "English Opening",

  // Dutch Defense
  A80: "Dutch Defense",
  A81: "Dutch Defense",
  A82: "Dutch Defense",
  A83: "Dutch Defense",
  A84: "Dutch Defense",
  A85: "Dutch Defense",
  A86: "Dutch Defense",
  A87: "Dutch Defense",
  A88: "Dutch Defense",
  A89: "Dutch Defense",

  // B – Semi-Open Games
  B00: "King's Pawn Opening",
  B01: "Scandinavian Defense",
  B02: "Alekhine Defense",
  B03: "Alekhine Defense",
  B04: "Alekhine Defense",
  B05: "Alekhine Defense",

  // Sicilian Defense
  B20: "Sicilian Defense",
  B21: "Sicilian Defense",
  B22: "Sicilian Defense",
  B23: "Sicilian Defense",
  B24: "Sicilian Defense",
  B25: "Sicilian Defense",
  B26: "Sicilian Defense",
  B27: "Sicilian Defense",
  B28: "Sicilian Defense",
  B29: "Sicilian Defense",
  B30: "Sicilian Defense",
  B31: "Sicilian Defense",
  B32: "Sicilian Defense",
  B33: "Sicilian Defense",
  B34: "Sicilian Defense",
  B35: "Sicilian Defense",
  B36: "Sicilian Defense",
  B37: "Sicilian Defense",
  B38: "Sicilian Defense",
  B39: "Sicilian Defense",
  B40: "Sicilian Defense",
  B41: "Sicilian Defense",
  B42: "Sicilian Defense",
  B43: "Sicilian Defense",
  B44: "Sicilian Defense",
  B45: "Sicilian Defense",
  B46: "Sicilian Defense",
  B47: "Sicilian Defense",
  B48: "Sicilian Defense",
  B49: "Sicilian Defense",

  // French Defense
  C00: "French Defense",
  C01: "French Defense",
  C02: "French Defense",
  C03: "French Defense",
  C04: "French Defense",
  C05: "French Defense",
  C06: "French Defense",
  C07: "French Defense",
  C08: "French Defense",
  C09: "French Defense",

  // Caro-Kann Defense
  B10: "Caro-Kann Defense",
  B11: "Caro-Kann Defense",
  B12: "Caro-Kann Defense",
  B13: "Caro-Kann Defense",
  B14: "Caro-Kann Defense",
  B15: "Caro-Kann Defense",
  B16: "Caro-Kann Defense",
  B17: "Caro-Kann Defense",
  B18: "Caro-Kann Defense",
  B19: "Caro-Kann Defense",

  // C – Open Games
  C20: "King's Pawn Game",
  C21: "Center Game",
  C22: "Center Game",
  C23: "Bishop's Opening",
  C24: "Bishop's Opening",
  C25: "Vienna Game",
  C26: "Vienna Game",
  C27: "Vienna Game",
  C28: "Vienna Game",
  C29: "Vienna Gambit",

  // King's Gambit
  C30: "King's Gambit",
  C31: "King's Gambit",
  C32: "King's Gambit",
  C33: "King's Gambit",
  C34: "King's Gambit",
  C35: "King's Gambit",
  C36: "King's Gambit",
  C37: "King's Gambit",
  C38: "King's Gambit",
  C39: "King's Gambit",

  // Ruy Lopez
  C60: "Ruy Lopez",
  C61: "Ruy Lopez",
  C62: "Ruy Lopez",
  C63: "Ruy Lopez",
  C64: "Ruy Lopez",
  C65: "Ruy Lopez",
  C66: "Ruy Lopez",
  C67: "Ruy Lopez",
  C68: "Ruy Lopez",
  C69: "Ruy Lopez",

  // D – Queen’s Pawn Games
  D00: "Queen's Pawn Game",
  D01: "Richter-Veresov Attack",
  D02: "London System",
  D03: "Torre Attack",
  D04: "Queen's Gambit",
  D05: "Queen's Gambit",
  D06: "Queen's Gambit",
  D07: "Queen's Gambit",
  D08: "Queen's Gambit",
  D09: "Queen's Gambit",

  // Queen's Gambit Declined
  D30: "Queen's Gambit Declined",
  D31: "Queen's Gambit Declined",
  D32: "Queen's Gambit Declined",
  D33: "Queen's Gambit Declined",
  D34: "Queen's Gambit Declined",
  D35: "Queen's Gambit Declined",
  D36: "Queen's Gambit Declined",
  D37: "Queen's Gambit Declined",
  D38: "Queen's Gambit Declined",
  D39: "Queen's Gambit Declined",

  // E – Indian Defenses
  E00: "Queen's Pawn Game",
  E01: "Catalan Opening",
  E02: "Catalan Opening",
  E03: "Catalan Opening",
  E04: "Catalan Opening",
  E05: "Catalan Opening",
  E06: "Catalan Opening",
  E07: "Catalan Opening",
  E08: "Catalan Opening",
  E09: "Catalan Opening",

  // King's Indian Defense
  E60: "King's Indian Defense",
  E61: "King's Indian Defense",
  E62: "King's Indian Defense",
  E63: "King's Indian Defense",
  E64: "King's Indian Defense",
  E65: "King's Indian Defense",
  E66: "King's Indian Defense",
  E67: "King's Indian Defense",
  E68: "King's Indian Defense",
  E69: "King's Indian Defense",
};

/** Broad ECO ranges, used when a code is missing from the table above. */
const ECO_RANGES: Array<[string, string, string]> = [
  ["A00", "A09", "Flank Opening"],
  ["A10", "A39", "English Opening"],
  ["A40", "A44", "Queen's Pawn Game"],
  ["A45", "A49", "Indian Game"],
  ["A50", "A55", "Indian Game"],
  ["A56", "A79", "Benoni Defense"],
  ["A80", "A99", "Dutch Defense"],
  ["B00", "B00", "King's Pawn Opening"],
  ["B01", "B01", "Scandinavian Defense"],
  ["B02", "B05", "Alekhine Defense"],
  ["B06", "B06", "Modern Defense"],
  ["B07", "B09", "Pirc Defense"],
  ["B10", "B19", "Caro-Kann Defense"],
  ["B20", "B99", "Sicilian Defense"],
  ["C00", "C19", "French Defense"],
  ["C20", "C20", "King's Pawn Game"],
  ["C21", "C22", "Center Game"],
  ["C23", "C24", "Bishop's Opening"],
  ["C25", "C29", "Vienna Game"],
  ["C30", "C39", "King's Gambit"],
  ["C40", "C40", "King's Knight Opening"],
  ["C41", "C41", "Philidor Defense"],
  ["C42", "C43", "Petrov Defense"],
  ["C44", "C44", "King's Pawn Game"],
  ["C45", "C45", "Scotch Game"],
  ["C46", "C46", "Three Knights Game"],
  ["C47", "C49", "Four Knights Game"],
  ["C50", "C54", "Italian Game"],
  ["C55", "C59", "Two Knights Defense"],
  ["C60", "C99", "Ruy Lopez"],
  ["D00", "D05", "Queen's Pawn Game"],
  ["D06", "D09", "Queen's Gambit"],
  ["D10", "D19", "Slav Defense"],
  ["D20", "D29", "Queen's Gambit Accepted"],
  ["D30", "D42", "Queen's Gambit Declined"],
  ["D43", "D49", "Semi-Slav Defense"],
  ["D50", "D69", "Queen's Gambit Declined"],
  ["D70", "D99", "Grunfeld Defense"],
  ["E00", "E09", "Catalan Opening"],
  ["E10", "E11", "Indian Game"],
  ["E12", "E19", "Queen's Indian Defense"],
  ["E20", "E59", "Nimzo-Indian Defense"],
  ["E60", "E99", "King's Indian Defense"],
];

export const getOpeningFromEco = (eco: string | undefined): string | null => {
  if (!eco) return null;
  const base = eco.substring(0, 3).toUpperCase();
  if (ECO_OPENINGS[base]) return ECO_OPENINGS[base];
  const range = ECO_RANGES.find(([from, to]) => base >= from && base <= to);
  return range ? range[2] : null;
};

const POSSESSIVES =
  /\b(King|Queen|Bishop|Bird|Petrov|Alekhine|Larsen|Anderssen|Grob|Mieses|Barnes|Ware|Clemenz|Saragossa|Van Geet|Dunst)s\b/g;
/** Names that carry a hyphen of their own, which the URL slug cannot show. */
const HYPHENATED =
  /\b(Caro|Nimzo|Semi|Bogo|Nimzowitsch) (Kann|Indian|Slav|Larsen)\b/g;
const FAMILY_END =
  /\b(Opening|Defense|Game|Gambit|Attack|System|Countergambit|Lopez)\b/;

/**
 * Chess.com labels each game with a URL such as
 * https://www.chess.com/openings/Sicilian-Defense-Open-Najdorf-Variation-6.Be2.
 * This cuts that down to the opening family ("Sicilian Defense").
 */
export const openingFromChessComUrl = (
  ecoUrl: string | undefined,
): { name: string; url: string } | null => {
  if (!ecoUrl) return null;
  const slug = ecoUrl.split("/openings/")[1];
  if (!slug) return null;
  const words = slug.split(/[?#]/)[0].split("-");
  const kept: string[] = [];
  for (const word of words) {
    if (/^\d/.test(word) || word.includes(".")) break;
    kept.push(word);
    if (FAMILY_END.test(word)) break;
  }
  if (kept.length === 0) return null;
  // Keep "Declined" / "Accepted" with a gambit, they are different openings.
  const next = words[kept.length];
  if (
    kept[kept.length - 1] === "Gambit" &&
    (next === "Declined" || next === "Accepted")
  )
    kept.push(next);
  const name = kept
    .join(" ")
    .replace(POSSESSIVES, "$1's")
    .replace(HYPHENATED, "$1-$2");
  return { name, url: `https://www.chess.com/openings/${kept.join("-")}` };
};

/** Lichess names look like "Sicilian Defense: Najdorf Variation". */
export const openingFromLichessName = (
  fullName: string | undefined,
): { name: string; url: string } | null => {
  if (!fullName) return null;
  const name = fullName.split(":")[0].trim();
  if (!name) return null;
  return {
    name,
    url: `https://lichess.org/opening/${encodeURIComponent(name.replace(/ /g, "_"))}`,
  };
};
