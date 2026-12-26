import { withFallback } from '@/strings';
import { ar } from '@/strings/ar';
import { cleanHandle, isolate, ltr, nameInLtr } from '@/strings/direction';
import { en } from '@/strings/en';
import { reasonText, saveReasons } from '@/strings/reason';

it.each([
  '123', 'GitHub', '@old_name', 'A.B-C', 'Music (2)', 'user/repo', 'alice@example.org',
  'أغاني', 'القناة 123', '123 قناة', 'أغاني (2)', 'كتب / Books', 'Music - فن',
  'ABC مرحبا 2026', '١٢٣ أغنية', 'س.س', 'علي!', '🌙 ليلى', 'תיקייה (3)', 'سؤال؟',
])('isolates %s only for display and keeps the original saved name', (name) => {
  const saved = saveReasons([{ key: 'movedAs', name }])!;
  expect(JSON.parse(saved)).toEqual([{ key: 'movedAs', name }]);
  expect(reasonText(ar, saved)).toBe(`تم النقل باسم \u2068${name}\u2069`);
  expect(reasonText(en, saved)).toBe(en.reasons.movedAs(nameInLtr(name)));
  expect(ar.itemsLeft(name, 'B', 2)).toBe(`${isolate(name)} ← ${isolate('B')} · تبقّى عنصران`);
  expect(ar.saveProgressTitle(name)).toContain(isolate(name) + '؟');
});

it('keeps mixed names together in English fallback and Latin codes inside Arabic punctuation', () => {
  const fallback = withFallback(en, { settings: '' });
  expect(fallback.settings).toBe('Settings');
  expect(reasonText(fallback, saveReasons([{ key: 'movedAs', name: 'فن (2)' }])!)).toBe('Moved as \u2068فن (2)\u2069');
  expect(nameInLtr('Music (2)')).toBe('Music (2)');
  expect(ltr('ABC-123')).toBe('\u2066ABC-123\u2069');
  expect(ar.wrongAccount('@new')).toContain('\u2066@new\u2069.');
  expect(ar.github.notAffiliated).toContain('\u2066GitHub, Inc.\u2069 علامة');
});

it('removes only Bidi_Control from usernames', () => {
  expect(cleanHandle('\u061c\u200e\u200f@na\u202a\u202b\u202c\u202d\u202eme.\u2066\u2067\u2068\u2069example')).toBe('@name.example');
  expect(cleanHandle('a\u200db-12')).toBe('a\u200db-12');
});
