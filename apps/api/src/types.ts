export type WorkspaceRole =
  | "owner"
  | "producer"
  | "office_lead"
  | "contributor"
  | "viewer";

export interface Principal {
  id: string;
  issuer: string;
  subject: string;
}

export interface Membership {
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  officeCode: string | null;
}

export interface TokenVerifier {
  verify(token: string): Promise<Principal>;
}
