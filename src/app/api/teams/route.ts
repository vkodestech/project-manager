import { randomBytes } from 'node:crypto';
import { prisma } from '@/lib/db';
import { teamSlugBase, validateTeamName } from '@/domain/teams';
import { requireApiUser } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, readJsonBody, rejectCsrf, withApi } from '@/server/http';
import { logEvent } from '@/server/logger';
import { getWorkspaceContext, setTeamCookie } from '@/server/workspace';

export const runtime = 'nodejs';

/** GET /api/teams — daftar tim yang diikuti pengguna + tim aktif. */
export async function GET(request: Request): Promise<Response> {
  return withApi(request, async () => {
    const auth = await requireApiUser();
    if (!auth.ok) return auth.response;
    const context = await getWorkspaceContext(auth.user.id);
    return jsonOk({
      teams: context.memberships,
      activeTeamId: context.activeTeamId,
    });
  });
}

/** POST /api/teams — buat tim baru; pembuat otomatis menjadi ADMIN. */
export async function POST(request: Request): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiUser();
    if (!auth.ok) return auth.response;

    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Permintaan tidak valid.');

    const parsed = validateTeamName(body.name);
    if (!parsed.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Periksa kembali data tim Anda.', {
        fields: { name: parsed.message },
      });
    }

    const base = teamSlugBase(parsed.name);
    let created: { id: string; name: string; slug: string } | null = null;
    for (let attempt = 0; attempt < 5 && !created; attempt += 1) {
      const slug = `${base}-${randomBytes(3).toString('hex')}`;
      try {
        created = await prisma.$transaction(async (tx) => {
          const team = await tx.team.create({
            data: { name: parsed.name, slug },
            select: { id: true, name: true, slug: true },
          });
          await tx.teamMembership.create({
            data: { teamId: team.id, userId: auth.user.id, role: 'ADMIN' },
          });
          return team;
        });
      } catch (error) {
        const code = (error as { code?: unknown } | null)?.code;
        if (code !== 'P2002') throw error;
      }
    }
    if (!created) {
      logEvent('error', 'team.create.slug_exhausted', { requestId });
      return jsonError(500, 'INTERNAL_ERROR', 'Terjadi kesalahan pada server. Silakan coba lagi.');
    }

    const response = jsonOk({ team: { ...created, role: 'ADMIN' } }, 201);
    setTeamCookie(response, created.id);
    return response;
  });
}
