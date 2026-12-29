import { toIncidentDetailDTO } from "@/application/dashboard/get-dashboard";
import { getPersistenceStore } from "@/infrastructure/db/store";
import { jsonOk, withRouteErrorHandling } from "@/lib/api/handle-route";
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

    return jsonOk(toIncidentDetailDTO(record), 200, publicCacheHeaders(15, 60));
  });
}
