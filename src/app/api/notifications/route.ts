import { requireApiUser } from '@/server/api-auth';
import { jsonOk, withApi } from '@/server/http';

export const runtime = 'nodejs';

/**
 * GET /api/notifications — sumber data panel pemberitahuan di topbar.
 * Fitur pemberitahuan belum termasuk MVP (PRD §4.2), jadi daftar selalu kosong;
 * endpoint tetap ada agar panel memiliki keadaan memuat/kosong/galat yang nyata.
 */
export async function GET(request: Request): Promise<Response> {
  return withApi(request, async () => {
    const auth = await requireApiUser();
    if (!auth.ok) return auth.response;
    return jsonOk({ items: [] });
  });
}
