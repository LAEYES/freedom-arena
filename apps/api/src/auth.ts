import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import type { Principal, TokenVerifier } from "./types.js";

export class InvalidTokenError extends Error {
  constructor() {
    super("Token signature or claims are invalid");
    this.name = "InvalidTokenError";
  }
}

export class IdentityNotProvisionedError extends Error {
  constructor() {
    super("OIDC identity is not provisioned for Freedom Arena");
    this.name = "IdentityNotProvisionedError";
  }
}

export type IdentityResolver = (issuer: string, subject: string) => Promise<string | null>;

export function createOidcVerifier(
  config: { issuer: string; audience: string; jwksUrl: string },
  resolveIdentity: IdentityResolver,
): TokenVerifier {
  const jwks = createRemoteJWKSet(new URL(config.jwksUrl));
  return {
    async verify(token: string): Promise<Principal> {
      let payload: JWTPayload;
      try {
        const verified = await jwtVerify(token, jwks, {
          issuer: config.issuer,
          audience: config.audience,
          algorithms: ["RS256", "ES256"],
        });
        payload = verified.payload;
      } catch {
        throw new InvalidTokenError();
      }
      if (typeof payload.iss !== "string" || typeof payload.sub !== "string" || payload.sub.length === 0) {
        throw new InvalidTokenError();
      }
      const internalUserId = await resolveIdentity(payload.iss, payload.sub);
      if (!internalUserId) throw new IdentityNotProvisionedError();
      return { id: internalUserId, issuer: payload.iss, subject: payload.sub };
    },
  };
}
