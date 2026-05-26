const K_FACTOR = 32

export function expectedScore(ratingA: number, ratingB: number): number {
  return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400))
}

export function calculateEloChange(
  winnerRating: number,
  loserRating: number
): { winnerChange: number; loserChange: number } {
  const expected = expectedScore(winnerRating, loserRating)
  const change = Math.round(K_FACTOR * (1 - expected))
  return { winnerChange: change, loserChange: -change }
}

export function newRatings(
  winnerRating: number,
  loserRating: number
): { newWinnerRating: number; newLoserRating: number; eloChange: number } {
  const { winnerChange, loserChange } = calculateEloChange(winnerRating, loserRating)
  return {
    newWinnerRating: winnerRating + winnerChange,
    newLoserRating: Math.max(100, loserRating + loserChange),
    eloChange: winnerChange,
  }
}
