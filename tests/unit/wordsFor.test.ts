import type { Driver, Words } from '@/platforms/driver';
import { wordsFor } from '@/platforms/wordsFor';
import type { StoredItem } from '@/store/progressStore';

const base = { searchPlaceholder: 'Search channels', needPick: 'Pick at least 1 channel', limitReached: 'Limit', later: 'Tomorrow' } as Words;
const item = (kind: string, picked = false) =>
  ({ itemId: kind, kind, title: kind, thumbnailUrl: null, data: null, work: null, picked, status: 'waiting', reason: null }) as StoredItem;
const driver = (withKind?: Words['withKind']) =>
  ({ words: { ...base, withKind }, kinds: [{ id: 'channel' }, { id: 'playlist' }] }) as unknown as Driver;

describe('wordsFor', () => {
  it('returns the words unchanged when the driver has no kind texts', () => {
    const d = driver();
    expect(wordsFor(d, [item('channel'), item('playlist')])).toEqual(d.words);
  });

  it('uses the playlist texts when the list has a playlist, picked or not, and keeps the rest', () => {
    const d = driver({ playlist: { searchPlaceholder: 'Search channels and playlists', limitReached: 'Limit with videos' } });
    const w = wordsFor(d, [item('channel', true), item('playlist', false)]);
    expect(w.searchPlaceholder).toBe('Search channels and playlists');
    expect(w.limitReached).toBe('Limit with videos');
    expect(w.needPick).toBe('Pick at least 1 channel');
    expect(w.later).toBe('Tomorrow');
  });

  it('keeps the default texts when the list has no item of that kind', () => {
    const d = driver({ playlist: { searchPlaceholder: 'Search channels and playlists' } });
    expect(wordsFor(d, [item('channel', true)]).searchPlaceholder).toBe('Search channels');
    expect(wordsFor(d, []).searchPlaceholder).toBe('Search channels');
  });
});
