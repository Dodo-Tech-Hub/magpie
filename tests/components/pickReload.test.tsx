import { StyleSheet } from 'react-native';
import { fireEvent, screen } from '@testing-library/react-native';
import { GoogleSignin } from '../mocks/googleSignin';
import { ch, listMock, OLD } from './helpers';
import { setWindow } from './window';
import { channels, isPicked, resetYoutube, row, signInOld, youtubeWorld } from './youtubeWorld';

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
