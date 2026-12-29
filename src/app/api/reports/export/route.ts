import { exportCsvReport } from "@/application/reports/export-report";
import { withRouteErrorHandling } from "@/lib/api/handle-route";
import { parseQueryParams } from "@/lib/api/validation";
import { reportQuerySchema } from "@/lib/validation/queries";

export async function GET(request: Request): Promise<Response> {
  return withRouteErrorHandling(request, async () => {
    const url = new URL(request.url);
    const query = parseQueryParams(url.searchParams, reportQuerySchema, url.pathname);
    const { csv, headers } = await exportCsvReport(query);
    return new Response(csv, {
      status: 200,
      headers,
    });
  });
}
