/** Stand-ins for what Google's token endpoint sends, for tests that stub `fetch`. */

/** The claims every Google ID token carries, for the client `client-id`. */
export function idTokenClaims(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  const now = Math.floor(Date.now() / 1000);
  return {
    iss: "https://accounts.google.com",
    aud: "client-id",
    iat: now,
    exp: now + 3600,
    sub: "123",
    email: "sam@example.com",
    email_verified: true,
    ...overrides,
  };
}

/** A successful token response. The signature is junk: Tab relies on TLS instead. */
export function tokenResponse(claims: Record<string, unknown>): Response {
  const part = (data: object) => Buffer.from(JSON.stringify(data)).toString("base64url");
  return Response.json({
    access_token: "access-secret",
    token_type: "Bearer",
    expires_in: 3599,
    scope: "openid email",
    id_token: `${part({ alg: "RS256", typ: "JWT" })}.${part(claims)}.c2ln`,
  });
}
