import { Alert, StyleSheet } from 'react-native';
import { act } from '@testing-library/react-native';
import { ApiError } from '@/api/youtube';
import { listMyPlaylists, listPlaylistVideos } from '@/api/youtubePlaylists';
import { fireEvent, screen } from '@testing-library/react-native';
import { GoogleSignin, mockUser, signInAs } from '../mocks/googleSignin';
import { answerAlert, ch, listMock, nextSignIn, OLD } from './helpers';
import { setWindow } from './window';
import { channels, isPicked, resetYoutube, row, signInNew, signInOld, vids, youtubeWorld } from './youtubeWorld';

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

// Opens Pick with the old account signed in, so Reload can read at once. Later reads give the fresh list in w.oldChannels.
async function openPick() {
  w.oldChannels = [ch('a', 'Alpha'), ch('b', 'Beta'), ch('c', 'Gamma')];
  channels(w);
  await signInOld();
  GoogleSignin.getCurrentUser.mockReturnValue({ user: { id: OLD.id } });
  listMock.mockReset();
  listMock.mockImplementation(async () => w.oldChannels);
}

const reloadButton = () => screen.getByRole('button', { name: /^Reload/ });

describe('the Reload button', () => {
  it('is a labelled button in the tool row, with a hint and a target of at least 48 points', async () => {
    await openPick();
    const b = screen.getByRole('button', { name: 'Reload' });
    expect(b.props.accessibilityHint).toBe('Reads the list from your old account again.');
    const style = StyleSheet.flatten(b.props.style);
    expect(style.minHeight).toBeGreaterThanOrEqual(48);
    expect(style.minWidth).toBeGreaterThanOrEqual(48);
    expect(screen.getByText('Reload')).toBeTruthy();
  });

  it('is not inside the list, and the list has no pull-down reload', async () => {
    await openPick();
    let list = row('Alpha') as { type: unknown; parent: unknown; props: Record<string, unknown> } | null;
    while (list && String(list.type) !== 'RCTScrollView') list = list.parent as typeof list;
    expect(list).toBeTruthy();
    expect(list!.props.refreshControl).toBeUndefined();
    expect(list!.props.onRefresh).toBeUndefined();
  });

  it('never reads the old list by itself', async () => {
    await openPick();
    await fireEvent.press(screen.getByRole('tab', { name: 'To' }));
    await fireEvent.press(screen.getByRole('tab', { name: 'Pick' }));
    expect(listMock).not.toHaveBeenCalled();
  });
});

describe('after a tap', () => {
  it('adds new items, removes gone ones, keeps other picks, and shows the result line', async () => {
    await openPick();
    await fireEvent.press(row('Beta'));
    expect(isPicked('Beta')).toBe(false);
    w.oldChannels = [ch('a', 'Alpha'), ch('b', 'Beta'), ch('d', 'Delta')];
    await fireEvent.press(reloadButton());
    const line = await screen.findByText('Reloaded. 1 new, 1 gone.');
    expect(line.props.accessibilityLiveRegion).toBe('polite');
    expect(screen.queryByRole('checkbox', { name: /^Gamma/ })).toBeNull();
    expect(isPicked('Delta')).toBe(true);
    expect(isPicked('Alpha')).toBe(true);
    expect(isPicked('Beta')).toBe(false);
    expect(screen.getByText('2 of 3 picked')).toBeTruthy();
  });

  it('says nothing changed when nothing changed', async () => {
    await openPick();
    await fireEvent.press(reloadButton());
    expect(await screen.findByText('Reloaded. Nothing changed.')).toBeTruthy();
  });

  it('clears the line at the next action on Pick', async () => {
    await openPick();
    await fireEvent.press(reloadButton());
    await screen.findByText('Reloaded. Nothing changed.');
    await fireEvent.press(row('Alpha'));
    expect(screen.queryByText('Reloaded. Nothing changed.')).toBeNull();
  });

  it('keeps the search text', async () => {
    await openPick();
    await fireEvent.changeText(screen.getByLabelText('Search channels'), 'alp');
    w.oldChannels = [ch('a', 'Alpha'), ch('e', 'Alphabet')];
    await fireEvent.press(reloadButton());
    await screen.findByText('Reloaded. 1 new, 2 gone.');
    expect(screen.getByLabelText('Search channels').props.value).toBe('alp');
    expect(row('Alphabet')).toBeTruthy();
  });
});

describe('while it reads', () => {
  it('shows the busy button, keeps the list, and locks Move, picks, and the All box, but not search', async () => {
    await openPick();
    let finish!: (v: unknown) => void;
    listMock.mockImplementation(() => new Promise((r) => (finish = r)));
    await fireEvent.press(reloadButton());
    const busy = await screen.findByRole('button', { name: 'Reloading…' });
    expect(busy.props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText('Reloading…')).toBeTruthy();
    expect(row('Alpha').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByRole('checkbox', { name: 'All' }).props.accessibilityState.disabled).toBe(true);
    expect(screen.getByRole('button', { name: /^Move/ }).props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(screen.getByLabelText('Search channels'), 'alp');
    expect(screen.getByLabelText('Search channels').props.value).toBe('alp');
    await act(async () => finish(w.oldChannels));
    expect(await screen.findByText('Reloaded. Nothing changed.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reload' }).props.accessibilityState.disabled).toBe(false);
  });
});

describe('when the read fails', () => {
  it.each([
    ['no internet', new ApiError('retry'), "No internet. Try again when you're online."],
    ['a platform limit', new ApiError('tomorrow'), /Today's limit is reached/],
    ['any other failure', new ApiError('auth'), "Sign-in didn't finish. Try again."],
  ])('shows the matching message and leaves the list as it was after %s', async (_name, error, text) => {
    await openPick();
    listMock.mockRejectedValue(error);
    await fireEvent.press(reloadButton());
    expect(await screen.findByText(text)).toBeTruthy();
    expect(screen.getByText('3 of 3 picked')).toBeTruthy();
    expect(screen.queryByText(/^Reloaded/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Reload' }).props.accessibilityState.disabled).toBe(false);
  });
});

describe('when only part of the read works', () => {
  const PARTIAL = "Some items couldn't load. The rest were reloaded.";
  const openWithPlaylists = async () => {
    w.oldChannels = [ch('a', 'Alpha')];
    w.oldPlaylists = [{ id: 'PL1', title: 'Music', videos: vids(24) }];
    channels(w);
    await signInOld();
    GoogleSignin.getCurrentUser.mockReturnValue({ user: { id: OLD.id } });
    listMock.mockReset();
    w.readAs('old');
  };

  it('keeps a playlist\'s saved videos when its videos fail, still updates its name, and says so', async () => {
    await openWithPlaylists();
    listMock.mockResolvedValue([ch('a', 'Alpha')]);
    w.oldPlaylists = [{ id: 'PL1', title: 'Music 2', videos: vids(40) }];
    (listPlaylistVideos as jest.Mock).mockRejectedValueOnce(new ApiError('retry'));
    await fireEvent.press(reloadButton());
    expect(await screen.findByText(PARTIAL)).toBeTruthy();
    expect(screen.getByLabelText('Music 2, 24 videos')).toBeTruthy();
    expect(screen.queryByText(/^Reloaded/)).toBeNull();
  });

  it('keeps the playlists when the playlist list fails, and still reloads the channels', async () => {
    await openWithPlaylists();
    listMock.mockResolvedValue([ch('a', 'Alpha'), ch('b', 'Beta')]);
    (listMyPlaylists as jest.Mock).mockReset().mockRejectedValue(new ApiError('retry'));
    await fireEvent.press(reloadButton());
    expect(await screen.findByText(PARTIAL)).toBeTruthy();
    expect(row('Beta')).toBeTruthy();
    expect(screen.getByLabelText('Music, 24 videos')).toBeTruthy();
  });
});

describe('when the old account has nothing left', () => {
  it('shows the empty message and no Move button when nothing was moved', async () => {
    await openPick();
    w.oldChannels = [];
    await fireEvent.press(reloadButton());
    expect(await screen.findByText('Reloaded. 3 gone.')).toBeTruthy();
    expect(screen.getByText("This account doesn't follow any channels yet")).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Move/ })).toBeNull();
  });

  it('keeps rows that were moved and removes the rest', async () => {
    w.oldChannels = [ch('a', 'Alpha'), ch('b', 'Beta')];
    channels(w);
    await signInOld();
    await fireEvent.press(row('Beta'));
    await signInNew();
    await fireEvent.press(screen.getByLabelText('Move 1 channel'));
    await screen.findByText(/^1 moved/);
    GoogleSignin.getCurrentUser.mockReturnValue({ user: { id: OLD.id } });
    listMock.mockReset();
    listMock.mockResolvedValue([]);
    w.oldChannels = [];
    await fireEvent.press(reloadButton());
    expect(await screen.findByText('Reloaded. 1 gone.')).toBeTruthy();
    expect(row('Alpha')).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: /^Beta/ })).toBeNull();
  });
});

describe('one account at a time (YouTube)', () => {
  const WARNING = "You'll need to sign in to your new account again after this.";

  // Both accounts have signed in, so the new account is the one Google holds.
  const bothSignedIn = async () => {
    w.oldChannels = [ch('a', 'Alpha')];
    channels(w);
    await signInOld();
    await signInNew();
    listMock.mockReset();
    listMock.mockImplementation(async () => w.oldChannels);
  };
  // The next Google sign-in ends with the old account held, as the real one does.
  const oldSignsIn = () =>
    GoogleSignin.signIn.mockImplementationOnce(async () => {
      GoogleSignin.getCurrentUser.mockReturnValue({ user: { id: OLD.id } });
      return { type: 'success' as const, data: { user: { ...OLD, familyName: null, givenName: null }, scopes: [], idToken: null, serverAuthCode: null } };
    });

  it('warns first, and Cancel changes nothing', async () => {
    await bothSignedIn();
    const alert = answerAlert(jest.spyOn(Alert, 'alert'), 'Cancel');
    const signIns = GoogleSignin.signIn.mock.calls.length;
    await fireEvent.press(screen.getByRole('button', { name: 'Reload' }));
    expect(alert.mock.calls[0][0]).toBe(WARNING);
    expect(GoogleSignin.signIn.mock.calls.length).toBe(signIns);
    expect(listMock).not.toHaveBeenCalled();
    expect(screen.queryByText(/^Reloaded/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Reload' }).props.accessibilityState.disabled).toBe(false);
    await fireEvent.press(screen.getByRole('tab', { name: 'To' }));
    expect(screen.queryByLabelText('Sign in with Google: New account')).toBeNull();
  });

  it('goes on after Go on, reloads, then asks for the same new account again and refuses another one', async () => {
    await bothSignedIn();
    answerAlert(jest.spyOn(Alert, 'alert'), 'Go on');
    oldSignsIn();
    w.oldChannels = [ch('a', 'Alpha'), ch('b', 'Beta')];
    await fireEvent.press(screen.getByRole('button', { name: 'Reload' }));
    expect(await screen.findByText('Reloaded. 1 new.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('tab', { name: 'To' }));
    signInAs(mockUser('other-id', 'other@gmail.com'));
    await fireEvent.press(await screen.findByLabelText('Sign in with Google: New account'));
    expect(await screen.findByText('This one needs new.me@gmail.com. Pick that account.')).toBeTruthy();
    // The progress stays with its new account: signing in to it goes on where it was.
    GoogleSignin.getCurrentUser.mockReturnValue({ user: { id: 'new-id' } });
    nextSignIn('new');
    listMock.mockResolvedValue([]);
    await fireEvent.press(screen.getByLabelText('Sign in with Google: New account'));
    expect(await screen.findByRole('button', { name: /^Move/ })).toBeTruthy();
    expect(row('Beta')).toBeTruthy();
  });
});
