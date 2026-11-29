import { pickName } from '@/platforms/playlistName';

const set = (...n: string[]) => new Set(n);

describe('pickName', () => {
  it('keeps a name that is free', () => {
    expect(pickName('Music', set())).toBe('Music');
    expect(pickName('Music', set('Jazz'))).toBe('Music');
  });

  it('adds the lowest free number when the name is taken', () => {
    expect(pickName('Music', set('Music'))).toBe('Music (2)');
    expect(pickName('Music', set('Music', 'Music (2)'))).toBe('Music (3)');
    expect(pickName('Music', set('Music', 'Music (3)'))).toBe('Music (2)');
  });

  it('compares names exactly: case and spaces matter', () => {
    expect(pickName('Music', set('music', 'Music '))).toBe('Music');
  });

  it('cuts a long name with … so the number still fits in 150 characters', () => {
    const name = 'A'.repeat(150);
    const out = pickName(name, set(name));
    expect(out).toBe(`${'A'.repeat(145)}… (2)`);
    expect(out).toHaveLength(150);
  });

  it('cuts more when the number has two digits, and skips cut names that are taken', () => {
    const name = 'B'.repeat(148);
    const taken = set(name);
    for (let n = 2; n <= 9; n += 1) taken.add(`${'B'.repeat(145)}… (${n})`);
    const out = pickName(name, taken);
    expect(out).toBe(`${'B'.repeat(144)}… (10)`);
    expect(out).toHaveLength(150);
  });

  it('does not cut a name that fits with the number', () => {
    const name = 'C'.repeat(146);
    expect(pickName(name, set(name))).toBe(`${name} (2)`);
  });
});
