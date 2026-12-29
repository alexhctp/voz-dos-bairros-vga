import { getDashboard } from "@/application/dashboard/get-dashboard";
import { jsonOk, withRouteErrorHandling } from "@/lib/api/handle-route";
import { publicCacheHeaders } from "@/lib/api/request-guard";
import { parseQueryParams } from "@/lib/api/validation";
import { dashboardQuerySchema } from "@/lib/validation/queries";

export async function GET(request: Request): Promise<Response> {
  return withRouteErrorHandling(request, async () => {
    const url = new URL(request.url);
    const query = parseQueryParams(url.searchParams, dashboardQuerySchema, url.pathname);
    const summary = await getDashboard(query);
    return jsonOk(summary, 200, publicCacheHeaders(30, 120));
  });
}
