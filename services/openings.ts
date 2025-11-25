export const OPENINGS: { [key: string]: string } = {
  'e4 e5 Nf3 Nc6 Bb5': 'Ruy Lopez',
  'e4 e5 Nf3 Nc6 Bc4': 'Italian Game',
  'e4 e5 Nf3 Nc6 d4': 'Scotch Game',
  'e4 e5 Nf3 Nf6': 'Petrov Defense',
  'e4 e5 f4': 'King\'s Gambit',
  'e4 c5': 'Sicilian Defense',
  'e4 c6': 'Caro-Kann Defense',
  'e4 e6': 'French Defense',
  'e4 d5': 'Scandinavian Defense',
  'e4 d6': 'Pirc Defense',
  'e4 g6': 'Modern Defense',
  'd4 d5 c4': 'Queen\'s Gambit',
  'd4 d5 Bf4': 'London System',
  'd4 Nf6 c4 g6': 'King\'s Indian Defense',
  'd4 Nf6 c4 e6': 'Nimzo-Indian Defense',
  'd4 f5': 'Dutch Defense',
  'Nf3': 'Reti Opening',
  'c4': 'English Opening',
  'b3': 'Nimzo-Larsen Attack',
  'f4': 'Bird\'s Opening',
  // Add more as needed, or rely on ECO if available and mapped
};

export const getOpeningName = (moves: string[]): string => {
    const moveString = moves.join(' ');
    // Try to match the longest prefix
    for (const key of Object.keys(OPENINGS)) {
        if (moveString.startsWith(key)) {
            return OPENINGS[key];
        }
    }
    return 'Unknown';
};
