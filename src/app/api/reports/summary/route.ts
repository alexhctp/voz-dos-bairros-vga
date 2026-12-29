import { buildConsolidatedReportSummary } from "@/application/reports/build-summary";
import { withRouteErrorHandling } from "@/lib/api/handle-route";
import { publicCacheHeaders } from "@/lib/api/request-guard";
import { parseQueryParams } from "@/lib/api/validation";
import { reportQuerySchema } from "@/lib/validation/queries";

export async function GET(request: Request): Promise<Response> {
  return withRouteErrorHandling(request, async () => {
    const url = new URL(request.url);
    const query = parseQueryParams(url.searchParams, reportQuerySchema, url.pathname);
    const { text } = await buildConsolidatedReportSummary(query);
    return new Response(text, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        ...publicCacheHeaders(30, 120),
      },
    });
  });
}
