import { ApiProblemError, forbiddenProblem } from "@/lib/api/problem-details";
import { getServerEnv } from "@/lib/env";

const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
export const TURNSTILE_HEADER_NAME = "x-turnstile-token";

export interface TurnstileVerificationResult {
  success: boolean;
  errorCodes?: string[];
}

export type TurnstileVerifierFn = (
  token: string,
  remoteIp?: string
) => Promise<TurnstileVerificationResult>;

let customTurnstileVerifier: TurnstileVerifierFn | null = null;

export function setTurnstileVerifierForTest(verifier: TurnstileVerifierFn | null): void {
  customTurnstileVerifier = verifier;
}

export async function verifyTurnstileToken(
  token: string | null | undefined,
  remoteIp?: string
): Promise<TurnstileVerificationResult> {
  const trimmed = token?.trim() ?? "";
  if (!trimmed || trimmed.length > 2048) {
    return { success: false, errorCodes: ["missing-input-response"] };
  }

  if (customTurnstileVerifier) {
    try {
      return await customTurnstileVerifier(trimmed, remoteIp);
    } catch {
      return { success: false, errorCodes: ["verifier-unavailable"] };
    }
  }

  let secretKey: string;
  try {
    secretKey = getServerEnv().TURNSTILE_SECRET_KEY;
  } catch {
    // Fail-closed when Turnstile server secret is unavailable
    return { success: false, errorCodes: ["missing-input-secret"] };
  }

  try {
    const formData = new URLSearchParams();
    formData.set("secret", secretKey);
    formData.set("response", trimmed);
    if (remoteIp) {
      formData.set("remoteip", remoteIp);
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(TURNSTILE_VERIFY_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formData.toString(),
        signal: controller.signal,
        cache: "no-store",
      });

      if (!response.ok) {
        return { success: false, errorCodes: ["siteverify-http-error"] };
      }

      const payload = (await response.json()) as {
        success?: unknown;
        "error-codes"?: unknown;
      };

      const success = payload.success === true;
      const errorCodes = Array.isArray(payload["error-codes"])
        ? payload["error-codes"].filter((item): item is string => typeof item === "string")
        : [];

      return { success, errorCodes };
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    // Fail-closed on network errors or timeout
    return { success: false, errorCodes: ["siteverify-unreachable"] };
  }
}

export async function requireTurnstile(
  request: Request,
  remoteIp?: string,
  instance?: string
): Promise<void> {
  const token = request.headers.get(TURNSTILE_HEADER_NAME);
  if (!token || !token.trim()) {
    throw new ApiProblemError(
      forbiddenProblem(
        "Cabeçalho X-Turnstile-Token ausente. Conclua a verificação anti-spam e tente novamente.",
        "https://voz-dos-bairros-vga.local/problems/turnstile-missing",
        "Verificação anti-spam obrigatória",
        instance
      )
    );
  }

  const result = await verifyTurnstileToken(token, remoteIp);
  if (!result.success) {
    throw new ApiProblemError(
      forbiddenProblem(
        "Não foi possível validar o token anti-spam. Atualize a verificação e tente novamente.",
        "https://voz-dos-bairros-vga.local/problems/turnstile-invalid",
        "Verificação anti-spam recusada",
        instance
      )
    );
  }
}
