import { describe, expect, it } from "vitest";
import { canCreateTask, canManageProduction, canReadWorkspace, canTransitionToAccepted } from "../src/permissions.js";
import type { Membership } from "../src/types.js";

const member = (role: Membership["role"], officeCode: string | null = null): Membership => ({
  workspaceId: "00000000-0000-4000-8000-000000000001",
  userId: "00000000-0000-4000-8000-000000000002",
  role,
  officeCode,
});

describe("workspace authorization", () => {
  it("denies access without a membership", () => {
    expect(canReadWorkspace(null)).toBe(false);
    expect(canCreateTask(null, "DA")).toBe(false);
  });

  it("allows owner and producer to create tasks across offices", () => {
    expect(canCreateTask(member("owner"), "DA")).toBe(true);
    expect(canCreateTask(member("producer"), "TA")).toBe(true);
  });

  it("restricts office leads to their own office", () => {
    expect(canCreateTask(member("office_lead", "DA"), "DA")).toBe(true);
    expect(canCreateTask(member("office_lead", "DA"), "TA")).toBe(false);
  });

  it("does not allow contributors or viewers to create tasks", () => {
    expect(canCreateTask(member("contributor"), "DA")).toBe(false);
    expect(canCreateTask(member("viewer"), "DA")).toBe(false);
  });

  it("requires producer authority, E2 evidence and human approval for acceptance", () => {
    expect(canTransitionToAccepted(member("producer"), true, "approval-42")).toBe(true);
    expect(canTransitionToAccepted(member("producer"), false, "approval-42")).toBe(false);
    expect(canTransitionToAccepted(member("producer"), true, null)).toBe(false);
    expect(canTransitionToAccepted(member("viewer"), true, "approval-42")).toBe(false);
  });

  it("limits production management to producer roles by default", () => {
    expect(canManageProduction(member("owner"))).toBe(true);
    expect(canManageProduction(member("office_lead", "DA"))).toBe(false);
  });
});
