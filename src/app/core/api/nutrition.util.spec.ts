import { localDay, parseDecimal, shiftDay } from './nutrition.util';

describe('nutrition.util', () => {
  it('localDay usa el día local también de madrugada', () => {
    expect(localDay(new Date(2026, 11, 22, 0, 5))).toBe('2026-12-22');
    expect(localDay(new Date(2026, 0, 3, 23, 59))).toBe('2026-01-03');
  });

  it('shiftDay cruza mes, año y cambio de hora', () => {
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDay('2026-03-01', -1)).toBe('2026-02-28');
    expect(shiftDay('2026-03-29', 1)).toBe('2026-03-30');
  });

  it('parseDecimal acepta coma y rechaza lo demás', () => {
    expect(parseDecimal('3,6')).toBe(3.6);
    expect(parseDecimal(' 180 ')).toBe(180);
    for (const bad of ['', 'abc', '-5', '1e9', '1,2,3']) expect(parseDecimal(bad)).toBeNull();
  });
});
