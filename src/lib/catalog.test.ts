import { describe, expect, it } from 'vitest';
import { CATALOG, CATEGORIES, catalogFor, normName, searchCatalog } from './catalog';
const UNITS = ['strip', 'bottle', 'tube', 'box', 'piece']; // same as the medicine form

describe('common medicines list', () => {
  it('has every entry complete, with a known pack type and a price', () => {
    expect(CATALOG.length).toBeGreaterThan(150);
    for (const c of CATALOG) {
      expect(c.name, JSON.stringify(c)).not.toBe('');
      expect(c.generic, c.name).not.toBe('');
      expect(c.category, c.name).not.toBe('');
      expect(UNITS, c.name).toContain(c.unit);
      expect(Number.isFinite(c.mrp) && c.mrp > 0, c.name).toBe(true);
    }
  });

  it('has no duplicate names', () => {
    const names = CATALOG.map((c) => normName(c.name));
    expect(new Set(names).size).toBe(names.length);
  });

  it('marks diabetes, BP and thyroid medicines as long-term', () => {
    expect(catalogFor('Telma 40')?.chronic).toBe(true);
    expect(catalogFor('thyronorm 50')?.chronic).toBe(true);
    expect(catalogFor('Dolo 650')?.chronic).toBe(false);
    expect(CATEGORIES).toContain('Diabetes');
  });

  it('finds a brand however it is typed', () => {
    expect(searchCatalog('pan d')[0].name).toBe('Pan-D');
    expect(searchCatalog('DOLO')[0].name).toBe('Dolo 650');
  });

  it('finds brands by the salt name', () => {
    const names = searchCatalog('paracetamol').map((c) => c.name);
    expect(names).toContain('Dolo 650');
    expect(names).toContain('Calpol 500');
  });

  it('limits results to the chosen category', () => {
    const list = searchCatalog('', 'Thyroid');
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((c) => c.category === 'Thyroid')).toBe(true);
  });
});
