/** 発生可能性（1〜4）と影響度（1〜4）の合計（2〜8）をリスクレベルとして返す。 */
export function riskLevel(r: { likelihood: number; impact: number }): number {
  return r.likelihood + r.impact;
}
