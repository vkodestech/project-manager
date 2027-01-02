import { describe, expect, it } from 'vitest';
import {
  PROJECT_DESCRIPTION_MAX,
  PROJECT_NAME_MAX,
  projectNameKey,
  projectProgress,
  validateProjectCreate,
  validateProjectUpdate,
} from './projects';

describe('validateProjectCreate', () => {
  it('accepts a name & description then trims them', () => {
    const result = validateProjectCreate({ name: '  Cashier App  ', description: '  Notes  ' });
    expect(result).toEqual({
      ok: true,
      value: {
        name: 'Cashier App',
        description: 'Notes',
        status: 'ACTIVE',
        divisionId: null,
      },
    });
  });

  it('accepts valid project statuses and rejects unknown statuses', () => {
    expect(validateProjectCreate({ name: 'Project', status: 'ON_HOLD' })).toEqual({
      ok: true,
      value: { name: 'Project', description: null, status: 'ON_HOLD', divisionId: null },
    });
    for (const status of ['ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED']) {
      const result = validateProjectCreate({ name: `Project ${status}`, status });
      expect(result.ok).toBe(true);
    }
    expect(validateProjectCreate({ name: 'Project', status: 'ARCHIVED' })).toEqual({
      ok: false,
      fields: { status: 'Unknown project status.' },
    });
    expect(validateProjectCreate({ name: 'Project', status: null }).ok).toBe(false);
  });

  it('turns an empty description into null', () => {
    const result = validateProjectCreate({ name: 'Project', description: '   ' });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.description).toBeNull();
  });

  it('rejects empty names, non-strings, and overly long names', () => {
    expect(validateProjectCreate({ name: '   ' })).toEqual({
      ok: false,
      fields: { name: 'Project name is required.' },
    });
    expect(validateProjectCreate({}).ok).toBe(false);
    const tooLong = validateProjectCreate({ name: 'a'.repeat(PROJECT_NAME_MAX + 1) });
    expect(tooLong.ok).toBe(false);
    if (!tooLong.ok) expect(tooLong.fields.name).toContain(String(PROJECT_NAME_MAX));
  });

  it('accepts a name exactly at the maximum limit', () => {
    const result = validateProjectCreate({ name: 'a'.repeat(PROJECT_NAME_MAX) });
    expect(result.ok).toBe(true);
  });

  it('rejects non-string or overly long descriptions', () => {
    const notString = validateProjectCreate({ name: 'Project', description: 12 });
    expect(notString.ok).toBe(false);
    if (!notString.ok) expect(notString.fields.description).toBeDefined();

    const tooLong = validateProjectCreate({
      name: 'Project',
      description: 'x'.repeat(PROJECT_DESCRIPTION_MAX + 1),
    });
    expect(tooLong.ok).toBe(false);
    if (!tooLong.ok) expect(tooLong.fields.description).toContain(String(PROJECT_DESCRIPTION_MAX));
  });
});

describe('validateProjectUpdate', () => {
  it('accepts partial updates', () => {
    expect(validateProjectUpdate({ name: ' New ' })).toEqual({ ok: true, value: { name: 'New' } });
    expect(validateProjectUpdate({ description: '' })).toEqual({
      ok: true,
      value: { description: null },
    });
    expect(validateProjectUpdate({ status: 'COMPLETED' })).toEqual({
      ok: true,
      value: { status: 'COMPLETED' },
    });
    expect(validateProjectUpdate({ divisionId: ' div_1 ' })).toEqual({
      ok: true,
      value: { divisionId: 'div_1' },
    });
    expect(validateProjectUpdate({ divisionId: null })).toEqual({
      ok: true,
      value: { divisionId: null },
    });
  });

  it('rejects unknown statuses on update', () => {
    const result = validateProjectUpdate({ status: 'FINISHED' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fields.status).toBe('Unknown project status.');
  });

  it('rejects when no fields were sent', () => {
    const result = validateProjectUpdate({});
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fields._form).toBeDefined();
  });

  it('rejects an empty name on update', () => {
    const result = validateProjectUpdate({ name: '  ' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fields.name).toBe('Project name is required.');
  });
});

describe('projectNameKey', () => {
  it('normalizes trim and lowercase', () => {
    expect(projectNameKey('  Cashier APP ')).toBe('cashier app');
  });
});

describe('projectProgress', () => {
  it('returns "No tasks yet" when total is 0', () => {
    expect(projectProgress(0, 0)).toEqual({
      total: 0,
      done: 0,
      percent: null,
      label: 'No tasks yet',
    });
  });

  it('rounds the percentage to the nearest integer', () => {
    expect(projectProgress(1, 3)).toEqual({ total: 3, done: 1, percent: 33, label: '33%' });
    expect(projectProgress(2, 3)).toEqual({ total: 3, done: 2, percent: 67, label: '67%' });
    expect(projectProgress(3, 3)).toEqual({ total: 3, done: 3, percent: 100, label: '100%' });
    expect(projectProgress(0, 5)).toEqual({ total: 5, done: 0, percent: 0, label: '0%' });
  });

  it('keeps done within the 0..total range', () => {
    expect(projectProgress(9, 4).done).toBe(4);
    expect(projectProgress(-2, 4).done).toBe(0);
  });
});
