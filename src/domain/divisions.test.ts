import { describe, expect, it } from 'vitest';
import {
  DIVISION_DESCRIPTION_MAX,
  DIVISION_NAME_MAX,
  divisionNameKey,
  readOptionalDivisionId,
  validateDivisionCreate,
  validateDivisionUpdate,
} from './divisions';

describe('validateDivisionCreate', () => {
  it('trims name and description and collapses internal name spaces', () => {
    expect(
      validateDivisionCreate({ name: '  Web   Engineering  ', description: '  Core team  ' }),
    ).toEqual({
      ok: true,
      value: { name: 'Web Engineering', description: 'Core team' },
    });
    expect(validateDivisionCreate({ name: 'Ops' })).toEqual({
      ok: true,
      value: { name: 'Ops', description: null },
    });
    expect(validateDivisionCreate({ name: 'Ops', description: '   ' })).toEqual({
      ok: true,
      value: { name: 'Ops', description: null },
    });
  });

  it('rejects missing/blank/too-long names and non-string descriptions', () => {
    expect(validateDivisionCreate({ name: '   ' })).toEqual({
      ok: false,
      fields: { name: 'Division name is required.' },
    });
    expect(validateDivisionCreate({}).ok).toBe(false);
    const longName = validateDivisionCreate({ name: 'a'.repeat(DIVISION_NAME_MAX + 1) });
    expect(longName.ok).toBe(false);
    if (!longName.ok) expect(longName.fields.name).toContain(String(DIVISION_NAME_MAX));
    expect(validateDivisionCreate({ name: 'a'.repeat(DIVISION_NAME_MAX) }).ok).toBe(true);
    expect(validateDivisionCreate({ name: 'Ops', description: 42 }).ok).toBe(false);
    const longDesc = validateDivisionCreate({
      name: 'Ops',
      description: 'x'.repeat(DIVISION_DESCRIPTION_MAX + 1),
    });
    expect(longDesc.ok).toBe(false);
    if (!longDesc.ok) expect(longDesc.fields.description).toContain(String(DIVISION_DESCRIPTION_MAX));
  });
});

describe('validateDivisionUpdate', () => {
  it('accepts partial updates including clearing the description', () => {
    expect(validateDivisionUpdate({ name: '  Design ' })).toEqual({
      ok: true,
      value: { name: 'Design' },
    });
    expect(validateDivisionUpdate({ description: '   ' })).toEqual({
      ok: true,
      value: { description: null },
    });
  });

  it('rejects empty updates', () => {
    expect(validateDivisionUpdate({})).toEqual({
      ok: false,
      fields: { _form: 'No changes were sent.' },
    });
  });
});

describe('division helpers', () => {
  it('divisionNameKey normalizes case and whitespace', () => {
    expect(divisionNameKey('  Web   ENGINEERING ')).toBe('web engineering');
  });

  it('readOptionalDivisionId distinguishes absent, cleared, and set', () => {
    expect(readOptionalDivisionId({}, {})).toBeUndefined();
    expect(readOptionalDivisionId({ divisionId: null }, {})).toBeNull();
    expect(readOptionalDivisionId({ divisionId: '' }, {})).toBeNull();
    expect(readOptionalDivisionId({ divisionId: '  div_1 ' }, {})).toBe('div_1');
    const fields: Record<string, string> = {};
    expect(readOptionalDivisionId({ divisionId: 42 }, fields)).toBeUndefined();
    expect(fields.divisionId).toBe('Invalid division.');
    const tooLong: Record<string, string> = {};
    expect(readOptionalDivisionId({ divisionId: 'a'.repeat(65) }, tooLong)).toBeUndefined();
    expect(tooLong.divisionId).toBe('Invalid division.');
  });
});
