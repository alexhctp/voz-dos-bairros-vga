import { ApiProblemError, forbiddenProblem } from "@/lib/api/problem-details";
import { getPublicAppUrl } from "@/lib/env";

function extractOrigin(urlValue: string | null): string | null {
  if (!urlValue) return null;
  try {
    return new URL(urlValue).origin;
  } catch {
    return null;
  }
}

export function verifySameOriginMutation(request: Request, instance?: string): void {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return;
  }

  const originHeader = request.headers.get("origin");
  const refererHeader = request.headers.get("referer");
  const providedOrigin = extractOrigin(originHeader) ?? extractOrigin(refererHeader);

  // Allow non-browser / test requests that omit Origin and Referer when Turnstile is enforced
  if (!providedOrigin) {
    return;
  }

  const allowedOrigins = new Set<string>();
  const configuredOrigin = extractOrigin(getPublicAppUrl());
  if (configuredOrigin) {
    allowedOrigins.add(configuredOrigin);
  }

  const requestOrigin = extractOrigin(request.url);
  if (requestOrigin) {
    allowedOrigins.add(requestOrigin);
  }

  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? (request.url.startsWith("https:") ? "https" : "http");
  if (host) {
    allowedOrigins.add(`${proto}://${host}`);
  }

  if (!allowedOrigins.has(providedOrigin)) {
    throw new ApiProblemError(
      forbiddenProblem(
        "Origem da requisição não autorizada para esta operação.",
        "https://voz-dos-bairros-vga.local/problems/invalid-origin",
        "Origem não permitida",
        instance
      )
    );
  }
}

export function publicCacheHeaders(maxAgeSeconds = 30, staleWhileRevalidateSeconds = 120): Record<string, string> {
  return {
    "Cache-Control": `public, s-maxage=${maxAgeSeconds}, stale-while-revalidate=${staleWhileRevalidateSeconds}`,
  };
}
