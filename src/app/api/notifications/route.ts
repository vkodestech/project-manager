import { requireApiUser } from '@/server/api-auth';
import { jsonOk, withApi } from '@/server/http';

export const runtime = 'nodejs';

/**
 * GET /api/notifications — data source for the topbar notification panel.
 * Notifications are not part of the MVP yet (PRD §4.2), so the list is always
 * empty; the endpoint still exists so the panel has real loading/empty/error states.
 */
export async function GET(request: Request): Promise<Response> {
  return withApi(request, async () => {
    const auth = await requireApiUser();
    if (!auth.ok) return auth.response;
    return jsonOk({ items: [] });
  });
}
