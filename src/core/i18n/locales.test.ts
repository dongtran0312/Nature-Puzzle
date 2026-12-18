import en from './locales/en.json';
import vi from './locales/vi.json';

function keys(obj: object, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object' ? keys(v as object, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe('locales', () => {
  it('vi và en có cùng bộ khóa', () => {
    expect(keys(en).sort()).toEqual(keys(vi).sort());
  });

  it('không có chuỗi rỗng', () => {
    for (const dict of [vi, en]) {
      for (const k of keys(dict)) {
        const v = k.split('.').reduce<unknown>((o, p) => (o as Record<string, unknown>)[p], dict);
        expect(typeof v === 'string' && v.length > 0).toBe(true);
      }
    }
  });
});
