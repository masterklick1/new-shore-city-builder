/**
 * A storage read may finish after the player has already changed the game.
 * Only apply the stored snapshot when no mutation happened since the read began.
 */
export function shouldApplyHydratedSave(startRevision: number, currentRevision: number): boolean {
  return startRevision === currentRevision;
}
