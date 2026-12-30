import type { BenchFinding, BenchSummary, Severity, SeverityCounts } from './types.js';

export const SEVERITY_ORDER: Record<Severity, number> = {
  critical: 5,
  high: 4,
  medium: 3,
  low: 2,
  info: 1,
};

const SEVERITY_DEDUCTION: Record<Severity, number> = {
  critical: 30,
  high: 15,
  medium: 8,
  low: 3,
  info: 0,
};

export function summarizeFindings(findings: BenchFinding[]): BenchSummary {
  const counts: SeverityCounts = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    info: 0,
  };

  let penalty = 0;
  for (const f of findings) {
    counts[f.severity] += 1;
    penalty += SEVERITY_DEDUCTION[f.severity];
  }

  const score = Math.max(0, 100 - penalty);
  const grade =
    score >= 90
      ? 'A'
      : score >= 80
        ? 'B'
        : score >= 70
          ? 'C'
          : score >= 50
            ? 'D'
            : 'F';

  return {
    score,
    grade,
    total: findings.length,
    counts,
  };
}

export function sortFindings(findings: BenchFinding[]): BenchFinding[] {
  return [...findings].sort((a, b) => {
    const sevDiff = SEVERITY_ORDER[b.severity] - SEVERITY_ORDER[a.severity];
    if (sevDiff !== 0) return sevDiff;
    return a.ruleId.localeCompare(b.ruleId);
  });
}

export function exceedsThreshold(findings: BenchFinding[], failOn: Severity): boolean {
  const threshold = SEVERITY_ORDER[failOn];
  return findings.some((f) => SEVERITY_ORDER[f.severity] >= threshold);
}
