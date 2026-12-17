import { describe, expect, it } from 'vitest';
import { digitoVerificadorPpu, ppuConDigito } from './ppu.js';

// Made-up plates, worked out by hand with the ASP algorithm. The port was also checked against the
// DV stored in MAESTRO.PPUDV of the local copy: 38.839 of 38.844 plates match (5 old plates differ).
describe('digitoVerificadorPpu', () => {
  it('new car plates (2 digits): letters become digits', () => {
    // B C D F → 1 2 3 4; 123412 → 57 → 11 - 2 = 9
    expect(digitoVerificadorPpu('BCDF12')).toBe('9');
    expect(digitoVerificadorPpu('bcdf12')).toBe('9');
  });

  it('old plates (4 digits): the two letters become their position in the table', () => {
    // AA is position 1 → 0011234 → 36 → 11 - 3 = 8
    expect(digitoVerificadorPpu('AA1234')).toBe('8');
  });

  it('motorbike plates (3 digits)', () => {
    // B C D → 1 2 3; 123123 → 50 → 11 - 6 = 5
    expect(digitoVerificadorPpu('BCD123')).toBe('5');
  });

  it('gives 0 and K for results 11 and 10', () => {
    const dvs = new Set<string>();
    for (const letras of ['BB', 'BC', 'BD', 'CB', 'CC', 'DD', 'FF', 'GG', 'HH', 'JJ']) {
      for (let n = 10; n < 100; n++) dvs.add(digitoVerificadorPpu(`${letras}BC${n}`));
    }
    expect(dvs).toContain('0');
    expect(dvs).toContain('K');
    expect([...dvs].every((d) => /^[0-9K]$/.test(d))).toBe(true);
  });

  it('has no check digit for short or numeric plates, as the ASP', () => {
    expect(digitoVerificadorPpu('AB12')).toBe('');
    expect(digitoVerificadorPpu('123456')).toBe('');
    expect(digitoVerificadorPpu('ABCDEF')).toBe('');
  });
});

describe('ppuConDigito', () => {
  it('writes the plate with its check digit', () => {
    expect(ppuConDigito('BCDF12')).toBe('BCDF12-9');
    expect(ppuConDigito('123456')).toBe('123456');
    expect(ppuConDigito(null)).toBe('');
  });
});
