import config from '../../app.config';
import { LANGUAGES, withFallback } from '@/strings';
import { resolveLanguage } from '@/strings/LanguageProvider';
import { en } from '@/strings/en';
import { es } from '@/strings/es';
import { fr } from '@/strings/fr';
import { hi } from '@/strings/hi';
import { pt } from '@/strings/pt';
import { vi } from '@/strings/vi';
import { zhHant } from '@/strings/zh-Hant';

const locale = (languageCode: string, languageRegionCode: string, languageScriptCode: string | null = null) =>
  ({ languageCode, languageRegionCode, languageScriptCode });

const english = locale('en', 'US');
const vietnamese = locale('vi', 'VN');
const unsupported = locale('de', 'DE');

it('uses a supported choice before the ordered phone languages', () => {
  expect(resolveLanguage('en', [vietnamese])).toBe('en');
  expect(resolveLanguage('vi', [english])).toBe('vi');
  expect(resolveLanguage('auto', [unsupported, vietnamese, english])).toBe('vi');
  expect(resolveLanguage('auto', [english, vietnamese])).toBe('en');
  expect(resolveLanguage('unknown', [vietnamese])).toBe('vi');
  expect(resolveLanguage('auto', [unsupported])).toBe('en');
});

it.each(['ES', 'MX', 'AR'])('uses Spanish for es-%s in Auto', (region) => {
  expect(resolveLanguage('auto', [unsupported, locale('es', region), english])).toBe('es');
});

it.each(['FR', 'CA', 'BE', 'SN'])('uses French for fr-%s before Vietnamese in Auto', (region) => {
  expect(resolveLanguage('auto', [unsupported, locale('fr', region), vietnamese])).toBe('fr');
});

it.each(['BR', 'PT', 'AO'])('uses Brazilian Portuguese for pt-%s in Auto', (region) => {
  expect(resolveLanguage('auto', [unsupported, locale('pt', region), english])).toBe('pt');
});

it.each(['IN', 'NP', 'US'])('uses Hindi for hi-%s in Auto', (region) => {
  expect(resolveLanguage('auto', [unsupported, locale('hi', region), english])).toBe('hi');
});

it('uses Chinese script before region and skips Simplified Chinese', () => {
  for (const region of ['HK', 'TW', 'MO']) {
    expect(resolveLanguage('auto', [locale('zh', region), english])).toBe('zh-Hant');
    expect(resolveLanguage('auto', [locale('zh', region, 'Hans'), vietnamese])).toBe('vi');
  }
  expect(resolveLanguage('auto', [locale('zh', 'CN', 'Hant'), english])).toBe('zh-Hant');
  expect(resolveLanguage('auto', [locale('zh', 'CN'), vietnamese])).toBe('vi');
});

it('uses each language’s count forms', () => {
  expect([0, 1, 2].map(en.videoCount)).toEqual(['0 videos', '1 video', '2 videos']);
  expect([0, 1, 2].map(es.videoCount)).toEqual(['0 videos', '1 video', '2 videos']);
  expect(es.youtube.moveButton(3, { channel: 2, playlist: 1 })).toBe('Mover 2 canales y 1 lista de reproducción');
  expect([0, 1, 2].map(fr.videoCount)).toEqual(['0 vidéo', '1 vidéo', '2 vidéos']);
  expect(fr.youtube.moveButton(3, { channel: 2, playlist: 1 })).toBe('Transférer 2 chaînes et 1 playlist');
  expect([0, 1, 2].map(hi.videoCount)).toEqual(['0 वीडियो', '1 वीडियो', '2 वीडियो']);
  expect([0, 1, 2].map(hi.continueLeft)).toEqual(['जारी रखें, 0 बाकी है', 'जारी रखें, 1 बाकी है', 'जारी रखें, 2 बाकी हैं']);
  expect([0, 1, 2].map(pt.videoCount)).toEqual(['0 vídeo', '1 vídeo', '2 vídeos']);
  expect(pt.youtube.moveButton(3, { channel: 2, playlist: 1 })).toBe('Mover 2 canais e 1 playlist');
  expect([0, 1, 2].map(zhHant.videoCount)).toEqual(['0 部影片', '1 部影片', '2 部影片']);
  expect(zhHant.youtube.moveButton(3, { channel: 2, playlist: 1 })).toBe('移轉 2 個頻道和 1 份播放清單');
  expect([0, 1, 2].map(vi.videoCount)).toEqual(['0 video', '1 video', '2 video']);
});

it.each(LANGUAGES)('keeps both agreement links exactly once in $code', ({ texts }) => {
  expect(texts.agree.split('{terms}')).toHaveLength(2);
  expect(texts.agree.split('{privacy}')).toHaveLength(2);
});

it('falls back for empty and missing texts', () => {
  const result = withFallback(en, { settings: '' });
  expect(result.settings).toBe(en.settings);
  expect(result.videoCount(2)).toBe('2 videos');
});

it('declares the same languages in native settings', () => {
  expect(config.plugins).toContainEqual(['expo-localization', {
    supportedLocales: LANGUAGES.map(({ code }) => code),
    supportsRTL: false,
  }]);
});
