import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import type { DivisionInput } from '@/domain/divisions';
import { lockTeam } from './team-members';

export interface DivisionSummary {
  readonly id: string;
  readonly teamId: string;
  readonly name: string;
  readonly description: string | null;
  readonly memberCount: number;
  readonly projectCount: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

const DIVISION_SELECT = {
  id: true,
  teamId: true,
  name: true,
  description: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { members: true, projects: true } },
} as const;

type DivisionRow = Prisma.DivisionGetPayload<{ select: typeof DIVISION_SELECT }>;

function mapDivision(row: DivisionRow): DivisionSummary {
  return {
    id: row.id,
    teamId: row.teamId,
    name: row.name,
    description: row.description,
    memberCount: row._count.members,
    projectCount: row._count.projects,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** All divisions in one team, ordered by name. */
export async function listDivisions(teamId: string): Promise<DivisionSummary[]> {
  const rows = await prisma.division.findMany({
    where: { teamId },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
    select: DIVISION_SELECT,
  });
  return rows.map(mapDivision);
}

export async function getDivisionSummary(
  divisionId: string,
  teamId: string,
): Promise<DivisionSummary | null> {
  const row = await prisma.division.findFirst({
    where: { id: divisionId, teamId },
    select: DIVISION_SELECT,
  });
  return row ? mapDivision(row) : null;
}

/** Lightweight option list for selects and filters. */
export async function listDivisionOptions(
  teamId: string,
): Promise<Array<{ readonly id: string; readonly name: string }>> {
  return prisma.division.findMany({
    where: { teamId },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
    select: { id: true, name: true },
  });
}

export async function divisionExistsInTeam(
  client: Pick<Prisma.TransactionClient, 'division'>,
  teamId: string,
  divisionId: string,
): Promise<boolean> {
  const row = await client.division.findFirst({
    where: { id: divisionId, teamId },
    select: { id: true },
  });
  return row !== null;
}

function isDivisionNameConflict(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const code = (error as { code?: unknown }).code;
  if (code === 'P2002') return true;
  const message = error instanceof Error ? error.message : String(error);
  return (
    message.includes('Division_team_name_lower_key') ||
    message.includes('23505') ||
    message.toLowerCase().includes('duplicate key')
  );
}

export type CreateDivisionResult =
  | { readonly ok: true; readonly division: DivisionSummary }
  | { readonly ok: false; readonly code: 'DUPLICATE_NAME' };

export async function createDivision(
  teamId: string,
  input: DivisionInput,
): Promise<CreateDivisionResult> {
  try {
    const created = await prisma.$transaction(async (tx) => {
      await lockTeam(tx, teamId);
      return tx.division.create({
        data: {
          teamId,
          name: input.name,
          description: input.description,
        },
        select: DIVISION_SELECT,
      });
    });
    return { ok: true, division: mapDivision(created) };
  } catch (error) {
    if (isDivisionNameConflict(error)) return { ok: false, code: 'DUPLICATE_NAME' };
    throw error;
  }
}

export type UpdateDivisionResult =
  | { readonly ok: true; readonly division: DivisionSummary }
  | { readonly ok: false; readonly code: 'DUPLICATE_NAME' | 'NOT_FOUND' };

export async function updateDivision(
  divisionId: string,
  teamId: string,
  input: Partial<DivisionInput>,
): Promise<UpdateDivisionResult> {
  try {
    const result = await prisma.division.updateMany({
      where: { id: divisionId, teamId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
      },
    });
    if (result.count === 0) return { ok: false, code: 'NOT_FOUND' };
  } catch (error) {
    if (isDivisionNameConflict(error)) return { ok: false, code: 'DUPLICATE_NAME' };
    throw error;
  }
  const division = await getDivisionSummary(divisionId, teamId);
  if (!division) return { ok: false, code: 'NOT_FOUND' };
  return { ok: true, division };
}

export type DeleteDivisionResult =
  | { readonly ok: true; readonly id: string }
  | { readonly ok: false; readonly code: 'NOT_FOUND' };

/**
 * Delete a division. Members, invitations, and projects keep existing and
 * their divisionId becomes null through ON DELETE SET NULL.
 */
export async function deleteDivision(
  divisionId: string,
  teamId: string,
): Promise<DeleteDivisionResult> {
  const result = await prisma.division.deleteMany({ where: { id: divisionId, teamId } });
  if (result.count === 0) return { ok: false, code: 'NOT_FOUND' };
  return { ok: true, id: divisionId };
}
