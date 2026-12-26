import { initialState, reducer, type Action, type State } from '@/state/AppState';

const busy: State = {
  ...initialState,
  step: 'pick',
  settingsOpen: true,
  progressId: 'p1',
  moveState: 'moving',
  notice: 'hi',
  items: [{ itemId: 'a', kind: 'channel', title: 'A', thumbnailUrl: null, data: null, picked: true, status: 'waiting', reason: null, work: null }],
};

describe('platform field', () => {
  it('starts on Home', () => {
    expect(initialState.platform).toBeNull();
  });

  it('openPlatform sets the platform, closes Settings, and keeps the rest', () => {
    const next = reducer(busy, { type: 'openPlatform', platform: 'youtube' });
    expect(next).toEqual({ ...busy, platform: 'youtube', flowPlatform: 'youtube', settingsOpen: false });
  });

  it('goHome shows Home, closes Settings, and keeps the rest', () => {
    const inFlow = { ...busy, platform: 'youtube' as const };
    expect(reducer(inFlow, { type: 'goHome' })).toEqual({ ...busy, platform: null, settingsOpen: false });
  });

  it('reset clears everything but keeps the platform', () => {
    const inFlow = { ...busy, platform: 'youtube' as const };
    expect(reducer(inFlow, { type: 'reset' })).toEqual({ ...initialState, platform: 'youtube' });
    expect(reducer(busy, { type: 'reset' })).toEqual(initialState);
  });
});

describe('sign-in code and granted kinds', () => {
  it('sets and clears the code', () => {
    const code = { role: 'new' as const, code: 'ABCD-1234', seconds: 0, showHint: false };
    const next = reducer(busy, { type: 'setSignInCode', code });
    expect(next.signInCode).toEqual(code);
    expect(reducer(next, { type: 'setSignInCode', code: null }).signInCode).toBeNull();
  });

  it('sets the granted kinds, reset clears both, and setOld leaves granted alone', () => {
    const s = reducer(
      reducer(busy, { type: 'setGranted', kinds: ['repo'] }),
      { type: 'setSignInCode', code: { role: 'old', code: 'X', seconds: 0, showHint: true } },
    );
    expect(s.granted).toEqual(['repo']);
    expect(reducer(s, { type: 'setOld', account: null, items: [] }).granted).toEqual(['repo']);
    expect(reducer(s, { type: 'reset' })).toMatchObject({ granted: [], signInCode: null });
  });
});

describe('move state', () => {
  it('can be stopped, when the platform paused the account', () => {
    expect(reducer(busy, { type: 'setMoveState', moveState: 'stopped' }).moveState).toBe('stopped');
  });
});

describe('flow per platform (FR-GH-022)', () => {
  it('goHome keeps the platform of the flow, so the same card can resume it', () => {
    const open = reducer(busy, { type: 'openPlatform', platform: 'github' });
    const home = reducer(open, { type: 'goHome' });
    expect(home.platform).toBeNull();
    expect(home.flowPlatform).toBe('github');
    expect(home.progressId).toBe('p1');
  });

  it('startFlow clears the old flow and opens the platform at the start', () => {
    const next = reducer({ ...busy, flowPlatform: 'github' }, { type: 'startFlow', platform: 'youtube' });
    expect(next).toEqual({ ...initialState, platform: 'youtube', flowPlatform: 'youtube' });
  });

  it('forProgress applies only while that progress is the open one', () => {
    const act = { type: 'setMoveState', moveState: 'done' } as const;
    expect(reducer(busy, { type: 'forProgress', progressId: 'p1', action: act }).moveState).toBe('done');
    expect(reducer(busy, { type: 'forProgress', progressId: 'other', action: act })).toBe(busy);
  });
});

describe('reload fields (spec 020)', () => {
  it('start as not reloading with no note', () => {
    expect(initialState.reloading).toBe(false);
    expect(initialState.reloadNote).toBeNull();
  });

  it('setReloading and setReloadNote set their fields', () => {
    expect(reducer(initialState, { type: 'setReloading', reloading: true }).reloading).toBe(true);
    expect(reducer(initialState, { type: 'setReloadNote', note: 'Reloaded.' }).reloadNote).toBe('Reloaded.');
  });

  it.each<[string, Action]>([
    ['setStep', { type: 'setStep', step: 'to' }],
    ['setOld', { type: 'setOld', account: null, items: [] }],
    ['startFlow', { type: 'startFlow', platform: 'youtube' }],
    ['reset', { type: 'reset' }],
  ])('%s clears the result line', (_n, action) => {
    expect(reducer({ ...initialState, reloadNote: 'Reloaded.' }, action).reloadNote).toBeNull();
  });

  it.each<[string, Action]>([['startFlow', { type: 'startFlow', platform: 'youtube' }], ['reset', { type: 'reset' }]])(
    '%s ends a reload',
    (_n, action) => {
      expect(reducer({ ...initialState, reloading: true }, action).reloading).toBe(false);
    },
  );
});

it('keeps a target draft through initial source sign-in and clears drafts on account replacement or reset', () => {
  const drafts = { old: 'sample', new: 'target', search: 'query' };
  const account = { id: 'old', name: 'Sample', handle: 'sample', photoUrl: null };
  const signedIn = reducer({ ...initialState, drafts }, { type: 'setOld', account, items: [] });
  expect(signedIn.drafts).toEqual({ old: '', new: 'target', search: '' });
  expect(reducer(signedIn, { type: 'setNew', account: { ...account, id: 'target' } }).drafts).toEqual(initialState.drafts);
  expect(reducer(signedIn, { type: 'setOld', account: null, items: [] }).drafts).toEqual(initialState.drafts);
  expect(reducer({ ...signedIn, drafts }, { type: 'reset' }).drafts).toEqual(initialState.drafts);
});
