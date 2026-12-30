import { submitFeedbackUseCase } from "@/application/feedback/submit-feedback";
import { extractClientIpFromHeaders } from "@/infrastructure/anti-abuse/ip-rate-limiter";
import { requireTurnstile } from "@/infrastructure/anti-abuse/turnstile";
import { jsonOk, withRouteErrorHandling } from "@/lib/api/handle-route";
import { verifySameOriginMutation } from "@/lib/api/request-guard";
import { parseJsonBody } from "@/lib/api/validation";
import { createFeedbackRequestSchema } from "@/lib/validation/feedback";

export async function POST(request: Request): Promise<Response> {
  return withRouteErrorHandling(request, async () => {
    const url = new URL(request.url);
    verifySameOriginMutation(request, url.pathname);

    const clientIp = extractClientIpFromHeaders(request.headers);
    await requireTurnstile(request, clientIp, url.pathname);

    const body = await parseJsonBody(request, createFeedbackRequestSchema, url.pathname);

    const result = await submitFeedbackUseCase({
      category: body.category,
      message: body.message,
      returnContact: body.returnContact,
      clientIp,
      instance: url.pathname,
    });

    return jsonOk(result, 201, {
      "Cache-Control": "no-store",
    });
  });
}
