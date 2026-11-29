import { act, fireEvent, screen } from '@testing-library/react-native';
import { ch } from './helpers';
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
