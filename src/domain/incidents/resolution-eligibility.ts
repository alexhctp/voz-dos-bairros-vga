import type { IncidentStatus } from "@/infrastructure/db/schema/incidents";

export const RESOLUTION_QUORUM_PERCENT = 70;

export function calculateRequiredConfirmations(affectedCount: number): number {
  const denominator = Math.max(1, affectedCount);
  return Math.ceil((denominator * RESOLUTION_QUORUM_PERCENT) / 100);
}

export interface EvaluateResolutionInput {
  currentStatus: IncidentStatus;
  affectedCount: number;
  currentConfirmations: number;
  alreadyVotedWithToken: boolean;
  currentResolvedAt: Date | null;
  now?: Date;
}

export interface EvaluateResolutionResult {
  counted: boolean;
  nextConfirmations: number;
  affectedCount: number;
  nextStatus: IncidentStatus;
  reachedThreshold: boolean;
  resolvedAt: Date | null;
}

export function evaluateResolutionEligibility(
  input: EvaluateResolutionInput
): EvaluateResolutionResult {
  const now = input.now ?? new Date();
  const denominator = Math.max(1, input.affectedCount);

  // RESOLVED is terminal in the initial scope; never alter counts or resolvedAt
  if (input.currentStatus === "RESOLVED") {
    return {
      counted: false,
      nextConfirmations: input.currentConfirmations,
      affectedCount: denominator,
      nextStatus: "RESOLVED",
      reachedThreshold: false,
      resolvedAt: input.currentResolvedAt,
    };
  }

  // Repeated confirmation from same rotating participant token is idempotent
  if (input.alreadyVotedWithToken) {
    return {
      counted: false,
      nextConfirmations: input.currentConfirmations,
      affectedCount: denominator,
      nextStatus: input.currentStatus,
      reachedThreshold: false,
      resolvedAt: input.currentResolvedAt,
    };
  }

  const nextConfirmations = input.currentConfirmations + 1;
  const reachedThreshold = nextConfirmations * 100 >= denominator * RESOLUTION_QUORUM_PERCENT;
  const nextStatus: IncidentStatus = reachedThreshold ? "RESOLVED" : input.currentStatus;
  const resolvedAt = reachedThreshold ? input.currentResolvedAt ?? now : input.currentResolvedAt;

  return {
    counted: true,
    nextConfirmations,
    affectedCount: denominator,
    nextStatus,
    reachedThreshold,
    resolvedAt,
  };
}
