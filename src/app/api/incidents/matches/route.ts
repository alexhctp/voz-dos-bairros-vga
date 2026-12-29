import { findIncidentMatches } from "@/application/incidents/find-matches";
import { jsonOk, withRouteErrorHandling } from "@/lib/api/handle-route";
import { parseQueryParams } from "@/lib/api/validation";
import { incidentMatchesQuerySchema } from "@/lib/validation/queries";

export async function GET(request: Request): Promise<Response> {
  return withRouteErrorHandling(request, async () => {
    const url = new URL(request.url);
    const query = parseQueryParams(url.searchParams, incidentMatchesQuerySchema, url.pathname);
    const matches = await findIncidentMatches(query);
    return jsonOk({ matches }, 200, { "Cache-Control": "no-store" });
  });
}
