import type { Dispatch } from 'react';
import { Alert, Linking } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { DriverError, type Driver, type Role, type SignInResult } from '@/platforms/driver';
import { wordsFor } from '@/platforms/wordsFor';
import { driverFor, PLATFORMS, type PlatformId } from '@/platforms/platforms';
import { recoverInterrupted, runMove } from '@/move/mover';
import { createPacer } from '@/move/pacer';
import { askOnce, cancelReminder, scheduleReminder } from '@/reminders/reminder';
import {
  attachNew,
  deleteOlderThan,
  deleteProgress,
  findProgressForPair,
  getItems,
  getOrCreateProgress,
  getProgress,
  markAlreadyThere,
  MAX_AGE_MS,
  releaseLater,
  saveItems,
  setPicked,
  type NewItem,
  type StoredItem,
} from '@/store/progressStore';
import { texts } from '@/strings';
import type { Action, State } from '@/state/AppState';

type D = Dispatch<Action>;

export const isMovable = (c: StoredItem) =>
  c.picked && (c.status === 'waiting' || c.status === 'later');

// A kind the new account has no access for is not moved and not counted (FR-GH-020).
// Before the new account signs in, nothing is known, so nothing is held back.
export const hasAccess = (state: State, c: StoredItem) =>
  !state.newAccount || state.granted.includes(c.kind);

export const driverOf = (state: State): Driver => driverFor(state.platform!);
export const pickOrder = (driver: Driver) => driver.kinds.map((k) => k.id);

export function noticeFor(e: unknown, driver: Driver, items: StoredItem[] = []): string {
  if (e instanceof DriverError) {
    if (e.kind === 'retry') return texts().offline;
    if (e.kind === 'later') return wordsFor(driver, items).limitReached;
  }
  return texts().signInFailed;
}

// A kind that starts unpicked (Kind.startUnpicked) is saved unpicked the first time its rows are read.
export const withDefaultPick = (driver: Driver, items: NewItem[]) => {
  const off = new Set(driver.kinds.filter((k) => k.startUnpicked).map((k) => k.id));
  return items.map((c) => ({ ...c, picked: !off.has(c.kind) }));
};

async function reload(progressId: string, driver: Driver, dispatch: D) {
  dispatch({ type: 'setItems', items: await getItems(progressId, pickOrder(driver)) });
}

// The move that is running, so "Don't save" can stop it and a second Move cannot start beside it.
let running: { progressId: string; abort: AbortController; done: Promise<unknown> } | null = null;

// The sign-in that is waiting for the user, so Cancel can stop it.
let waiting: AbortController | null = null;
export const cancelSignIn = () => waiting?.abort();

// One sign-in. A code (device sign-in) shows in place, is copied, and opens the browser.
export async function signInAs(state: State, dispatch: D, role: Role, kinds: string[], handle?: string, only?: string): Promise<SignInResult> {
  const driver = driverOf(state);
  const ctl = new AbortController();
  waiting = ctl;
  let countdown: ReturnType<typeof setInterval> | undefined;
  const other = role === 'old' ? state.newAccount : state.oldAccount;
  try {
    return await driver.signIn(
      role,
      kinds,
      (c) => {
        clearInterval(countdown);
        if (!c) {
          dispatch({ type: 'setSignInCode', code: null });
          return;
        }
        void Clipboard.setStringAsync(c.code);
        let seconds = 3;
        const showCode = () => dispatch({ type: 'setSignInCode', code: { role, code: c.code, showHint: !!other, seconds } });
        showCode();
        countdown = setInterval(() => {
          if (ctl.signal.aborted || waiting !== ctl) {
            clearInterval(countdown);
            return;
          }
          seconds -= 1;
          showCode();
          if (!seconds) {
            clearInterval(countdown);
            void Linking.openURL(c.url);
          }
        }, 1000);
      },
      ctl.signal,
      handle,
      only,
    );
  } finally {
    clearInterval(countdown);
    if (waiting === ctl) waiting = null;
  }
}

// The line to show when a sign-in did not end with an account. A cancel shows nothing.
export function failNotice(reason: Extract<SignInResult, { ok: false }>['reason']): string | null {
  if (reason === 'cancelled') return null;
  if (reason === 'email') return texts().notEmail;
  if (reason === 'not_found') return texts().notFound;
  if (reason === 'not_supported') return texts().notSupported;
  if (reason === 'unavailable') return texts().unavailable;
  return texts().signInFailed;
}

// The kinds the new account is asked for: the picked ones, never an optional one (FR-GH-020).
function kindsToAsk(state: State, driver: Driver): string[] {
  const optional = new Set(driver.kinds.filter((k) => k.optional).map((k) => k.id));
  const picked = new Set(state.items.filter((c) => c.picked).map((c) => c.kind));
  const all = driver.kinds.map((k) => k.id);
  // Kinds that need the old account (mutes, feeds) are asked only once they were read and picked (FR-BS-008).
  const needsOld = new Set(driver.kinds.filter((k) => k.needsOld).map((k) => k.id));
  return (state.items.length ? all.filter((k) => picked.has(k)) : all).filter(
    (k) => !optional.has(k) && (state.items.length > 0 || !needsOld.has(k)),
  );
}

// Old account: read-only. Its list is loaded once and kept (research R2).
export async function signInOld(state: State, dispatch: D, handle?: string): Promise<void> {
  const driver = driverOf(state);
  dispatch({ type: 'setNotice', notice: null });
  const res = await whileSigningIn(dispatch, 'old', () => signInAs(state, dispatch, 'old', [], handle));
  if (!res.ok) {
    dispatch({ type: 'setNotice', notice: failNotice(res.reason) });
    return;
  }
  if (state.newAccount && res.account.id === state.newAccount.id) {
    await driver.signOut('old');
    dispatch({ type: 'setNotice', notice: texts().sameAsNew });
    return;
  }
  dispatch({ type: 'setLoading', loading: true });
  try {
    const { items: read, missing, partial = [] } = await driver.listOld();
    // An item whose contents did not load is left out of a first load (spec 020).
    const items = read.filter((c) => !partial.includes(c.itemId));
    const stored: StoredItem[] = withDefaultPick(driver, items).map((c) => ({ ...c, status: 'waiting', reason: null, work: null }));
    // A platform may hold only one account at a time. Then the new account signs in again.
    const keepNew = state.newAccount && (await driver.canAct('new', state.newAccount.id)) ? state.newAccount : null;
    // The progress starts here, with or without a new account (FR-GH-021). Old picks stay, new items are picked.
    const progressId = await getOrCreateProgress(driver.id, res.account, keepNew);
    await saveItems(progressId, stored);
    dispatch({ type: 'setOld', account: res.account, items: stored });
    if (state.newAccount && !keepNew) dispatch({ type: 'setNew', account: null });
    if (keepNew) await openPair(driver, dispatch, progressId);
    else dispatch({ type: 'setProgress', progressId, items: await getItems(progressId, pickOrder(driver)) });
    dispatch({ type: 'setStep', step: 'pick' });
    if (missing.length > 0 || partial.length > 0) dispatch({ type: 'setNotice', notice: texts().loadPartial });
  } catch (e) {
    dispatch({ type: 'setNotice', notice: noticeFor(e, driver) });
  } finally {
    dispatch({ type: 'setLoading', loading: false });
  }
}

// While an account signs in, the screen says so, and Move and Sign in are held back: the account is not ready yet.
export async function whileSigningIn<T>(dispatch: D, role: Role, run: () => Promise<T>): Promise<T> {
  dispatch({ type: 'setSigningIn', signingIn: role });
  try {
    return await run();
  } finally {
    dispatch({ type: 'setSigningIn', signingIn: null });
  }
}

// New account: needs add access. Creates or opens the progress for the pair.
export const signInNew = (state: State, dispatch: D, handle?: string) =>
  whileSigningIn(dispatch, 'new', () => runSignInNew(state, dispatch, handle));

async function runSignInNew(state: State, dispatch: D, handle?: string): Promise<void> {
  const driver = driverOf(state);
  dispatch({ type: 'setNotice', notice: null });
  const res = await signInAs(state, dispatch, 'new', kindsToAsk(state, driver), handle);
  if (!res.ok) {
    dispatch({ type: 'setNotice', notice: failNotice(res.reason) });
    return;
  }
  if (state.expectedNew && res.account.id !== state.expectedNew.id) {
    await driver.signOut('new');
    dispatch({ type: 'setNotice', notice: texts().wrongAccount(state.expectedNew.handle) });
    return;
  }
  const old = state.oldAccount;
  if (old && res.account.id === old.id) {
    await driver.signOut('new');
    dispatch({ type: 'setNotice', notice: texts().sameAsOld });
    return;
  }
  const granted = await driver.granted();
  dispatch({ type: 'setNew', account: res.account });
  dispatch({ type: 'setGranted', kinds: granted });
  dispatch({ type: 'setExpectedNew', account: null });
  if (!old) return;
  try {
    const existed = (await findProgressForPair(driver.id, old.id, res.account.id)) !== null;
    // The open progress gets its new account. If this pair already has a progress, that one opens instead (FR-GH-021).
    const open = state.progressId ? await getProgress(state.progressId) : null;
    const progressId =
      open && open.newAccount === null
        ? await attachNew(open.id, res.account)
        : await getOrCreateProgress(driver.id, old, res.account);
    await saveItems(progressId, state.items);
    if (!existed) {
      const unpicked = state.items.filter((c) => !c.picked).map((c) => c.itemId);
      await setPicked(progressId, unpicked, false);
    }
    await openPair(driver, dispatch, progressId);
    dispatch({ type: 'setStep', step: 'pick' });
  } catch (e) {
    dispatch({ type: 'setNotice', notice: noticeFor(e, driver, state.items) });
  }
}

// Both accounts are known: hold back kinds without access and mark what the new account already has.
export async function openPair(driver: Driver, dispatch: D, progressId: string) {
  // A kind without access is not picked, so it is never moved and never counted (FR-GH-020).
  const granted = await driver.granted();
  const items = await getItems(progressId, pickOrder(driver));
  await setPicked(progressId, items.filter((c) => !granted.includes(c.kind)).map((c) => c.itemId), false);
  await markAlreadyThere(progressId, await checkNew(progressId, driver, items));
  dispatch({ type: 'setProgress', progressId, items: await getItems(progressId, pickOrder(driver)) });
}

// "Already there": items the new account has already (research R6, R7).
async function checkNew(progressId: string, driver: Driver, items: StoredItem[]): Promise<string[]> {
  const have = await driver.checkNew(items, await driver.granted());
  await recoverInterrupted(progressId, new Set(have));
  return have;
}

// A move ended with nothing left: the platform drops what it holds for the new account.
async function endMove(driver: Driver, dispatch: D) {
  if (!driver.endMove) return;
  // false: the platform could not cancel the access, so the screen says it ends on its own.
  const cancelled = await driver.endMove();
  dispatch({ type: 'setAccessEnded', ended: cancelled === false });
}

// The Switch button. A platform whose sign-in cannot be switched in place signs out instead (US4).
export async function switchAccount(state: State, dispatch: D, role: Role): Promise<void> {
  const driver = driverOf(state);
  if (!driver.switchSignsOut) {
    await (role === 'old' ? signInOld(state, dispatch) : signInNew(state, dispatch));
    return;
  }
  const cancelled = await driver.signOut(role);
  if (role === 'new') {
    dispatch({ type: 'setNew', account: null });
    dispatch({ type: 'setGranted', kinds: [] });
    dispatch({ type: 'setAccessEnded', ended: cancelled === false });
  } else {
    dispatch({ type: 'setOld', account: null, items: [] });
  }
}

// "Allow" on a kind that needs the old account (FR-BS-020): sign in to the old account for every such kind not read yet,
// read it, and add its rows. Rows already on the list stay, with their picks.
export async function allowOld(state: State, dispatch: D): Promise<void> {
  const driver = driverOf(state);
  const { progressId, oldAccount } = state;
  if (!oldAccount || !progressId) return;
  const kinds = driver.kinds.filter((k) => k.needsOld && !state.oldRead.includes(k.id)).map((k) => k.id);
  dispatch({ type: 'setNotice', notice: null });
  // While it signs in, Reload and Move are held back (spec 020, FR-RL-006).
  const res = await whileSigningIn(dispatch, 'old', () => signInAs(state, dispatch, 'old', kinds, oldAccount.handle));
  if (!res.ok) {
    dispatch({ type: 'setNotice', notice: failNotice(res.reason) });
    return;
  }
  if (res.account.id !== oldAccount.id) {
    await driver.signOut('old');
    dispatch({ type: 'setNotice', notice: texts().allowOldOther });
    return;
  }
  dispatch({ type: 'setLoading', loading: true });
  try {
    const { items: read, missing, partial = [] } = await driver.listOld();
    const items = read.filter((c) => !partial.includes(c.itemId));
    // Saving the rows on the list too keeps the rows of kinds this read did not return.
    await saveItems(progressId, [...state.items, ...withDefaultPick(driver, items)]);
    dispatch({ type: 'setOldRead', kinds: [...state.oldRead, ...kinds.filter((k) => !missing.includes(k))] });
    if (state.newAccount) await openPair(driver, dispatch, progressId);
    else await reload(progressId, driver, dispatch);
    if (missing.length > 0 || partial.length > 0) dispatch({ type: 'setNotice', notice: texts().loadPartial });
  } catch (e) {
    dispatch({ type: 'setNotice', notice: noticeFor(e, driver, state.items) });
  } finally {
    dispatch({ type: 'setLoading', loading: false });
  }
}

// "Allow" on a kind the new account has no access for: sign in again, asking for what it had plus this kind (FR-GH-020).
export const allowKind = (state: State, dispatch: D, kind: string) =>
  whileSigningIn(dispatch, 'new', () => runAllowKind(state, dispatch, kind));

async function runAllowKind(state: State, dispatch: D, kind: string): Promise<void> {
  const driver = driverOf(state);
  const { progressId, newAccount } = state;
  if (!newAccount || !progressId) return;
  dispatch({ type: 'setNotice', notice: null });
  // The handle is passed for a platform where the user types it, so Allow signs in to the same account.
  const res = await signInAs(state, dispatch, 'new', [...state.granted, kind], newAccount.handle, newAccount.id);
  if (!res.ok) {
    dispatch({ type: 'setNotice', notice: failNotice(res.reason) });
    return;
  }
  // The driver kept the old token for a different account, so there is nothing to undo.
  if (res.account.id !== newAccount.id) {
    dispatch({ type: 'setNotice', notice: texts().allowOtherAccount });
    return;
  }
  const granted = await driver.granted();
  dispatch({ type: 'setGranted', kinds: granted });
  try {
    const items = await getItems(progressId, pickOrder(driver));
    await markAlreadyThere(progressId, await checkNew(progressId, driver, items));
    // Rows of a kind that now has access become pickable, all picked.
    const fresh = await getItems(progressId, pickOrder(driver));
    await setPicked(progressId, fresh.filter((c) => c.kind === kind && granted.includes(kind)).map((c) => c.itemId), true);
    await reload(progressId, driver, dispatch);
  } catch (e) {
    dispatch({ type: 'setNotice', notice: noticeFor(e, driver, state.items) });
  }
}

export async function togglePick(state: State, dispatch: D, ids: string[], picked: boolean) {
  const movable = new Set(
    state.items.filter((c) => c.status !== 'already_there' && hasAccess(state, c)).map((c) => c.itemId),
  );
  const target = ids.filter((id) => movable.has(id));
  // Picks are always saved, from the old sign-in on (FR-GH-021).
  if (!state.progressId) return;
  await setPicked(state.progressId, target, picked);
  await reload(state.progressId, driverOf(state), dispatch);
}

// twoPane: To's sign-in is already on screen beside Pick, so the step does not change (spec 010).
export async function startMove(state: State, dispatch: D, twoPane: boolean): Promise<void> {
  const driver = driverOf(state);
  const { progressId, newAccount } = state;
  // With one step on screen, the user is taken to To. The message goes after the step change, which clears it.
  const askForNew = () => {
    if (!twoPane) dispatch({ type: 'setStep', step: 'to' });
    dispatch({ type: 'setNotice', notice: texts().needNewAccount });
  };
  dispatch({ type: 'setNotice', notice: null });
  if (!newAccount || !progressId) {
    askForNew();
    return;
  }
  const movable = state.items.filter((c) => isMovable(c) && hasAccess(state, c)).length;
  if (movable === 0) {
    if (state.items.some((c) => c.status === 'already_there')) {
      await endMove(driver, dispatch);
      dispatch({ type: 'setMoveState', moveState: 'done' });
    } else {
      dispatch({ type: 'setNotice', notice: wordsFor(driver, state.items).needPick });
    }
    return;
  }
  // A platform may hold one account. If it is not the new one, moving would use the wrong login.
  if (!(await driver.canAct('new', newAccount.id))) {
    dispatch({ type: 'setNew', account: null });
    askForNew();
    return;
  }
  // A move goes on when the user leaves the flow (Save in FR-GH-022). It reports only while its progress is open.
  if (running?.progressId === progressId) return;
  const d: D = (action) => dispatch({ type: 'forProgress', progressId, action });
  const ctl = new AbortController();
  d({ type: 'setMoveState', moveState: 'moving' });
  await releaseLater(progressId);
  let stopNotice: string | null = null;
  const done = runMove(progressId, {
    add: (item, all, pacer, save) => driver.add(item, all, pacer, save),
    pacer: driver.pace ? createPacer(`${driver.id}:${newAccount.id}`, driver.pace) : undefined,
    kindOrder: driver.moveOrder ?? pickOrder(driver),
    itemOrder: driver.itemOrder,
    onUpdate: () => void reload(progressId, driver, d),
    onStop: (notice) => (stopNotice = notice),
    signal: ctl.signal,
  });
  running = { progressId, abort: ctl, done };
  let result: Awaited<typeof done>;
  try {
    result = await done;
  } finally {
    running = null;
  }
  if (ctl.signal.aborted) return;
  await reload(progressId, driver, d);
  if (result === 'auth') {
    d({ type: 'setNew', account: null });
    d({ type: 'setNotice', notice: texts().signInAgain });
  }
  if (result === 'offline') d({ type: 'setNotice', notice: texts().offline });
  if (result === 'stopped') d({ type: 'setNotice', notice: stopNotice });
  if (result === 'limit') {
    const words = wordsFor(driver, state.items);
    if (await askOnce(words.limitReached)) {
      const resumeAt = (await getProgress(progressId))?.resumeAt ?? Date.now() + 3_600_000;
      await scheduleReminder(progressId, new Date(resumeAt), wordsFor(driver, state.items).reminderBody);
    }
  } else if (result === 'done') {
    await cancelReminder(progressId);
    await endMove(driver, d);
  }
  d({ type: 'setMoveState', moveState: result === 'done' ? 'done' : result });
}

// Open a saved progress. The old account and its items come from the phone.
// The new account must sign in again if it is signed out (FR-033).
export async function openProgress(dispatch: D, progressId: string): Promise<void> {
  const saved = await getProgress(progressId);
  const platform = PLATFORMS.find((p) => p.id === saved?.platform);
  if (!saved || !platform) return;
  const items = await getItems(progressId, pickOrder(platform.driver));
  // A reminder or the Continue note opens the flow from Home or Settings (FR-009).
  dispatch({ type: 'startFlow', platform: platform.id as PlatformId });
  dispatch({ type: 'setOld', account: saved.oldAccount, items });
  dispatch({ type: 'setProgress', progressId, items });
  // A move kept running by Save is still moving (FR-GH-022).
  if (running?.progressId === progressId) dispatch({ type: 'setMoveState', moveState: 'moving' });
  const driver = platform.driver;
  // No new account yet: the user picks and signs in to the new account when ready (FR-GH-021).
  if (!saved.newAccount) {
    dispatch({ type: 'setNew', account: null });
    dispatch({ type: 'setExpectedNew', account: null });
    dispatch({ type: 'setStep', step: 'pick' });
    return;
  }
  // A paused move keeps its sign-in on the phone (FR-GH-019), so it can go on at once.
  if (driver.resumesNew && (await driver.canAct('new', saved.newAccount.id))) {
    const granted = await driver.granted();
    dispatch({ type: 'setNew', account: saved.newAccount });
    dispatch({ type: 'setGranted', kinds: granted });
    dispatch({ type: 'setExpectedNew', account: null });
    dispatch({ type: 'setStep', step: 'pick' });
    return;
  }
  dispatch({ type: 'setNew', account: null });
  dispatch({ type: 'setExpectedNew', account: saved.newAccount });
  dispatch({ type: 'setStep', step: 'to' });
  dispatch({ type: 'setNotice', notice: texts().signInTo(saved.newAccount.handle) });
}

const askToSave = (name: string) =>
  new Promise<'save' | 'discard' | 'cancel'>((resolve) =>
    Alert.alert(
      texts().saveProgressTitle(name),
      undefined,
      [
        { text: texts().save, onPress: () => resolve('save') },
        { text: texts().dontSave, style: 'destructive', onPress: () => resolve('discard') },
        { text: texts().cancel, style: 'cancel', onPress: () => resolve('cancel') },
      ],
      { cancelable: true, onDismiss: () => resolve('cancel') },
    ),
  );

// Call before opening a platform's flow from Home. The same platform resumes where the user left. Another
// platform starts fresh, after asking whether to save an unfinished progress (FR-GH-022).
// Returns false when the user cancels.
export async function leaveFlowFor(state: State, dispatch: D, platform: PlatformId): Promise<boolean> {
  const from = state.flowPlatform;
  if (!from || from === platform) return true;
  const left = state.progressId ? ((await getProgress(state.progressId))?.left ?? 0) : 0;
  if (left > 0) {
    const name = PLATFORMS.find((p) => p.id === from)?.name ?? '';
    const choice = await askToSave(name);
    if (choice === 'cancel') return false;
    if (choice === 'discard') await discardFlow(state, from);
  }
  dispatch({ type: 'startFlow', platform });
  return true;
}

// "Don't save": stop the move, delete the progress and the platform's sign-ins. Moved items stay moved.
async function discardFlow(state: State, platform: PlatformId) {
  const progressId = state.progressId!;
  if (running?.progressId === progressId) {
    running.abort.abort();
    await running.done.catch(() => undefined);
  }
  await cancelReminder(progressId);
  await deleteProgress(progressId);
  const driver = driverFor(platform);
  await driver.signOut('old');
  await driver.signOut('new');
}

// Deletes saved moves older than 30 days, except a running move and the open one (keep); they go next time.
// true = an unfinished move was deleted, so Home tells the user.
export async function purgeExpired(keep: string | null): Promise<boolean> {
  const skip = [running?.progressId, keep].filter((id): id is string => !!id);
  const gone = await deleteOlderThan(Date.now() - MAX_AGE_MS, skip);
  for (const g of gone) await cancelReminder(g.id);
  return gone.some((g) => g.unfinished);
}

// Opens a platform's limits page in the system browser. false = it could not open; the screen says so (research R3, R6).
// No canOpenURL: on Android 11+ it answers false unless the app lists the links it asks about.
export async function openLimits(url: string): Promise<boolean> {
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}
