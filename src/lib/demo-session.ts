export const DEMO_SESSION_COOKIE_NAME = "clientflow_demo_session";
export const DEMO_SESSION_SUBJECT = "demo_workspace_clientflow";
export const DEMO_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

function getDemoSigningSecret(): string | null {
  const secret = process.env.CLERK_SECRET_KEY?.trim();
  return secret && secret.length >= 16 ? secret : null;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(encoded: string): Uint8Array | null {
  try {
    const padded = encoded
      .replace(/-/g, "+")
      .replace(/_/g, "/")
      .padEnd(Math.ceil(encoded.length / 4) * 4, "=");
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function signPayload(payload: string, secret: string): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await globalThis.crypto.subtle.sign(
    "HMAC",
    key,
    enc.encode(payload)
  );
  return new Uint8Array(sig);
}

/**
 * Generates an HMAC-SHA256 signed demo session token safe for both Node.js
 * route handlers and Next.js proxy middleware.
 */
export async function createSignedDemoToken(
  nowMs = Date.now()
): Promise<string | null> {
  const secret = getDemoSigningSecret();
  if (!secret) {
    return null;
  }

  const payload = `${DEMO_SESSION_SUBJECT}.${nowMs}`;
  const sig = await signPayload(payload, secret);
  return `${payload}.${toBase64Url(sig)}`;
}

/**
 * Verifies the HMAC-SHA256 signature and max-age of a demo session cookie.
 */
export async function verifySignedDemoToken(
  token: string | null | undefined,
  nowMs = Date.now()
): Promise<boolean> {
  if (!token) {
    return false;
  }

  const secret = getDemoSigningSecret();
  if (!secret) {
    return false;
  }

  const parts = token.split(".");
  if (parts.length !== 3) {
    return false;
  }

  const [subject, issuedAtRaw, sigEncoded] = parts;
  if (subject !== DEMO_SESSION_SUBJECT) {
    return false;
  }

  const issuedAtMs = Number.parseInt(issuedAtRaw, 10);
  if (
    !Number.isFinite(issuedAtMs) ||
    issuedAtMs <= 0 ||
    nowMs - issuedAtMs > DEMO_SESSION_MAX_AGE_SECONDS * 1000 ||
    issuedAtMs > nowMs + 60_000
  ) {
    return false;
  }

  const providedSig = fromBase64Url(sigEncoded);
  if (!providedSig) {
    return false;
  }

  const expectedSig = await signPayload(`${subject}.${issuedAtRaw}`, secret);
  return constantTimeEqual(providedSig, expectedSig);
}
