import { addProtocolUseCase } from "@/application/protocols/add-protocol";
import { extractClientIpFromHeaders } from "@/infrastructure/anti-abuse/ip-rate-limiter";
import {
  buildParticipantSetCookieHeader,
  resolveParticipantToken,
} from "@/infrastructure/anti-abuse/participant-token";
import { requireTurnstile } from "@/infrastructure/anti-abuse/turnstile";
import { jsonOk, withRouteErrorHandling } from "@/lib/api/handle-route";
import { verifySameOriginMutation } from "@/lib/api/request-guard";
import { parseJsonBody, parseWithZod } from "@/lib/api/validation";
import { addProtocolRequestSchema } from "@/lib/validation/incidents";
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

    const body = await parseJsonBody(request, addProtocolRequestSchema, url.pathname);
    const participant = resolveParticipantToken(request);

    const protocol = await addProtocolUseCase({
      incidentId: validId,
      serviceContactId: body.serviceContactId,
      protocolNumber: body.protocolNumber,
      clientIp,
      instance: url.pathname,
    });

    const headers: Record<string, string> = {
      "Cache-Control": "no-store",
    };
    if (participant.isNewOrRotated) {
      headers["Set-Cookie"] = buildParticipantSetCookieHeader(participant.rawToken);
    }

    return jsonOk(protocol, 201, headers);
  });
}
