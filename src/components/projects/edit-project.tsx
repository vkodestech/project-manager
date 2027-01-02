'use client';

import { useState } from 'react';
import {
  ProjectForm,
  type ProjectDivisionOption,
  type ProjectFormTarget,
} from './project-form';
import { Icon } from '@/components/shell/icons';

interface Props {
  readonly project: ProjectFormTarget;
  readonly divisions: readonly ProjectDivisionOption[];
}

/** Edit project button & dialog on the details page (ADMIN only, active projects). */
export function EditProject({ project, divisions }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" className="button" onClick={() => setOpen(true)}>
        <Icon name="edit" size={16} />
        Edit project
      </button>
      <ProjectForm
        open={open}
        mode="edit"
        project={project}
        divisions={divisions}
        close={() => setOpen(false)}
      />
    </>
  );
}
