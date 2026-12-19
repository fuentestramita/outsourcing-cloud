import { describe, expect, it } from 'vitest';
import { hashClave, verificaClave } from './claves.js';

describe('claves', () => {
  it('hashes with a new salt each time and verifies the exact password', async () => {
    const [a, b] = await Promise.all([hashClave('Ñandú 1'), hashClave('Ñandú 1')]);
    expect(a).not.toBe(b);
    expect(a.length).toBeLessThanOrEqual(255);
    expect(await verificaClave('Ñandú 1', a)).toBe(true);
    expect(await verificaClave('ñandú 1', a)).toBe(false);
  });

  it('refuses a stored text that is not an argon2id hash', async () => {
    await expect(verificaClave('x', 'secreta')).rejects.toThrow('not valid');
  });
});
