import { readInvitationToken } from '@/domain/invitations';
import { requireApiUser } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, readJsonBody, rejectCsrf, withApi } from '@/server/http';
import { getInvitationPreview } from '@/server/team-invitations';

export const runtime = 'nodejs';

const NOT_FOUND_MESSAGE = 'Undangan tidak ditemukan atau tautan tidak valid.';

/**
 * POST /api/invitations/lihat — pratinjau undangan untuk pengguna yang sudah
 * masuk. Token dikirim lewat body (bukan URL) dan tidak ada data tim yang
 * dikembalikan sebelum sesi valid.
 */
export async function POST(request: Request): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiUser();
    if (!auth.ok) return auth.response;

    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Permintaan tidak valid.');
    const token = readInvitationToken(body);
    if (!token) return jsonError(404, 'INVITATION_NOT_FOUND', NOT_FOUND_MESSAGE);

    const result = await getInvitationPreview(auth.user, token);
    if (!result.ok) return jsonError(404, 'INVITATION_NOT_FOUND', result.message);
    return jsonOk({ invitation: result.invitation });
  });
}
