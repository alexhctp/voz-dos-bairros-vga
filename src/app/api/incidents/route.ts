import { toIncidentSummaryDTO } from "@/application/dashboard/get-dashboard";
import { createIncidentUseCase } from "@/application/incidents/create-incident";
import { extractClientIpFromHeaders } from "@/infrastructure/anti-abuse/ip-rate-limiter";
import {
  buildParticipantSetCookieHeader,
  resolveParticipantToken,
} from "@/infrastructure/anti-abuse/participant-token";
import { requireTurnstile } from "@/infrastructure/anti-abuse/turnstile";
import { getPersistenceStore } from "@/infrastructure/db/store";
import { jsonOk, withRouteErrorHandling } from "@/lib/api/handle-route";
import { publicCacheHeaders, verifySameOriginMutation } from "@/lib/api/request-guard";
import { parseJsonBody, parseQueryParams } from "@/lib/api/validation";
import { createIncidentRequestSchema } from "@/lib/validation/incidents";
import { listIncidentsQuerySchema } from "@/lib/validation/queries";

export async function GET(request: Request): Promise<Response> {
  return withRouteErrorHandling(request, async () => {
    const url = new URL(request.url);
    const query = parseQueryParams(url.searchParams, listIncidentsQuerySchema, url.pathname);
    const records = await getPersistenceStore().listIncidents(query);
    return jsonOk(records.map(toIncidentSummaryDTO), 200, publicCacheHeaders(30, 120));
  });
}

export async function POST(request: Request): Promise<Response> {
  return withRouteErrorHandling(request, async () => {
    const url = new URL(request.url);
    verifySameOriginMutation(request, url.pathname);

    const clientIp = extractClientIpFromHeaders(request.headers);
    await requireTurnstile(request, clientIp, url.pathname);

    const body = await parseJsonBody(request, createIncidentRequestSchema, url.pathname);
    const participant = resolveParticipantToken(request);

    const result = await createIncidentUseCase({
      neighborhoodId: body.neighborhoodId,
      categoryId: body.categoryId,
      streetName: body.streetName,
      description: body.description,
      clientIp,
      tokenDigest: participant.tokenDigest,
      digestKeyVersion: participant.keyVersion,
      participationExpiresAt: participant.expiresAt,
      instance: url.pathname,
    });

    const headers: Record<string, string> = {
      "Cache-Control": "no-store",
      "Set-Cookie": buildParticipantSetCookieHeader(participant.rawToken),
    };

    return jsonOk(result, 201, headers);
  });
}
