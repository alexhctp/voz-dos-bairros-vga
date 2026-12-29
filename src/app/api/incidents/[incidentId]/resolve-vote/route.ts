import { confirmResolutionUseCase } from "@/application/incidents/confirm-resolution";
import { extractClientIpFromHeaders } from "@/infrastructure/anti-abuse/ip-rate-limiter";
import {
  buildParticipantSetCookieHeader,
  resolveParticipantToken,
} from "@/infrastructure/anti-abuse/participant-token";
import { requireTurnstile } from "@/infrastructure/anti-abuse/turnstile";
import { jsonOk, withRouteErrorHandling } from "@/lib/api/handle-route";
import { verifySameOriginMutation } from "@/lib/api/request-guard";
import { parseWithZod } from "@/lib/api/validation";
import { uuidParamSchema } from "@/lib/validation/queries";

export async function POST(
  request: Request,
  context: { params: Promise<{ incidentId: string }> }
): Promise<Response> {
  return withRouteErrorHandling(request, async () => {
    const url = new URL(request.url);
    verifySameOriginMutation(request, url.pathname);

    const clientIp = extractClientIpFromHeaders(request.headers);
    await requireTurnstile(request, clientIp, url.pathname);

    const { incidentId } = await context.params;
    const validId = parseWithZod(uuidParamSchema, incidentId, url.pathname);

    const participant = resolveParticipantToken(request);

    const result = await confirmResolutionUseCase({
      incidentId: validId,
      clientIp,
      tokenDigest: participant.tokenDigest,
      digestKeyVersion: participant.keyVersion,
      participationExpiresAt: participant.expiresAt,
      instance: url.pathname,
    });

    const headers: Record<string, string> = {
      "Cache-Control": "no-store",
    };
    if (participant.isNewOrRotated) {
      headers["Set-Cookie"] = buildParticipantSetCookieHeader(participant.rawToken);
    }

    return jsonOk(result, 200, headers);
  });
}
