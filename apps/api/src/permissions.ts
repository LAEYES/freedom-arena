import type { Membership, WorkspaceRole } from "./types.js";

export function canReadWorkspace(membership: Membership | null): boolean {
  return membership !== null;
}

export function canCreateTask(
  membership: Membership | null,
  officeCode: string,
): boolean {
  if (!membership) return false;
  if (membership.role === "owner" || membership.role === "producer") return true;
  return membership.role === "office_lead" && membership.officeCode === officeCode;
}

export function canManageProduction(
  membership: Membership | null,
  allowedRoles: readonly WorkspaceRole[] = ["owner", "producer"],
): boolean {
  return membership !== null && allowedRoles.includes(membership.role);
}

export function canTransitionToAccepted(
  membership: Membership | null,
  hasEvidenceE2: boolean,
  humanApprovalId: string | null,
): boolean {
  return canManageProduction(membership) && hasEvidenceE2 && Boolean(humanApprovalId);
}
