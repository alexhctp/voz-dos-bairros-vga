import { formatIncidentShareSummary } from "@/application/reports/build-summary";
import { getPersistenceStore } from "@/infrastructure/db/store";
import { withRouteErrorHandling } from "@/lib/api/handle-route";
import { ApiProblemError, notFoundProblem } from "@/lib/api/problem-details";
import { publicCacheHeaders } from "@/lib/api/request-guard";
import { parseWithZod } from "@/lib/api/validation";
import { uuidParamSchema } from "@/lib/validation/queries";

export async function GET(
  request: Request,
  context: { params: Promise<{ incidentId: string }> }
): Promise<Response> {
  return withRouteErrorHandling(request, async () => {
    const url = new URL(request.url);
    const { incidentId } = await context.params;
    const validId = parseWithZod(uuidParamSchema, incidentId, url.pathname);

    const record = await getPersistenceStore().getIncidentById(validId);
    if (!record) {
      throw new ApiProblemError(notFoundProblem("Ocorrência não encontrada.", url.pathname));
    }

    const summary = formatIncidentShareSummary(record);
    return new Response(summary, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        ...publicCacheHeaders(15, 60),
      },
    });
  });
}
