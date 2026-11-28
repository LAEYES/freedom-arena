import { createRemoteJWKSet, jwtVerify } from "jose";
import type { Principal, TokenVerifier } from "./types.js";

export type IdentityResolver = (issuer: string, subject: string) => Promise<string | null>;

export function createOidcVerifier(
  config: { issuer: string; audience: string; jwksUrl: string },
  resolveIdentity: IdentityResolver,
): TokenVerifier {
  const jwks = createRemoteJWKSet(new URL(config.jwksUrl));
  return {
    async verify(token: string): Promise<Principal> {
      const { payload } = await jwtVerify(token, jwks, {
        issuer: config.issuer,
        audience: config.audience,
        algorithms: ["RS256", "ES256"],
      });
      if (typeof payload.iss !== "string" || typeof payload.sub !== "string" || payload.sub.length === 0) {
        throw new Error("Token is missing a valid issuer or subject");
      }
      const internalUserId = await resolveIdentity(payload.iss, payload.sub);
      if (!internalUserId) throw new Error("OIDC identity is not provisioned for Freedom Arena");
      return { id: internalUserId, issuer: payload.iss, subject: payload.sub };
    },
  };
}
