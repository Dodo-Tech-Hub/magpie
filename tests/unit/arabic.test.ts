import '../arabicTrial';
import { en } from '@/strings/en';
import { ar, arabicPlural } from '@/strings/ar';
import { resolveLanguage } from '@/strings/LanguageProvider';

describe('Arabic in the trial build', () => {
  const locale = (languageCode: string, languageRegionCode: string) => ({ languageCode, languageRegionCode, languageScriptCode: null });
  const english = locale('en', 'GB');
  const unsupported = [locale('he', 'IL'), locale('fa', 'IR'), locale('ur', 'PK')];

  it.each(['EG', 'SA', 'MA', 'AE'])('uses ar-%s in phone order unless overridden', (region) => {
    const arabic = locale('ar', region);
    expect(resolveLanguage('auto', [...unsupported, arabic, english])).toBe('ar');
    expect(resolveLanguage('auto', [english, arabic])).toBe('en');
    expect(resolveLanguage('en', [arabic])).toBe('en');
    expect(resolveLanguage('ar', [english])).toBe('ar');
    expect(resolveLanguage('auto', unsupported)).toBe('en');
  });
});

it('supplies every English text before fallback is applied', () => {
  function check(base: object, translated: Record<string, unknown>) {
    for (const [key, value] of Object.entries(base)) {
      const text = translated[key];
      expect(typeof text).toBe(typeof value);
      if (typeof text === 'string') expect(text.trim()).not.toBe('');
      if (typeof value === 'object') check(value, text as Record<string, unknown>);
    }
  }
  check(en, ar);
});

it('keeps both agreement links exactly once and uses Arabic punctuation', () => {
  expect(ar.agree.split('{terms}')).toHaveLength(2);
  expect(ar.agree.split('{privacy}')).toHaveLength(2);
  expect(ar.agree).toContain('،');
  expect(ar.saveProgressTitle('GitHub')).toMatch(/؟$/);
  expect(ar.reminderAsk).toMatch(/؟$/);
});

// Each row gives the expected noun phrases in context, including the two different dual endings.
it.each([
  ['zero', [0], '0 عنصر', '0 قناة', '', '0 مقطع فيديو', ''],
  ['one', [1], 'عنصر واحد', 'قناة واحدة', 'قائمة تشغيل واحدة', 'مقطع فيديو واحد', 'دقيقة واحدة'],
  ['two', [2], 'عنصرين', 'قناتين', 'قائمتَي تشغيل', 'مقطعا فيديو', 'دقيقتين'],
  ['few', [3, 10, 103, 110], '# عناصر', '# قنوات', '# قوائم تشغيل', '# مقاطع فيديو', '# دقائق'],
  ['many', [11, 99, 111], '# عنصرًا', '# قناة', '# قائمة تشغيل', '# مقطع فيديو', '# دقيقة'],
  ['other', [100, 101, 102], '# عنصر', '# قناة', '# قائمة تشغيل', '# مقطع فيديو', '# دقيقة'],
] as const)('uses the %s form in each count-bearing sentence', (form, counts, items, channels, playlists, videos, minutes) => {
  for (const n of counts) {
    expect(arabicPlural(n)).toBe(form);
    const [item, channel, playlist, video, minute] = [items, channels, playlists, videos, minutes].map((phrase) => phrase.replace('#', String(n)));
    const subject = n === 2 ? 'عنصران' : item;
    const remaining = n ? `تبقّى ${subject}` : 'لم يتبقّ شيء';
    expect(ar.continueLeft(n)).toBe(`متابعة، ${remaining}`);
    expect(ar.continueLabel('YouTube', n)).toBe(`متابعة النقل على \u2068YouTube\u2069، ${remaining}`);
    expect(ar.itemsLeft('A', 'B', n)).toBe(`\u2068A\u2069 ← \u2068B\u2069 · ${remaining}`);
    expect(ar.github.moveButton(n, {})).toBe(`نقل ${item}`);
    expect(ar.bluesky.moveButton(n, {})).toBe(`نقل ${item}`);
    expect(ar.youtube.moveButton(n, { channel: n })).toBe(`نقل ${channel}`);
    expect(ar.youtube.moveButton(n, { playlist: n })).toBe(n ? `نقل ${playlist}` : 'نقل 0 قناة');
    expect(ar.videoCount(n)).toBe(video);
    expect(ar.reasons.videosSkipped(n)).toBe(n ? `تعذّرت إضافة ${n === 2 ? 'مقطعَي فيديو' : video}` : 'لم يُتخطَّ أي مقطع فيديو');
    expect(ar.reasons.leftOut(n)).toBe(n ? `تم استبعاد ${item}` : 'لم يُستبعد أي عنصر');
    expect(ar.timeLeftText(n * 60, 1, 300)).toBe(n ? `نحو ${minute}` : 'أقل من دقيقة');
    expect(ar.reloaded(n, n)).toBe(n ? `أُعيد التحميل. أُضيف ${subject}، وأُزيل ${subject}.` : 'أُعيد التحميل. لم يتغيّر شيء.');
    expect(ar.pickedCounter(n, 120)).toBe(`المحدّد: ${n} من 120`);
    expect(ar.videosDone(0, n)).toBe(`مقاطع الفيديو: 0 من ${n}`);
    expect(ar.summary({ moved: n, alreadyThere: n, couldntMove: n, waiting: n })).toBe(n
      ? `تم النقل: ${n} · موجود مسبقًا: ${n} · تعذّر النقل: ${n} · قيد الانتظار: ${n}`
      : 'تم النقل: 0');
  }
});

it('counts different kinds and outcomes independently and leaves out empty parts', () => {
  expect(ar.youtube.moveButton(3, { channel: 2, playlist: 1 })).toBe('نقل قناتين وقائمة تشغيل واحدة');
  expect(ar.youtube.moveButton(14, { channel: 3, playlist: 11 })).toBe('نقل 3 قنوات و11 قائمة تشغيل');
  expect(ar.reloaded(0, 2)).toBe('أُعيد التحميل. أُزيل عنصران.');
  expect(ar.reloaded(1, 11)).toBe('أُعيد التحميل. أُضيف عنصر واحد، وأُزيل 11 عنصرًا.');
  expect(ar.summary({ moved: 2, alreadyThere: 3, couldntMove: 0, waiting: 11 })).toBe('تم النقل: 2 · موجود مسبقًا: 3 · قيد الانتظار: 11');
  expect(ar.videosDone(2, 11)).toBe('مقاطع الفيديو: 2 من 11');
});

it('rounds up minutes and distinguishes a short wait from multiple sessions', () => {
  expect(ar.timeLeftText(59, 300, 300)).toBe('أقل من دقيقة');
  expect(ar.timeLeftText(61, 300, 300)).toBe('نحو دقيقتين');
  expect(ar.timeLeftText(59, 301, 300)).toBe('أكثر من جلسة واحدة');
});
