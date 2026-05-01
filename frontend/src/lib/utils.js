export const levenshteinDistance = (a, b) => {
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const matrix = [];

  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }

  for (let j = 0; j <= a.length; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }

  return matrix[b.length][a.length];
};

export const fuzzyMatch = (str, list, threshold = 0.8) => {
  if (!str) return null;
  
  let bestMatch = null;
  let bestScore = 0;

  list.forEach(item => {
    const distance = levenshteinDistance(str.toLowerCase(), item.name.toLowerCase());
    const score = 1 - distance / Math.max(str.length, item.name.length);
    
    if (score > bestScore && score >= threshold) {
      bestScore = score;
      bestMatch = { ...item, score };
    }
  });

  return bestMatch;
};
