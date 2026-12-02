/** Written work is worth 60 points. Eligible papers earn 48–60 in whole points. */
export function awardedWrittenPoints(rubricPoints: number, eligible: boolean): number {
  return eligible ? Math.round(48 + rubricPoints / 5) : rubricPoints;
}

export const WRITTEN_SCALE_NOTE = "Written scale (80–100%) applied.";
