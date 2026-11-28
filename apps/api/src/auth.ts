import { createRemoteJWKSet, jwtVerify } from "jose";
import { z } from "zod";
import type { Principal, TokenVerifier } from "./types.js";

const subjectSchema = z.string().uuid();

export function createOidcVerifier(config: {
  issuer: string;
  audience: string;
  jwksUrl: string;
}): TokenVerifier {
  const jwks = createRemoteJWKSet(new URL(config.jwksUrl));
  return {
    async verify(token: string): Promise<Principal> {
      const { payload } = await jwtVerify(token, jwks, {
        issuer: config.issuer,
        audience: config.audience,
        algorithms: ["RS256", "ES256"],
      });
      const subject = subjectSchema.parse(payload.sub);
      return {
        id: subject,
        issuer: String(payload.iss),
        subject,
      };
    },
  };
}
