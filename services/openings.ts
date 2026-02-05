export const ECO_OPENINGS: { [eco: string]: string } = {
  // A – Flank Openings
  "A00": "Uncommon Opening",
  "A01": "Nimzowitsch-Larsen Attack",
  "A02": "Bird's Opening",
  "A03": "Bird's Opening",
  "A04": "Reti Opening",
  "A05": "Reti Opening",
  "A06": "Reti Opening",
  "A07": "King's Indian Attack",
  "A08": "King's Indian Attack",
  "A09": "Reti Opening",

  // English Opening
  "A10": "English Opening",
  "A11": "English Opening",
  "A12": "English Opening",
  "A13": "English Opening",
  "A14": "English Opening",
  "A15": "English Opening",
  "A16": "English Opening",
  "A17": "English Opening",
  "A18": "English Opening",
  "A19": "English Opening",

  // Dutch Defense
  "A80": "Dutch Defense",
  "A81": "Dutch Defense",
  "A82": "Dutch Defense",
  "A83": "Dutch Defense",
  "A84": "Dutch Defense",
  "A85": "Dutch Defense",
  "A86": "Dutch Defense",
  "A87": "Dutch Defense",
  "A88": "Dutch Defense",
  "A89": "Dutch Defense",

  // B – Semi-Open Games
  "B00": "King's Pawn Opening",
  "B01": "Scandinavian Defense",
  "B02": "Alekhine Defense",
  "B03": "Alekhine Defense",
  "B04": "Alekhine Defense",
  "B05": "Alekhine Defense",

  // Sicilian Defense
  "B20": "Sicilian Defense",
  "B21": "Sicilian Defense",
  "B22": "Sicilian Defense",
  "B23": "Sicilian Defense",
  "B24": "Sicilian Defense",
  "B25": "Sicilian Defense",
  "B26": "Sicilian Defense",
  "B27": "Sicilian Defense",
  "B28": "Sicilian Defense",
  "B29": "Sicilian Defense",
  "B30": "Sicilian Defense",
  "B31": "Sicilian Defense",
  "B32": "Sicilian Defense",
  "B33": "Sicilian Defense",
  "B34": "Sicilian Defense",
  "B35": "Sicilian Defense",
  "B36": "Sicilian Defense",
  "B37": "Sicilian Defense",
  "B38": "Sicilian Defense",
  "B39": "Sicilian Defense",
  "B40": "Sicilian Defense",
  "B41": "Sicilian Defense",
  "B42": "Sicilian Defense",
  "B43": "Sicilian Defense",
  "B44": "Sicilian Defense",
  "B45": "Sicilian Defense",
  "B46": "Sicilian Defense",
  "B47": "Sicilian Defense",
  "B48": "Sicilian Defense",
  "B49": "Sicilian Defense",

  // French Defense
  "C00": "French Defense",
  "C01": "French Defense",
  "C02": "French Defense",
  "C03": "French Defense",
  "C04": "French Defense",
  "C05": "French Defense",
  "C06": "French Defense",
  "C07": "French Defense",
  "C08": "French Defense",
  "C09": "French Defense",

  // Caro-Kann Defense
  "B10": "Caro-Kann Defense",
  "B11": "Caro-Kann Defense",
  "B12": "Caro-Kann Defense",
  "B13": "Caro-Kann Defense",
  "B14": "Caro-Kann Defense",
  "B15": "Caro-Kann Defense",
  "B16": "Caro-Kann Defense",
  "B17": "Caro-Kann Defense",
  "B18": "Caro-Kann Defense",
  "B19": "Caro-Kann Defense",

  // C – Open Games
  "C20": "King's Pawn Game",
  "C21": "Center Game",
  "C22": "Center Game",
  "C23": "Bishop's Opening",
  "C24": "Bishop's Opening",
  "C25": "Vienna Game",
  "C26": "Vienna Game",
  "C27": "Vienna Game",
  "C28": "Vienna Game",
  "C29": "Vienna Gambit",

  // King's Gambit
  "C30": "King's Gambit",
  "C31": "King's Gambit",
  "C32": "King's Gambit",
  "C33": "King's Gambit",
  "C34": "King's Gambit",
  "C35": "King's Gambit",
  "C36": "King's Gambit",
  "C37": "King's Gambit",
  "C38": "King's Gambit",
  "C39": "King's Gambit",

  // Ruy Lopez
  "C60": "Ruy Lopez",
  "C61": "Ruy Lopez",
  "C62": "Ruy Lopez",
  "C63": "Ruy Lopez",
  "C64": "Ruy Lopez",
  "C65": "Ruy Lopez",
  "C66": "Ruy Lopez",
  "C67": "Ruy Lopez",
  "C68": "Ruy Lopez",
  "C69": "Ruy Lopez",

  // D – Queen’s Pawn Games
  "D00": "Queen's Pawn Game",
  "D01": "Richter-Veresov Attack",
  "D02": "London System",
  "D03": "Torre Attack",
  "D04": "Queen's Gambit",
  "D05": "Queen's Gambit",
  "D06": "Queen's Gambit",
  "D07": "Queen's Gambit",
  "D08": "Queen's Gambit",
  "D09": "Queen's Gambit",

  // Queen's Gambit Declined
  "D30": "Queen's Gambit Declined",
  "D31": "Queen's Gambit Declined",
  "D32": "Queen's Gambit Declined",
  "D33": "Queen's Gambit Declined",
  "D34": "Queen's Gambit Declined",
  "D35": "Queen's Gambit Declined",
  "D36": "Queen's Gambit Declined",
  "D37": "Queen's Gambit Declined",
  "D38": "Queen's Gambit Declined",
  "D39": "Queen's Gambit Declined",

  // E – Indian Defenses
  "E00": "Queen's Pawn Game",
  "E01": "Catalan Opening",
  "E02": "Catalan Opening",
  "E03": "Catalan Opening",
  "E04": "Catalan Opening",
  "E05": "Catalan Opening",
  "E06": "Catalan Opening",
  "E07": "Catalan Opening",
  "E08": "Catalan Opening",
  "E09": "Catalan Opening",

  // King's Indian Defense
  "E60": "King's Indian Defense",
  "E61": "King's Indian Defense",
  "E62": "King's Indian Defense",
  "E63": "King's Indian Defense",
  "E64": "King's Indian Defense",
  "E65": "King's Indian Defense",
  "E66": "King's Indian Defense",
  "E67": "King's Indian Defense",
  "E68": "King's Indian Defense",
  "E69": "King's Indian Defense"
};

export const getOpeningFromEco = (eco: string | undefined): string => {
    if (!eco) return 'Unknown';
    // Substring to 3 chars to match map keys (e.g. B01a -> B01)
    const baseEco = eco.substring(0, 3);
    return ECO_OPENINGS[baseEco] || 'Unknown';
};

