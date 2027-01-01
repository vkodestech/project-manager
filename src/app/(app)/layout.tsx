import type { ReactNode } from 'react';
import { cookies } from 'next/headers';
import { AppShell } from '@/components/shell/app-shell';
import { requireUser } from '@/server/auth';
import { listProjectOptions } from '@/server/projects';
import { getWorkspaceContext } from '@/server/workspace';

export default async function AppLayout({ children }: Readonly<{ children: ReactNode }>) {
  const user = await requireUser();
  const [context, store] = await Promise.all([getWorkspaceContext(user.id), cookies()]);
  const tema = store.get('vk-tema')?.value === 'dark' ? 'dark' : 'light';
  const sisi = store.get('vk-side')?.value === 'ciut' ? 'ciut' : 'lebar';
  const projects = context.activeTeamId ? await listProjectOptions(context.activeTeamId) : [];

  return (
    <AppShell
      user={{ name: user.name, email: user.email }}
      teams={context.memberships}
      activeTeamId={context.activeTeamId}
      projects={projects}
      temaAwal={tema}
      sisiAwal={sisi}
    >
      {children}
    </AppShell>
  );
}
