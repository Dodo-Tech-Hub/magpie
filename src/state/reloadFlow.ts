import type { Dispatch } from 'react';
import { AccessibilityInfo, Alert, Platform } from 'react-native';
import type { Driver } from '@/platforms/driver';
import { driverOf, failNotice, noticeFor, openPair, pickOrder, signInAs, whileSigningIn, withDefaultPick } from '@/state/flows';
import type { Action, State } from '@/state/AppState';
import { getItems, mergeItems } from '@/store/progressStore';
import { reloaded, strings } from '@/strings';

type D = Dispatch<Action>;

// Go on or Cancel, before the old-account sign-in signs the new account out (FR-RL-014). Back and tapping outside are Cancel.
const confirmSignsOutNew = () =>
  new Promise<boolean>((resolve) =>
    Alert.alert(
      strings.reloadSignsOutNew,
      undefined,
      [
        { text: strings.cancel, style: 'cancel', onPress: () => resolve(false) },
        { text: strings.goOn, onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );

// The reload that is running, so a second tap cannot start another one beside it (spec 020, FR-RL-006).
let run: Promise<void> | null = null;

// One run at a time, never during a move or a sign-in, and only with an open progress.
function start(state: State, dispatch: D, body: (d: D, driver: Driver, raw: D) => Promise<void>): Promise<void> {
  const blocked = run || state.reloading || state.moveState === 'moving' || state.signingIn || !state.oldAccount || !state.progressId || state.loading;
  if (blocked) return Promise.resolve();
  const driver = driverOf(state);
  // The screen may show another progress when the read ends. forProgress drops what no longer belongs to it.
  const d: D = (action) => dispatch({ type: 'forProgress', progressId: state.progressId!, action });
  // The busy flags are global, not part of one progress, so they go through the raw dispatch and always get reset (a progress change must not leave them on).
  dispatch({ type: 'setReloading', reloading: true });
  d({ type: 'setNotice', notice: null });
  d({ type: 'setReloadNote', note: null });
  run = body(d, driver, dispatch)
    .catch((e: unknown) => {
      // The list stays as it was: the merge is one transaction (FR-RL-023, FR-RL-028).
      d({ type: 'setNotice', notice: noticeFor(e, driver, state.items) });
    })
    .finally(() => {
      run = null;
      dispatch({ type: 'setReloading', reloading: false });
    });
  return run;
}

// Sign in to the old account for read access only. false: it did not end with the old account, and the notice says why (FR-RL-010 to FR-RL-012).
async function signInToOld(state: State, d: D, raw: D, driver: Driver, kinds: string[]): Promise<boolean> {
  const oldAccount = state.oldAccount!;
  // ponytail: look-up by saved handle; pass the account's DID (lookup accepts it) if users who changed handles report a refusal
  const res = await whileSigningIn(raw, 'old', () => signInAs(state, raw, 'old', kinds, oldAccount.handle));
  if (!res.ok) {
    d({ type: 'setNotice', notice: failNotice(res.reason) });
    return false;
  }
  if (res.account.id !== oldAccount.id) {
    await driver.signOut('old');
    d({ type: 'setNotice', notice: strings.notYourOld });
    return false;
  }
  return true;
}

// One account at a time: a sign-in to the old account signs the new one out, even when that sign-in is cancelled or picks the wrong account. To asks for that exact account again (FR-RL-014).
async function dropNewIfSignedOut(state: State, d: D, driver: Driver) {
  if (driver.oneAccount && state.newAccount && !(await driver.canAct('new', state.newAccount.id))) {
    // The notice says why the reload stopped, so it stays.
    d({ type: 'setNew', account: null, keepNotice: true });
    d({ type: 'setExpectedNew', account: state.newAccount });
  }
}

// Merge one read of the covered kinds, bring the screen up to date, and say what happened (FR-RL-016 to FR-RL-027).
async function mergeRead(state: State, d: D, driver: Driver, read: Awaited<ReturnType<Driver['listOld']>>, kinds: string[]) {
  const progressId = state.progressId!;
  const { items, missing, partial = [] } = read;
  const covered = kinds.filter((k) => !missing.includes(k));
  const fresh = withDefaultPick(driver, items.filter((c) => covered.includes(c.kind)));
  const merged = await mergeItems(progressId, fresh, covered, partial);
  // The progress was deleted while the read ran: nothing was saved, so say nothing.
  if (!merged) return;
  const { added, removed } = merged;
  if (state.newAccount && (await driver.canAct('new', state.newAccount.id))) {
    try {
      await openPair(driver, d, progressId);
      // openPair resets the move state to idle. Only a paused move stays paused, so Continue stays. Done is recomputed from the merged rows, so new rows show Move again.
      if (['limit', 'offline', 'auth', 'stopped'].includes(state.moveState)) d({ type: 'setMoveState', moveState: state.moveState });
    } catch {
      // The merge is saved. "Already there" is checked at the next new-account sign-in, as today (FR-RL-022).
    }
  }
  d({ type: 'setItems', items: await getItems(progressId, pickOrder(driver)) });
  await dropNewIfSignedOut(state, d, driver);
  const partialRead = partial.length > 0 || kinds.some((k) => missing.includes(k));
  // Some items did not load: that message replaces the counts line (FR-RL-024, FR-RL-027).
  const note = partialRead ? strings.reloadPartial : reloaded(added, removed);
  d(partialRead ? { type: 'setNotice', notice: note } : { type: 'setReloadNote', note });
  if (Platform.OS === 'ios') void AccessibilityInfo.announceForAccessibility(note);
}

// Reload: read the old account's list again and merge it into the open progress (spec 020, research R1 to R9).
// Kinds that need their own old-account sign-in are never read here (FR-RL-015). See reloadKind.
export const reloadOld = (state: State, dispatch: D): Promise<void> =>
  start(state, dispatch, async (d, driver, raw) => {
    let askedOld = false;
    try {
      if (!(await driver.canAct('old', state.oldAccount!.id))) {
        if (driver.oneAccount && state.newAccount && !(await confirmSignsOutNew())) return;
        askedOld = true;
        if (!(await signInToOld(state, d, raw, driver, []))) return;
      }
      const read = await driver.listOld();
      await mergeRead(state, d, driver, read, driver.kinds.filter((k) => !k.needsOld).map((k) => k.id));
    } finally {
      if (askedOld) await dropNewIfSignedOut(state, d, driver);
    }
  });

// "Allow" on a kind that needs the old account and already has rows (FR-RL-015): sign in for that kind, read it, and merge only it.
export const reloadKind = (state: State, dispatch: D, kind: string): Promise<void> =>
  start(state, dispatch, async (d, driver, raw) => {
    try {
      if (!(await signInToOld(state, d, raw, driver, [kind]))) return;
      await mergeRead(state, d, driver, await driver.listOld(), [kind]);
    } finally {
      await dropNewIfSignedOut(state, d, driver);
    }
  });
