import { describe, expect, it } from 'vitest';
import { buatCsv, selCsv } from './format';

describe('selCsv', () => {
  it('menetralkan string yang tampak seperti formula', () => {
    expect(selCsv('=SUM(A1:A2)')).toBe(`"'=SUM(A1:A2)"`);
    expect(selCsv('+cmd|calc')).toBe(`"'+cmd|calc"`);
    expect(selCsv('-2+3')).toBe(`"'-2+3"`);
    expect(selCsv('@SUM(A1)')).toBe(`"'@SUM(A1)"`);
  });

  it('menetralkan tab, CR, LF, dan spasi di depan formula', () => {
    expect(selCsv('\t=1+1')).toBe(`"'\t=1+1"`);
    expect(selCsv('\r=1+1')).toBe(`"'\r=1+1"`);
    expect(selCsv('\n=1+1')).toBe(`"'\n=1+1"`);
    expect(selCsv('  =HYPERLINK("http://contoh")')).toBe(`"'  =HYPERLINK(""http://contoh"")"`);
  });

  it('meng-escape kutip ganda dan mempertahankan teks biasa', () => {
    expect(selCsv('Nama "panggilan"')).toBe(`"Nama ""panggilan"""`);
    expect(selCsv('Andini Kusuma')).toBe('"Andini Kusuma"');
    expect(selCsv('')).toBe('""');
  });

  it('membiarkan angka asli termasuk negatif tanpa prefiks', () => {
    expect(selCsv(-125000)).toBe('"-125000"');
    expect(selCsv(0)).toBe('"0"');
    expect(selCsv(1234.5)).toBe('"1234.5"');
    expect(selCsv(Number.NaN)).toBe('""');
  });
});

describe('buatCsv', () => {
  it('menyusun header dan baris dengan CRLF serta kutipan benar', () => {
    const csv = buatCsv(
      ['Nama', 'Catatan', 'Potongan'],
      [
        ['Andini', '=1+1', -25000],
        ['Reza "R"', 'biasa, dengan koma', 1000],
      ],
    );
    const baris = csv.split('\r\n');
    expect(baris).toHaveLength(3);
    expect(baris[0]).toBe('"Nama","Catatan","Potongan"');
    expect(baris[1]).toBe(`"Andini","'=1+1","-25000"`);
    expect(baris[2]).toBe(`"Reza ""R""","biasa, dengan koma","1000"`);
  });
});
