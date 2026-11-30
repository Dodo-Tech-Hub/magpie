import type { Dispatch } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { driverOf, noticeFor, openPair, pickOrder, withDefaultPick } from '@/state/flows';
import type { Action, State } from '@/state/AppState';
import { getItems, mergeItems } from '@/store/progressStore';
import { reloaded, strings } from '@/strings';

type D = Dispatch<Action>;

// The reload that is running, so a second tap cannot start another one beside it (spec 020, FR-RL-006).
let run: Promise<void> | null = null;

// Reload: read the old account's list again and merge it into the open progress (spec 020, research R1 to R9).
export function reloadOld(state: State, dispatch: D): Promise<void> {
  const blocked = run || state.reloading || state.moveState === 'moving' || state.signingIn || !state.oldAccount || !state.progressId;
  if (blocked) return Promise.resolve();
  run = reload(state, dispatch).finally(() => {
    run = null;
  });
  return run;
}

async function reload(state: State, dispatch: D): Promise<void> {
  const driver = driverOf(state);
  const { oldAccount, progressId } = state;
  // The screen may show another progress when the read ends. forProgress drops what no longer belongs to it.
  const d: D = (action) => dispatch({ type: 'forProgress', progressId: progressId!, action });
  d({ type: 'setReloading', reloading: true });
  d({ type: 'setNotice', notice: null });
  d({ type: 'setReloadNote', note: null });
  try {
    if (!(await driver.canAct('old', oldAccount!.id))) {
      // Sign-in comes with the sign-in story.
      d({ type: 'setNotice', notice: strings.signInFailed });
      return;
    }
    const { items, missing, partial = [] } = await driver.listOld();
    // Kinds that need their own old-account sign-in are never read here (FR-RL-015).
    const covered = driver.kinds.filter((k) => !k.needsOld && !missing.includes(k.id)).map((k) => k.id);
    const fresh = withDefaultPick(driver, items.filter((c) => covered.includes(c.kind)));
    const { added, removed } = await mergeItems(progressId!, fresh, covered, partial);
    if (state.newAccount && (await driver.canAct('new', state.newAccount.id))) {
      try {
        await openPair(driver, d, progressId!);
        // openPair resets the move state. A paused move stays paused, so Continue stays.
        d({ type: 'setMoveState', moveState: state.moveState });
      } catch {
        // The merge is saved. "Already there" is checked at the next new-account sign-in, as today (FR-RL-022).
      }
    }
    d({ type: 'setItems', items: await getItems(progressId!, pickOrder(driver)) });
    const partialRead = partial.length > 0 || driver.kinds.some((k) => !k.needsOld && missing.includes(k.id));
    // Some items did not load: that message replaces the counts line (FR-RL-024, FR-RL-027).
    const note = partialRead ? strings.reloadPartial : reloaded(added, removed);
    d(partialRead ? { type: 'setNotice', notice: note } : { type: 'setReloadNote', note });
    if (Platform.OS === 'ios') void AccessibilityInfo.announceForAccessibility(note);
  } catch (e) {
    // The list stays as it was: the merge is one transaction (FR-RL-023, FR-RL-028).
    d({ type: 'setNotice', notice: noticeFor(e, driver, state.items) });
  } finally {
    d({ type: 'setReloading', reloading: false });
  }
}
