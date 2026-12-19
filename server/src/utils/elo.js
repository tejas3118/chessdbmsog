export function calculateElo({
  whiteRating,
  blackRating,
  result,
  k = 32,
  floor = 100,
}) {
  const scoreW = result === '1-0' ? 1 : result === '0-1' ? 0 : 0.5;
  const expectedW = 1 / (1 + Math.pow(10, (blackRating - whiteRating) / 400));
  const expectedB = 1 - expectedW;

  const whiteAfter = Math.max(floor, Math.round(whiteRating + k * (scoreW - expectedW)));
  const blackAfter = Math.max(
    floor,
    Math.round(blackRating + k * (1 - scoreW - expectedB))
  );

  return { whiteAfter, blackAfter };
}
