import { getPersistenceStore } from "@/infrastructure/db/store";
import { jsonOk, withRouteErrorHandling } from "@/lib/api/handle-route";
import { publicCacheHeaders } from "@/lib/api/request-guard";

export async function GET(request: Request): Promise<Response> {
  return withRouteErrorHandling(request, async () => {
    const catalog = await getPersistenceStore().getCatalog();
    return jsonOk(catalog, 200, publicCacheHeaders(60, 300));
  });
}
