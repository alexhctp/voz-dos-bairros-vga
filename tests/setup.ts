import { beforeEach, vi } from "vitest";

// Provide deterministic, non-production test defaults when not overridden
process.env.NEXT_PUBLIC_APP_URL ??= "http://localhost:3000";
process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ??= "1x00000000000000000000AA";
process.env.TURNSTILE_SECRET_KEY ??= "test-turnstile-secret-key-not-for-prod";
process.env.PARTICIPANT_TOKEN_SECRET ??= "test-participant-token-secret-32-chars-min";
process.env.PARTICIPANT_TOKEN_KEY_VERSION ??= "v1";
process.env.IP_HASH_SECRET ??= "test-ip-hash-secret-32-chars-minimum-value";

beforeEach(() => {
  vi.restoreAllMocks();
});
