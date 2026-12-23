import { en } from '@/strings/en';
import { reasonText, saveReasons, type Reason } from '@/strings/reason';

// What a row shows after its reasons were saved and read back.
const shown = (reasons: Reason[]) => reasonText(en, saveReasons(reasons) ?? null);

describe('reasons of a row', () => {
  it.each<[Reason, string]>([
    [{ key: 'accountDeleted' }, 'Account was deleted.'],
    [{ key: 'deletedOrPrivate' }, 'It was deleted or is private.'],
    [{ key: 'githubRefused' }, "GitHub didn't allow this one."],
    [{ key: 'githubListFailed' }, "GitHub couldn't make this list."],
    [{ key: 'blueskyRefused' }, "Bluesky didn't allow this one."],
    [{ key: 'blueskyNoAccess' }, "Magpie doesn't have access for this."],
    [{ key: 'youtubePlaylistRefused' }, "YouTube didn't allow this playlist."],
    [{ key: 'leftOut', n: 3 }, '3 left out'],
    [{ key: 'videosSkipped', n: 1 }, "1 video couldn't be added"],
    [{ key: 'movedAs', name: 'Music (2)' }, 'Moved as Music (2)'],
  ])('shows %j', (reason, text) => {
    expect(shown([reason])).toBe(text);
  });

  it('joins two reasons', () => {
    expect(shown([{ key: 'movedAs', name: 'Music (2)' }, { key: 'videosSkipped', n: 2 }])).toBe("Moved as Music (2) · 2 videos couldn't be added");
  });

  it('shows nothing when there is no reason', () => {
    expect(shown([])).toBeNull();
  });

  it('shows a sentence saved by an older version as it is', () => {
    expect(reasonText(en, '3 left out')).toBe('3 left out');
    expect(reasonText(en, 'Account was deleted.')).toBe('Account was deleted.');
  });

  it('skips a damaged reason and never shows a code', () => {
    const saved = JSON.stringify([{ key: 'unknown' }, { key: 'toString' }, { key: 'leftOut' }, { key: 'movedAs', name: 5 }, null, { key: 'accountDeleted' }]);
    expect(reasonText(en, saved)).toBe('Account was deleted.');
    expect(reasonText(en, '[{"key":"leftOut","n":"3"}]')).toBeNull();
  });
});
