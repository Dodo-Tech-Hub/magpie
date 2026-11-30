import { Alert } from 'react-native';
import * as Notifications from 'expo-notifications';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ApiError } from '@/api/youtube';
import { listPlaylistVideos } from '@/api/youtubePlaylists';
import { GoogleSignin } from '../mocks/googleSignin';
import { answerAlert, ch, listMock, NEW, nextSignIn, OLD } from './helpers';
import { setWindow } from './window';
import { channels, headings, isPicked, resetYoutube, row, signInNew, signInOld, vids, youtubeWorld } from './youtubeWorld';

jest.mock('@/api/youtube', () => ({
  ...jest.requireActual('@/api/youtube'),
  listMySubscriptions: jest.fn(),
  subscribe: jest.fn(),
}));
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => require('./window').mockWindow,
}));

let w: ReturnType<typeof youtubeWorld>;

beforeEach(async () => {
  await resetYoutube();
  w = youtubeWorld();
  setWindow(400);
});

const fill = () => {
  w.oldChannels = [ch('a', 'Alpha'), ch('b', 'Beta')];
  w.oldPlaylists = [
    { id: 'PL1', title: 'Music', videos: vids(24) },
    { id: 'PL2', title: 'Jazz', videos: ['j1'] },
  ];
  channels(w);
};

describe.each([
  ['Compact', 400],
  ['Medium', 700],
])('Pick with playlists, %s window', (_name, width) => {
  beforeEach(() => setWindow(width));

  it('shows a Channels and a Playlists section with counts, channels picked and playlists not', async () => {
    fill();
    await signInOld();
    expect(headings()).toEqual(['Channels, 2', 'Playlists, 2']);
    expect(isPicked('Alpha')).toBe(true);
    expect(isPicked('Beta')).toBe(true);
    expect(isPicked('Music')).toBe(false);
    expect(isPicked('Jazz')).toBe(false);
    expect(screen.getByLabelText('Music, 24 videos')).toBeTruthy();
    expect(screen.getByLabelText('Jazz, 1 video')).toBeTruthy();
    expect(screen.getByText('2 of 4 picked')).toBeTruthy();
  });

  it('shows a plain list with no heading when there are only playlists', async () => {
    fill();
    w.oldChannels = [];
    await signInOld();
    expect(headings()).toEqual([]);
    expect(row('Music')).toBeTruthy();
  });
});

describe('the Move button and the search box', () => {
  it('names both kinds, then only the kind that is picked, and the search box names both kinds', async () => {
    fill();
    await signInOld();
    expect(screen.getByLabelText('Move 2 channels')).toBeTruthy();
    await fireEvent.press(row('Music'));
    expect(screen.getByLabelText('Move 2 channels and 1 playlist')).toBeTruthy();
    await fireEvent.press(row('Jazz'));
    expect(screen.getByLabelText('Move 2 channels and 2 playlists')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('All Channels'));
    expect(screen.getByLabelText('Move 2 playlists')).toBeTruthy();
    expect(screen.getByLabelText('Search channels and playlists')).toBeTruthy();
  });

  it('says what to do when nothing is picked', async () => {
    fill();
    await signInOld();
    await signInNew();
    // Playlists are not picked, so the first press picks everything and the second picks nothing.
    await fireEvent.press(screen.getByLabelText('All'));
    await fireEvent.press(screen.getByLabelText('All'));
    await fireEvent.press(screen.getByRole('button', { name: /^Move/ }));
    expect(await screen.findByText('Pick at least 1 channel or playlist')).toBeTruthy();
  });
});

describe('moving playlists', () => {
  it('moves the channels first, then the playlists in the order shown, with the same name, description, privacy, and video order', async () => {
    fill();
    w.oldPlaylists[0].privacy = 'unlisted';
    w.oldPlaylists[0].description = 'Road trip songs';
    await signInOld();
    await fireEvent.press(row('Music'));
    await fireEvent.press(row('Jazz'));
    await signInNew();
    await fireEvent.press(screen.getByLabelText('Move 2 channels and 2 playlists'));
    expect(await screen.findByText('4 moved')).toBeTruthy();
    // Playlists are listed by name, A to Z: Jazz, then Music.
    expect(w.order.filter((o) => !o.startsWith('add:'))).toEqual(['channel:a', 'channel:b', 'make:Jazz', 'make:Music']);
    expect(w.made.map((m) => [m.title, m.description, m.privacy, m.videos])).toEqual([
      ['Jazz', 'About Jazz', 'private', ['j1']],
      ['Music', 'Road trip songs', 'unlisted', vids(24)],
    ]);
  });

  it('shows Moving… and how many videos are done while a playlist is copied', async () => {
    fill();
    let release!: () => void;
    const held = new Promise<void>((r) => (release = r));
    w.onAdd = async (_pl, _v, nth) => {
      if (nth === 9) await held;
      return undefined;
    };
    await signInOld();
    await fireEvent.press(row('Music'));
    await signInNew();
    await fireEvent.press(screen.getByLabelText('Move 2 channels and 1 playlist'));
    expect(await screen.findByText('8 of 24 videos')).toBeTruthy();
    // The row tag and the button both say it.
    expect(screen.getAllByText('Moving…')).toHaveLength(2);
    await act(async () => release());
    expect(await screen.findByText('3 moved')).toBeTruthy();
  });
});

describe('the daily limit and Continue', () => {
  beforeEach(() => {
    // The first time the limit is hit, the app asks about reminders.
    answerAlert(jest.spyOn(Alert, 'alert'), 'No');
  });

  const start = async (titles = ['Music'], videos = [30, 5]) => {
    w.oldChannels = [];
    w.oldPlaylists = titles.map((title, i) => ({ id: `PL${i}`, title, videos: vids(videos[i]) }));
    channels(w);
    w.limitAfterAdds = 10;
    await signInOld();
    for (const t of titles) await fireEvent.press(row(t));
    await signInNew();
    await fireEvent.press(screen.getByLabelText(`Move ${titles.length} playlist${titles.length === 1 ? '' : 's'}`));
    await screen.findByText("YouTube lets Magpie move only some channels and videos each day. Today's limit is reached.");
  };

  it('asks about reminders and schedules one in words that name the videos and the playlists', async () => {
    answerAlert(jest.spyOn(Alert, 'alert'), 'Yes');
    (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false, canAskAgain: true });
    (Notifications.requestPermissionsAsync as jest.Mock).mockImplementation(async () => {
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true, canAskAgain: true });
      return { granted: true };
    });
    await start();
    const question = (Alert.alert as jest.Mock).mock.calls[0][1] as string;
    expect(question).toContain("YouTube lets Magpie move only some channels and videos each day. Today's limit is reached.");
    const scheduled = Notifications.scheduleNotificationAsync as jest.Mock;
    await waitFor(() => expect(scheduled).toHaveBeenCalledTimes(1));
    expect(scheduled.mock.calls[0][0].content.body).toBe(
      'You can move the rest of your channels and playlists now.',
    );
  });

  it('shows Tomorrow with how far the playlist got, and Continue goes on in the same copy with every video once', async () => {
    await start();
    expect(screen.getByText('Tomorrow')).toBeTruthy();
    expect(screen.getByText('10 of 30 videos')).toBeTruthy();
    expect(w.made).toHaveLength(1);
    w.limitAfterAdds = Infinity;
    await fireEvent.press(screen.getByLabelText('Continue'));
    expect(await screen.findByText('1 moved')).toBeTruthy();
    expect(w.made).toHaveLength(1);
    expect(w.made[0].videos).toEqual(vids(30));
  });

  it('keeps how far the playlist got when the flow is left and opened again from Home, and Continue goes on from there', async () => {
    await start();
    w.limitAfterAdds = Infinity;
    await fireEvent.press(screen.getByLabelText('Home'));
    await fireEvent.press(await screen.findByLabelText('Continue YouTube, 1 left'));
    expect(await screen.findByText('Sign in to new.me@gmail.com to keep going.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('tab', { name: 'Pick' }));
    expect(await screen.findByText('10 of 30 videos')).toBeTruthy();
    expect(screen.getByText('Tomorrow')).toBeTruthy();
    listMock.mockResolvedValueOnce([]);
    await fireEvent.press(screen.getByRole('tab', { name: 'To' }));
    nextSignIn('new');
    await fireEvent.press(screen.getByLabelText('Sign in with Google: New account'));
    await fireEvent.press(await screen.findByLabelText('Move 1 playlist'));
    expect(await screen.findByText('1 moved')).toBeTruthy();
    expect(w.made).toHaveLength(1);
    expect(w.made[0].videos).toEqual(vids(30));
  });

  it('skips a half-copied playlist that is unpicked, keeps its count, and goes on in the same copy when it is picked again', async () => {
    // Jazz (30 videos) stops after 10. Music (5 videos) waits for tomorrow.
    await start(['Jazz', 'Music']);
    w.limitAfterAdds = Infinity;
    await fireEvent.press(row('Jazz'));
    expect(isPicked('Jazz')).toBe(false);
    expect(screen.getByLabelText('Jazz, 10 of 30 videos')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Continue'));
    expect(await screen.findByText('1 moved')).toBeTruthy();
    // Only Music moved. The half copy of Jazz is untouched.
    expect(w.made.map((m) => [m.title, m.videos.length])).toEqual([['Jazz', 10], ['Music', 5]]);
    await fireEvent.press(row('Jazz'));
    await fireEvent.press(screen.getByLabelText('Move 1 playlist'));
    expect(await screen.findByText('2 moved')).toBeTruthy();
    expect(w.made.map((m) => [m.title, m.videos.length])).toEqual([['Jazz', 30], ['Music', 5]]);
    expect(w.made[0].videos).toEqual(vids(30));
  });
});

describe('videos that cannot be added, and playlists that cannot be made', () => {
  it('ends Moved and says how many videos could not be added, and counts the playlist as moved', async () => {
    w.oldChannels = [];
    w.oldPlaylists = [{ id: 'PL1', title: 'Music', videos: [...vids(8), { id: 'gone1', privacy: 'private' }, { id: 'gone2', privacy: 'private' }] }];
    channels(w);
    await signInOld();
    expect(screen.getByLabelText('Music, 10 videos')).toBeTruthy();
    await fireEvent.press(row('Music'));
    await signInNew();
    await fireEvent.press(screen.getByLabelText('Move 1 playlist'));
    expect(await screen.findByText('1 moved')).toBeTruthy();
    expect(screen.getByText('Moved')).toBeTruthy();
    expect(screen.getByText("2 videos couldn't be added")).toBeTruthy();
    expect(w.made[0].videos).toEqual(vids(8));
  });

  it('shows Couldn\'t move when a playlist cannot be made, and still moves the next one', async () => {
    w.oldChannels = [];
    w.oldPlaylists = [
      { id: 'PL1', title: 'Jazz', videos: vids(2) },
      { id: 'PL2', title: 'Music', videos: vids(2, 'm') },
    ];
    channels(w);
    let makes = 0;
    const { makePlaylist } = jest.requireMock('@/api/youtubePlaylists');
    const original = makePlaylist.getMockImplementation();
    makePlaylist.mockImplementation(async (t: string, input: { title: string }) => (++makes === 1 ? { kind: 'refused' } : original(t, input)));
    await signInOld();
    await fireEvent.press(row('Jazz'));
    await fireEvent.press(row('Music'));
    await signInNew();
    await fireEvent.press(screen.getByLabelText('Move 2 playlists'));
    expect(await screen.findByText("1 moved · 1 couldn't move")).toBeTruthy();
    expect(screen.getByText("Couldn't move")).toBeTruthy();
    expect(screen.getByText("YouTube didn't allow this playlist.")).toBeTruthy();
    expect(w.made.map((m) => m.title)).toEqual(['Music']);
  });
});

describe('picking fast', () => {
  beforeEach(async () => {
    w.oldChannels = [ch('a', 'Alpha'), ch('b', 'Beta')];
    w.oldPlaylists = [
      { id: 'PL1', title: 'Alpha Mix', videos: vids(3) },
      { id: 'PL2', title: 'Jazz', videos: vids(3) },
    ];
    channels(w);
    await signInOld();
  });

  it('search shows the channels and the playlists that match, each in its section', async () => {
    await fireEvent.changeText(screen.getByLabelText('Search channels and playlists'), 'alpha');
    expect(headings()).toEqual(['Channels, 1', 'Playlists, 1']);
    expect(row('Alpha')).toBeTruthy();
    expect(row('Alpha Mix')).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: /^Beta/ })).toBeNull();
    expect(screen.queryByRole('checkbox', { name: /^Jazz/ })).toBeNull();
  });

  it('the Playlists section All picks the playlists and leaves the channels as they are', async () => {
    await fireEvent.press(row('Beta'));
    await fireEvent.press(screen.getByLabelText('All Playlists'));
    expect([isPicked('Alpha'), isPicked('Beta'), isPicked('Alpha Mix'), isPicked('Jazz')]).toEqual([true, false, true, true]);
    await fireEvent.press(screen.getByLabelText('All Playlists'));
    expect([isPicked('Alpha'), isPicked('Beta'), isPicked('Alpha Mix'), isPicked('Jazz')]).toEqual([true, false, false, false]);
  });

  it('the list All and the counter cover both kinds', async () => {
    expect(screen.getByText('2 of 4 picked')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('All'));
    expect(screen.getByText('4 of 4 picked')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('All'));
    expect(screen.getByText('0 of 4 picked')).toBeTruthy();
  });

  it('a section heading closes and opens its section', async () => {
    await fireEvent.press(screen.getByRole('button', { name: 'Playlists, 2' }));
    expect(screen.queryByRole('checkbox', { name: /^Jazz/ })).toBeNull();
    expect(row('Alpha')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Playlists, 2' }));
    expect(row('Jazz')).toBeTruthy();
  });
});

describe('names on the new account', () => {
  it('numbers a copy whose name is taken, says so on the row, and leaves the playlist that was there alone', async () => {
    w.oldChannels = [];
    w.oldPlaylists = [{ id: 'PL1', title: 'Music', videos: vids(2) }];
    w.newNames = ['Music'];
    channels(w);
    await signInOld();
    await fireEvent.press(row('Music'));
    await signInNew();
    await fireEvent.press(screen.getByLabelText('Move 1 playlist'));
    expect(await screen.findByText('1 moved')).toBeTruthy();
    expect(screen.getByText('Moved as Music (2)')).toBeTruthy();
    expect(w.made.map((m) => m.title)).toEqual(['Music (2)']);
    expect(w.made[0].videos).toEqual(vids(2));
  });
});

describe('first load when a playlist cannot be read (spec 020 keeps this as it was)', () => {
  it('leaves that playlist out and says some items could not load', async () => {
    fill();
    (listPlaylistVideos as jest.Mock).mockRejectedValueOnce(new ApiError('retry'));
    await signInOld();
    expect(screen.queryByRole('checkbox', { name: /^Music(,|$)/ })).toBeNull();
    expect(row('Jazz')).toBeTruthy();
    expect(screen.getByText("Some items couldn't load. The rest can still move.")).toBeTruthy();
  });
});

describe('Reload keeps saved progress (spec 020)', () => {
  const LIMIT = "YouTube lets Magpie move only some channels and videos each day. Today's limit is reached.";

  beforeEach(() => answerAlert(jest.spyOn(Alert, 'alert'), 'No'));

  // Alpha moves. Music (30 videos) stops after 10 at the daily limit. Zebra (5 videos) has not started.
  const stopAtLimit = async () => {
    w.oldChannels = [ch('a', 'Alpha')];
    w.oldPlaylists = [
      { id: 'PL1', title: 'Zebra', videos: vids(5, 'z') },
      { id: 'PL2', title: 'Music', videos: vids(30) },
    ];
    channels(w);
    w.limitAfterAdds = 10;
    await signInOld();
    await fireEvent.press(row('Music'));
    await fireEvent.press(row('Zebra'));
    await signInNew();
    await fireEvent.press(screen.getByLabelText('Move 1 channel and 2 playlists'));
    await screen.findByText(LIMIT);
  };

  // The old account is the signed-in one again, as after the old sign-in a reload may ask for. Next reads give `old`.
  const asOld = (oldChannels: ReturnType<typeof ch>[]) => {
    w.oldChannels = oldChannels;
    GoogleSignin.getCurrentUser.mockReturnValue({ user: { id: OLD.id } });
    w.readAs('old');
    listMock.mockReset();
    listMock.mockResolvedValueOnce(oldChannels).mockResolvedValue([]);
  };
  const reload = async () => {
    const before = w.order.length;
    await fireEvent.press(screen.getByRole('button', { name: 'Reload' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Reload' }).props.accessibilityState.disabled).toBe(false));
    expect(w.order.length).toBe(before);
  };

  it('keeps Moved, Tomorrow, and a half-copied playlist, and Continue adds only the saved videos 11 to 30 to the same copy', async () => {
    await stopAtLimit();
    expect(screen.getByLabelText('Music, 10 of 30 videos')).toBeTruthy();
    // On the old account: Alpha is unfollowed, Delta is new, and Music gained one video and lost another.
    w.oldPlaylists[1].videos = ['new1', ...vids(30).slice(2)];
    asOld([ch('d', 'Delta')]);
    await reload();
    expect(await screen.findByText('Reloaded. 1 new.')).toBeTruthy();
    expect(screen.getByLabelText('Music, 10 of 30 videos')).toBeTruthy();
    expect(row('Alpha')).toBeTruthy();
    expect(screen.getByText(/^1 moved/)).toBeTruthy();
    expect(isPicked('Delta')).toBe(true);
    expect(isPicked('Music')).toBe(true);
    // The reload signed the new account out, so Continue asks for it again, then goes on from the saved list, not from the changed old list.
    w.limitAfterAdds = Infinity;
    w.readAs('new');
    GoogleSignin.getCurrentUser.mockReturnValue({ user: { id: NEW.id } });
    listMock.mockReset();
    listMock.mockResolvedValue([]);
    await fireEvent.press(screen.getByLabelText('Continue'));
    nextSignIn('new');
    await fireEvent.press(await screen.findByLabelText('Sign in with Google: New account'));
    await fireEvent.press(await screen.findByRole('button', { name: /^(Move|Continue)/ }));
    expect(await screen.findByText(/^4 moved/)).toBeTruthy();
    expect(w.made.filter((m) => m.title === 'Music')).toHaveLength(1);
    expect(w.made.find((m) => m.title === 'Music')!.videos).toEqual(vids(30));
  });

  it('keeps an unpicked half-copied playlist unpicked', async () => {
    await stopAtLimit();
    await fireEvent.press(row('Music'));
    asOld([ch('a', 'Alpha')]);
    await reload();
    expect(isPicked('Music')).toBe(false);
    expect(screen.getByLabelText('Music, 10 of 30 videos')).toBeTruthy();
  });

  it('gives a playlist that has not started its new video count', async () => {
    await stopAtLimit();
    expect(screen.getByLabelText('Zebra, 5 videos')).toBeTruthy();
    w.oldPlaylists[0].videos = vids(8, 'z');
    asOld([ch('a', 'Alpha')]);
    await reload();
    expect(await screen.findByLabelText('Zebra, 8 videos')).toBeTruthy();
  });

  it('drops a half-copied playlist that is gone from the old account, counts it as gone, and leaves its copy on the new account', async () => {
    await stopAtLimit();
    w.oldPlaylists = w.oldPlaylists.filter((p) => p.title !== 'Music');
    asOld([ch('a', 'Alpha')]);
    await reload();
    expect(await screen.findByText('Reloaded. 1 gone.')).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: /^Music/ })).toBeNull();
    expect(w.made.find((m) => m.title === 'Music')!.videos).toHaveLength(10);
  });
});
