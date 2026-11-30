import { Alert, type AlertButton } from 'react-native';
import { patchDriver } from '../components/patchDriver';
import { blueskyDriver } from '@/platforms/blueskyDriver';
import { youtubeDriver } from '@/platforms/youtubeDriver';
import { initialState, reducer, type Action, type State } from '@/state/AppState';
import { reloadOld } from '@/state/reloadFlow';
import {
  closeStore,
  findProgressForPair,
  getItems,
  getOrCreateProgress,
  initStore,
  saveItems,
  setStatus,
  type NewItem,
} from '@/store/progressStore';

const OLD = { id: 'old-id', handle: 'old@x.com', name: 'Old', photoUrl: null };
const NEW = { id: 'new-id', handle: 'new@x.com', name: 'New', photoUrl: null };
const channel = (id: string, title = id): NewItem => ({ itemId: id, kind: 'channel', title, thumbnailUrl: null, data: null });
const playlist = (id: string, data: string | null = '{"v":1}'): NewItem => ({ itemId: id, kind: 'playlist', title: id, thumbnailUrl: null, data });

let youtube: ReturnType<typeof patchDriver>;
let listOld: jest.Mock;
let signIn: jest.Mock;
let canAct: jest.Mock;
let checkNew: jest.Mock;
let signOut: jest.Mock;

// Runs reloadOld against a real store and a real reducer, and returns the state the screen would show.
async function reload(seed: NewItem[], opts: { withNew?: boolean; state?: Partial<State> } = {}) {
  const progressId = await getOrCreateProgress('youtube', OLD, opts.withNew ? NEW : null);
  await saveItems(progressId, seed);
  let s: State = {
    ...initialState,
    platform: 'youtube',
    flowPlatform: 'youtube',
    step: 'pick',
    oldAccount: OLD,
    newAccount: opts.withNew ? NEW : null,
    progressId,
    items: await getItems(progressId),
    ...opts.state,
  };
  const start = s;
  const dispatch = (a: Action) => {
    s = reducer(s, a);
  };
  await reloadOld(start, dispatch);
  return { progressId, state: s, start, dispatch };
}

beforeEach(async () => {
  await closeStore();
  await initStore();
  youtube = patchDriver(youtubeDriver);
  listOld = jest.fn();
  signIn = jest.fn();
  canAct = jest.fn(async () => true);
  checkNew = jest.fn(async () => []);
  signOut = jest.fn(async () => undefined);
  youtube.apply({ listOld, signIn, canAct, checkNew, signOut, granted: async () => ['channel', 'playlist'] });
});
afterEach(() => youtube.restore());

describe('Reload when the app can read the old account now', () => {
  it('reads without a sign-in, merges, and says how many are new and gone', async () => {
    listOld.mockResolvedValue({ items: [channel('a', 'A2'), channel('b'), channel('c'), channel('x'), channel('y')], missing: [] });
    const { state, progressId } = await reload([channel('a'), channel('b'), channel('c'), channel('d')]);
    expect(signIn).not.toHaveBeenCalled();
    expect(listOld).toHaveBeenCalledTimes(1);
    expect(state.reloadNote).toBe('Reloaded. 2 new, 1 gone.');
    expect((await getItems(progressId)).map((c) => c.itemId).sort()).toEqual(['a', 'b', 'c', 'x', 'y']);
    expect(state.items.find((c) => c.itemId === 'a')?.title).toBe('A2');
    expect(state.reloading).toBe(false);
  });

  it('says nothing changed when the list is the same', async () => {
    listOld.mockResolvedValue({ items: [channel('a')], missing: [] });
    expect((await reload([channel('a')])).state.reloadNote).toBe('Reloaded. Nothing changed.');
  });

  it('picks new items by the kind default: channels picked, playlists not (FR-RL-018)', async () => {
    listOld.mockResolvedValue({ items: [channel('c1'), playlist('p1')], missing: [] });
    const { state } = await reload([]);
    expect(state.items.find((c) => c.itemId === 'c1')).toMatchObject({ picked: true, status: 'waiting' });
    expect(state.items.find((c) => c.itemId === 'p1')).toMatchObject({ picked: false, status: 'waiting' });
  });

  it('does not pick a new item of a kind the new account has no access for', async () => {
    youtube.apply({ granted: async () => ['playlist'] });
    listOld.mockResolvedValue({ items: [channel('c1')], missing: [] });
    const { state } = await reload([], { withNew: true, state: { granted: ['playlist'] } });
    expect(state.items.find((c) => c.itemId === 'c1')?.picked).toBe(false);
  });

  it('marks a new item the new account already has as Already there, and still counts it as new', async () => {
    checkNew.mockResolvedValue(['c1']);
    listOld.mockResolvedValue({ items: [channel('c1'), channel('c2')], missing: [] });
    const { state } = await reload([], { withNew: true });
    expect(state.items.find((c) => c.itemId === 'c1')).toMatchObject({ status: 'already_there', picked: false });
    expect(state.items.find((c) => c.itemId === 'c2')?.status).toBe('waiting');
    expect(state.reloadNote).toBe('Reloaded. 2 new.');
  });

  it('keeps the move state, the accounts, and the progress, and makes no new progress (FR-RL-025)', async () => {
    listOld.mockResolvedValue({ items: [channel('a')], missing: [] });
    const { state, start, progressId } = await reload([channel('a')], { withNew: true, state: { moveState: 'limit' } });
    expect(state.moveState).toBe('limit');
    expect(state.oldAccount).toEqual(start.oldAccount);
    expect(state.newAccount).toEqual(start.newAccount);
    expect(state.progressId).toBe(progressId);
    expect(await findProgressForPair('youtube', OLD.id, NEW.id)).toBe(progressId);
  });

  it('runs only once when it is called again while it is running', async () => {
    let finish!: (v: unknown) => void;
    listOld.mockReturnValue(new Promise((r) => (finish = r)));
    const first = reload([channel('a')]);
    await new Promise((r) => setTimeout(r, 20));
    const progressId = (await getOrCreateProgress('youtube', OLD, null));
    await reloadOld({ ...initialState, platform: 'youtube', oldAccount: OLD, progressId }, () => undefined);
    finish({ items: [channel('a')], missing: [] });
    await first;
    expect(listOld).toHaveBeenCalledTimes(1);
  });

  it('does not run while a move is running', async () => {
    listOld.mockResolvedValue({ items: [], missing: [] });
    const { state } = await reload([channel('a')], { state: { moveState: 'moving' } });
    expect(listOld).not.toHaveBeenCalled();
    expect(state.items).toHaveLength(1);
  });
});

// Make Alert.alert press the button with this text right away, or none.
const answer = (text: string | null) =>
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons?: AlertButton[]) => {
    buttons?.find((b) => b.text === text)?.onPress?.();
  });

describe('Reload when the app cannot read the old account now', () => {
  beforeEach(() => {
    canAct.mockImplementation(async () => false);
    listOld.mockResolvedValue({ items: [channel('a'), channel('n')], missing: [] });
  });
  afterEach(() => jest.restoreAllMocks());

  it('signs in to the old account for read access only, with its handle, then reads', async () => {
    signIn.mockResolvedValue({ ok: true, account: OLD });
    const { state } = await reload([channel('a')]);
    expect(signIn).toHaveBeenCalledWith('old', [], expect.any(Function), expect.anything(), OLD.handle, undefined);
    expect(listOld).toHaveBeenCalledTimes(1);
    expect(state.reloadNote).toBe('Reloaded. 1 new.');
    expect(state.signingIn).toBeNull();
  });

  it('refuses another account, signs it out, and leaves the list as it was', async () => {
    signIn.mockResolvedValue({ ok: true, account: { ...OLD, id: 'someone-else' } });
    const { state, progressId } = await reload([channel('a')]);
    expect(signOut).toHaveBeenCalledWith('old');
    expect(state.notice).toBe('This is not your old account. Sign in to it to reload.');
    expect(listOld).not.toHaveBeenCalled();
    expect((await getItems(progressId)).map((c) => c.itemId)).toEqual(['a']);
  });

  it('shows nothing when the sign-in is cancelled', async () => {
    signIn.mockResolvedValue({ ok: false, reason: 'cancelled' });
    const { state, progressId } = await reload([channel('a')]);
    expect(state.notice).toBeNull();
    expect(state.reloadNote).toBeNull();
    expect(listOld).not.toHaveBeenCalled();
    expect((await getItems(progressId)).map((c) => c.itemId)).toEqual(['a']);
  });

  it('shows the sign-in message when the sign-in fails', async () => {
    signIn.mockResolvedValue({ ok: false, reason: 'failed' });
    expect((await reload([channel('a')])).state.notice).toBe("Sign-in didn't finish. Try again.");
  });

  describe('on a platform that holds one account at a time, with the new account signed in', () => {
    beforeEach(() => signIn.mockResolvedValue({ ok: true, account: OLD }));

    // The reducer clears the notice with the new account, so the order of the two must not hide why the reload stopped.
    it.each([
      [{ ok: true, account: { ...OLD, id: 'someone-else' } }, 'This is not your old account. Sign in to it to reload.'],
      [{ ok: false, reason: 'failed' }, "Sign-in didn't finish. Try again."],
    ])('keeps the message when the sign-in drops the new account', async (res, message) => {
      jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons?: AlertButton[]) => buttons?.[1]?.onPress?.());
      canAct.mockResolvedValue(false);
      signIn.mockResolvedValue(res);
      const { state } = await reload([channel('a')], { withNew: true });
      expect(state.newAccount).toBeNull();
      expect(state.expectedNew).toEqual(NEW);
      expect(state.notice).toBe(message);
    });

    it('warns first, and Cancel changes nothing', async () => {
      const alert = answer('Cancel');
      const { state, progressId } = await reload([channel('a')], { withNew: true });
      expect(alert.mock.calls[0][0]).toBe("You'll need to sign in to your new account again after this.");
      expect(signIn).not.toHaveBeenCalled();
      expect(listOld).not.toHaveBeenCalled();
      expect(state.newAccount).toEqual(NEW);
      expect(state.reloadNote).toBeNull();
      expect(state.reloading).toBe(false);
      expect((await getItems(progressId)).map((c) => c.itemId)).toEqual(['a']);
    });

    it('goes on after Go on, then asks for the same new account again and keeps the progress tied to it', async () => {
      answer('Go on');
      // After the old sign-in, only the old account is signed in.
      canAct.mockImplementation(async (role: string, id: string) => role === 'old' && signIn.mock.calls.length > 0 && id === OLD.id);
      const { state, progressId } = await reload([channel('a')], { withNew: true });
      expect(signIn).toHaveBeenCalledTimes(1);
      expect(state.newAccount).toBeNull();
      expect(state.expectedNew).toEqual(NEW);
      expect(state.reloadNote).toBe('Reloaded. 1 new.');
      expect(await findProgressForPair('youtube', OLD.id, NEW.id)).toBe(progressId);
    });

    it('does not warn when the platform can hold both accounts', async () => {
      youtube.apply({ oneAccount: false });
      const alert = answer('Go on');
      await reload([channel('a')], { withNew: true });
      expect(alert).not.toHaveBeenCalled();
      expect(signIn).toHaveBeenCalledTimes(1);
    });
  });
});

describe('Reload keeps saved progress', () => {
  it('saves the merged rows, picks, and statuses, so a fresh read after reopening the app shows them', async () => {
    listOld.mockResolvedValue({ items: [channel('a', 'Alpha 2'), channel('n')], missing: [] });
    const { progressId } = await reload([channel('a'), channel('gone')]);
    // The store is read again from the database, as when the app is opened.
    const again = await getItems(progressId);
    expect(again.map((c) => [c.itemId, c.title, c.picked, c.status]).sort()).toEqual([
      ['a', 'Alpha 2', true, 'waiting'],
      ['n', 'n', true, 'waiting'],
    ]);
  });

  it('removes a gone Couldn\'t move row, and keeps the status of one that is still there', async () => {
    const progressId = await getOrCreateProgress('youtube', OLD, null);
    await saveItems(progressId, [channel('stays'), channel('goes')]);
    await setStatus(progressId, 'stays', 'couldnt_move', 'no');
    await setStatus(progressId, 'goes', 'couldnt_move', 'no');
    listOld.mockResolvedValue({ items: [channel('stays')], missing: [] });
    await reloadOld({ ...initialState, platform: 'youtube', oldAccount: OLD, progressId, items: await getItems(progressId) }, () => undefined);
    const rows = await getItems(progressId);
    expect(rows.map((c) => [c.itemId, c.status, c.reason])).toEqual([['stays', 'couldnt_move', 'no']]);
  });

  it('keeps a Moved item as Moved when it is gone and comes back with the same ID', async () => {
    const progressId = await getOrCreateProgress('youtube', OLD, null);
    await saveItems(progressId, [channel('m')]);
    await setStatus(progressId, 'm', 'moved');
    const run = async (items: NewItem[]) => {
      listOld.mockResolvedValue({ items, missing: [] });
      await reloadOld({ ...initialState, platform: 'youtube', oldAccount: OLD, progressId, items: await getItems(progressId) }, () => undefined);
    };
    await run([]);
    expect((await getItems(progressId)).map((c) => [c.itemId, c.status])).toEqual([['m', 'moved']]);
    await run([channel('m')]);
    expect((await getItems(progressId)).map((c) => [c.itemId, c.status])).toEqual([['m', 'moved']]);
  });
});

describe('Reload leaves kinds that need a separate sign-in alone (FR-RL-015)', () => {
  let bsky: ReturnType<typeof patchDriver>;
  beforeEach(() => {
    bsky = patchDriver(blueskyDriver);
  });
  afterEach(() => bsky.restore());

  it('keeps mute rows and ignores mutes that a read returns', async () => {
    const person = (id: string): NewItem => ({ itemId: id, kind: 'person', title: id, thumbnailUrl: null, data: null });
    const mute = (id: string): NewItem => ({ itemId: id, kind: 'mute', title: id, thumbnailUrl: null, data: null });
    bsky.apply({
      canAct: async () => true,
      listOld: jest.fn(async () => ({ items: [person('p2'), mute('m-new')], missing: [] })),
      granted: async () => [],
      checkNew: async () => [],
    });
    const progressId = await getOrCreateProgress('bluesky', OLD, null);
    await saveItems(progressId, [person('p1'), mute('m1')]);
    let s: State = { ...initialState, platform: 'bluesky', flowPlatform: 'bluesky', step: 'pick', oldAccount: OLD, progressId, items: await getItems(progressId) };
    await reloadOld(s, (a) => {
      s = reducer(s, a);
    });
    expect((await getItems(progressId)).map((c) => c.itemId).sort()).toEqual(['m1', 'p2']);
    expect(s.reloadNote).toBe('Reloaded. 1 new, 1 gone.');
  });
});
