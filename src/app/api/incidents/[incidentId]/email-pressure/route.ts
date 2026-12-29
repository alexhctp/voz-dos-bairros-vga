import { startEmailActionUseCase } from "@/application/incidents/start-email-action";
import { extractClientIpFromHeaders } from "@/infrastructure/anti-abuse/ip-rate-limiter";
import { requireTurnstile } from "@/infrastructure/anti-abuse/turnstile";
import { jsonOk, withRouteErrorHandling } from "@/lib/api/handle-route";
import { verifySameOriginMutation } from "@/lib/api/request-guard";
import { parseJsonBody, parseWithZod } from "@/lib/api/validation";
import { emailPressureRequestSchema } from "@/lib/validation/incidents";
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

    const body = await parseJsonBody(request, emailPressureRequestSchema, url.pathname);

    const result = await startEmailActionUseCase({
      incidentId: validId,
      action: body.action,
      idempotencyKey: body.idempotencyKey,
      clientIp,
      instance: url.pathname,
    });

    return jsonOk(result, 200, { "Cache-Control": "no-store" });
  });
}
