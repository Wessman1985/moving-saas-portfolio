export function arrivalNeedsReview(accuracy: number, distance: number | null) {
  return accuracy > 100 || (distance !== null && distance > 150 + accuracy);
}
