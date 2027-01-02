'use client';

import { useId, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { postJson } from '@/lib/http-client';
import { Icon } from '@/components/shell/icons';
import { useAnnounce } from '@/components/shell/providers';

/** Form to create the first team when the user does not belong to any team yet. */
export function CreateInitialTeam() {
  const router = useRouter();
  const announce = useAnnounce();
  const idInput = useId();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);
    const result = await postJson<{ team: { id: string; name: string } }>('/api/teams', {
      name: name,
    });
    setPending(false);
    if (!result.ok) {
      setError(
        result.error.fields?.name ??
          result.error.message ??
          'Failed to create team. Check your input.',
      );
      return;
    }
    announce(`Team ${result.data.team.name} created. You are now the admin of this team.`);
    router.push('/projects');
    router.refresh();
  }

  return (
    <div className="card">
      <form className="form" onSubmit={submit} noValidate>
        <div className="form-field">
          <label className="form-label" htmlFor={idInput}>
            Team name
          </label>
          <input
            id={idInput}
            className="form-input"
            type="text"
            value={name}
            maxLength={80}
            placeholder="Example: Product Team"
            autoComplete="off"
            required
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${idInput}-error` : undefined}
            onChange={(event) => setName(event.target.value)}
            disabled={pending}
          />
          <p className="form-hint">
            You will be the admin of this team. Other members can be invited in the next step.
          </p>
          {error ? (
            <p className="form-error" id={`${idInput}-error`} role="alert">
              {error}
            </p>
          ) : null}
        </div>
        <div className="form-actions">
          <button type="submit" className="button button-primary" disabled={pending}>
            <Icon name="plus" size={16} />
            {pending ? 'Creating...' : 'Create team'}
          </button>
        </div>
      </form>
    </div>
  );
}
