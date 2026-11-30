---

description: "Task list for Reload the Pick List"
---

# Tasks: Reload the Pick List

**Input**: Design documents from `specs/020-pick-reload/` (plan.md, spec.md, research.md R1 to R11, data-model.md, contracts/platform-driver-changes.md, contracts/reload-ui.md, quickstart.md)

**Prerequisites**: None. No new host, scope, permission, dependency, or `.env` value. The reviewer-owned checklist `checklists/merge.md` does not block tasks; its gaps were fixed in `spec.md` on 2026-11-30.

**Tests**: Required by the constitution (Principle II). Test tasks come before the code they check and must fail first. Each test checks what the user sees or a business rule. `fetch`, Google sign-in, secure store, and SQLite are mocked at the boundary with the existing mocks in `tests/mocks/`. No test calls a real platform. A test asserts a mocked call only where the call is the behavior (for example, the old GitHub token is dropped, or no sign-in opens on Bluesky).

**Organization**: Phase 2 adds the shared pieces (driver contract, YouTube `partial`, `mergeItems`, state fields, strings, `SignInCodeBox`, `ItemRow.disabled`) with no visible change, so every existing test keeps passing. It ships as its own commit. Phases 3 to 7 follow the spec's stories in priority order. US1 delivers the button and the basic merge. US2 hardens the merge for saved progress. US3 adds states and failures. US4 adds sign-in paths. US5 adds the move lock.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 to US5. Setup, Foundational, and Polish tasks have no label
- Paths are from the repository root

## Phase 1: Setup

**Purpose**: Status and a known-good start

- [X] T001 Set the `**Status**:` line in `specs/020-pick-reload/spec.md` to `In progress` (AGENTS.md: implementation has started).
- [X] T002 Run `npm test`, `npm run typecheck`, and `npm run lint` before any code change. All pass. Write the test count in the commit message of the Phase 2 commit.

---

## Phase 2: Foundational (shared code, no visible change)

**Purpose**: The generic pieces every story needs (research R1, R3, R4, R5, R7, R8, R9; data-model.md; contracts/platform-driver-changes.md)

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

### Tests for Phase 2

- [X] T003 [P] Extend `tests/unit/progressStore.test.ts` with a `mergeItems` block. Seed a progress with rows of kinds `channel` and `playlist` in every status, then call `mergeItems(progressId, fresh, kinds, partial)` and read back with `getItems`. Cover every row of data-model.md "Saved: progress_item" and "Removal rule":
  - a fresh item that exists: `title` and `thumbnail_url` updated, `picked`, `status`, `reason`, `work` unchanged;
  - `data` replaced only when "`work IS NULL` and `status IN ('waiting','later')` and the ID is not in `partial`"; kept for a row with `work` set, for `moved`, `already_there`, `couldnt_move`, `moving`, and for an ID in `partial`;
  - a new item inserted as `waiting` with the `picked` value given in `fresh`; a new item whose ID is in `partial` not inserted;
  - a gone row deleted when its status is `waiting`, `later`, or `couldnt_move`, with or without `work`; kept when `moved`, `already_there`, or `moving`;
  - rows of a kind not in `kinds` untouched even when absent from `fresh`, and fresh items of a kind not in `kinds` not inserted;
  - the result is `{ added, removed }` with the right counts;
  - all or nothing: make one statement throw (spy on the mock database's `runAsync` to reject on the third call) and check every row is exactly as before (FR-RL-023, SC-005);
  - a deleted progress: `mergeItems` returns `{ added: 0, removed: 0 }` and inserts no row.
- [X] T004 [P] Extend `tests/unit/youtubeDriver.test.ts`: when `listPlaylistVideos` fails for one playlist, `listOld` returns that playlist with its `itemId`, `kind: 'playlist'`, `title`, `thumbnailUrl`, and `data: null`, lists its ID in `partial`, and does not put `playlist` in `missing`; the other playlists and the channels are returned as usual. When `listMyPlaylists` fails, `playlist` is in `missing` and `partial` is empty or absent (contracts/platform-driver-changes.md). `youtubeDriver.oneAccount` is `true`.
- [X] T005 [P] Extend `tests/unit/appState.test.ts`: `setReloading` sets `reloading`; `setReloadNote` sets `reloadNote`; `setStep`, `startFlow`, `setOld`, and `reset` set `reloadNote` to `null`; `startFlow` and `reset` set `reloading` to `false`; `initialState` has `reloading: false` and `reloadNote: null`.
- [X] T006 [P] Extend the first-load tests in `tests/components/youtubePlaylists.test.tsx`: when one playlist's videos fail on the first old sign-in, that playlist is not on Pick and the screen shows `strings.loadPartial` (same visible result as before this feature).

### Implementation for Phase 2

- [X] T007 Update `src/platforms/driver.ts` per contracts/platform-driver-changes.md: `oneAccount?: boolean` with the one-line comment "The platform's sign-in holds one account at a time. Signing in to the old account signs the new one out (spec 020, FR-RL-014)."; `listOld(): Promise<{ items: NewItem[]; missing: string[]; partial?: string[] }>` with a comment "partial: item IDs whose own contents could not be read; returned with data null."
- [X] T008 Update `src/platforms/youtubeDriver.ts`: set `oneAccount: true`. In `readPlaylists`, return `{ items, failed, partial }`; a playlist whose `listPlaylistVideos` throws is pushed with `data: null` and its `itemId` added to `partial`; `failed` is set only when `listMyPlaylists` throws. `listOld` returns `partial` and puts `playlist` in `missing` only when `failed`.
- [X] T009 Add `mergeItems` to `src/store/progressStore.ts` with the signature in data-model.md "New store function" and the header comment "Merges one fresh read of the old account into a progress (spec 020, Merge rules). kinds: the kinds this read covered. partial: IDs whose own contents failed to read." Inside one `db.withTransactionAsync`: return zero counts if `SELECT 1 FROM progress WHERE id = ?` finds nothing; read the saved rows of the covered kinds; for each fresh item of a covered kind, `UPDATE title, thumbnail_url, updated_at` and also `data` with `WHERE ... AND work IS NULL AND status IN ('waiting','later')` unless its ID is in `partial`, or `INSERT` it as `waiting` with its `picked` unless its ID is in `partial`; then `DELETE` saved rows of the covered kinds whose `item_id` is not in the fresh list and whose `status IN ('waiting','later','couldnt_move')`. Count inserts and deletes. Add `// ponytail: one statement per row inside one transaction; batch into multi-row statements if a merge of many thousand items is slow on low-end phones` (research R11).
- [X] T010 Update `src/state/AppState.tsx`: add `reloading: boolean` ("A reload is running: sign-in, read, or merge. Not saved.") and `reloadNote: string | null` ("The result line of the last reload. Not saved.") to `State` and `initialState` (`false`, `null`); add actions `{ type: 'setReloading'; reloading: boolean }` and `{ type: 'setReloadNote'; note: string | null }`; clear `reloadNote` in `setStep`, `setOld`, `startFlow`, and `reset` (the last two already return `initialState` fields).
- [X] T011 Update `src/state/flows.ts`: export `driverOf`, `pickOrder`, `noticeFor`, `withDefaultPick`, `signInAs`, `failNotice`, `whileSigningIn`, and `openPair` for reuse by `reloadFlow.ts` (research R1; no copies). In `signInOld` and `allowOld`, drop items whose `itemId` is in `partial` before `saveItems`, and show `strings.loadPartial` when `missing` or `partial` is not empty.
- [X] T012 [P] Add to `src/strings.ts` (research R9, contracts/reload-ui.md "Messages"): in `strings`, `reload: 'Reload'`, `reloading: 'Reloading…'`, `reloadHint: 'Reads the list from your old account again.'`, `reloadWaitHint: 'Wait until the move ends.'`, `reloadPartial: "Some items couldn't load. The rest were reloaded."`, `notYourOld: 'This is not your old account. Sign in to it to reload.'`, `reloadSignsOutNew: "You'll need to sign in to your new account again after this."`, `goOn: 'Go on'`, `allowAgainHint: 'Signs in to your old account to read these again.'`; and `export const reloaded = (added: number, removed: number) => ...` returning "Reloaded. N new, M gone.", "Reloaded. N new.", "Reloaded. M gone.", or "Reloaded. Nothing changed." (zero parts left out, FR-RL-027).
- [X] T013 [P] Create `src/ui/SignInCodeBox.tsx` by moving the code block out of `src/ui/AccountCard.tsx` (the `if (code)` branch: code text with `codeLabel`, hint, Copy and Cancel buttons, and its styles). Props: `code: { code: string; hint: string | null }`, `onCancel?: () => void`. Use it in `AccountCard` with no visible change (research R7).
- [X] T014 [P] Update `src/ui/ItemRow.tsx`: optional `disabled?: boolean` prop; the row is locked when `greyed || disabled || status is already_there or moved`, and `accessibilityState.disabled` follows it. No style change for `disabled` alone (the list stays readable during a reload).
- [X] T015 Run `npm test`, `npm run typecheck`, and `npm run lint`. All pass, with no existing expected text changed. Commit as `refactor(pick): add merge, partial reads, and reload state for spec 020`.

**Checkpoint**: Shared code ready. The app behaves exactly as before.

---

## Phase 3: User Story 1 - See new and gone items after a change on the old account (Priority: P1) 🎯 MVP

**Goal**: A Reload button on Pick reads the old account again when the app can read it now, merges the result, and shows the result line.

**Independent Test**: With a progress of 10 items and some unpicked, add 3 and remove 1 unmoved item in the mocked old account, tap Reload: 12 rows, the 3 new ones follow the kind's default pick, the removed one is gone, other picks unchanged, and "Reloaded. 3 new, 1 gone." shows.

### Tests for User Story 1

- [X] T016 [P] [US1] Create `tests/unit/reloadFlow.test.ts` with the no-sign-in path: with `canAct('old')` true, `reloadOld` calls no `signIn`, calls `listOld` once, merges, and dispatches the new items and `reloadNote` "Reloaded. 3 new, 1 gone."; "Reloaded. Nothing changed." when the list is the same; new items get the kind default pick (`startUnpicked` kinds unpicked) and kinds without new-account access are unpicked (FR-RL-018); when the new account can act, new items it already has become `already_there` and still count as new (FR-RL-022, FR-RL-027); Reload never changes `oldAccount`, `newAccount`, or `progressId` and never creates a progress (FR-RL-025); a second `reloadOld` while the first runs does nothing (one `listOld` call); a `needsOld` kind's rows are untouched even if `listOld` returns items of it (FR-RL-015).
- [X] T017 [P] [US1] Create `tests/components/pickReload.test.tsx` (use the GitHub or YouTube world helpers in `tests/components/`): Pick shows a button with role `button`, label "Reload", hint "Reads the list from your old account again.", and the `refresh` icon, in the tool row above the list (FR-RL-001 to FR-RL-003); its style has `minHeight` and `minWidth` of at least 48 (FR-RL-004); the `FlatList` has no `refreshControl` and no `onRefresh`, and no read happens on mount or on return to Pick (FR-RL-005); after a tap, new rows appear in their section and normal order, the gone row is gone, the counter changes, and the result line is shown with `accessibilityLiveRegion="polite"`; the line goes away after the next pick change or search edit (FR-RL-027); search text and collapsed sections stay after a reload (Edge Cases).

### Implementation for User Story 1

- [X] T018 [US1] Create `src/state/reloadFlow.ts` with `export async function reloadOld(state: State, dispatch: Dispatch<Action>): Promise<void>` (research R1, R3, R8). Steps: return if a module-level `let run: Promise<void> | null` is set, or `state.reloading`, `state.moveState === 'moving'`, `state.signingIn`, `!state.oldAccount`, or `!state.progressId`; keep `progressId` and wrap later dispatches as `{ type: 'forProgress', progressId, action }`; set `reloading` true and clear the notice and `reloadNote`; if `driver.canAct('old', oldAccount.id)` is false, leave a `// US4` placeholder that sets the notice `strings.signInFailed` and returns (US4 replaces it); call `listOld()`; build `covered = driver.kinds.filter(k => !k.needsOld).map(k => k.id).filter(k => !missing.includes(k))`; call `mergeItems(progressId, withDefaultPick(driver, items.filter(i => covered.includes(i.kind))), covered, partial ?? [])`; if `state.newAccount` and `driver.canAct('new', newAccount.id)`, call `openPair(driver, d, progressId)`, else dispatch `setItems` from `getItems(progressId, pickOrder(driver))`; set `reloadNote` to `reloaded(added, removed)`; always set `reloading` false and clear `run` in `finally`. On iOS, call `AccessibilityInfo.announceForAccessibility(note)` when a note is set (`Platform.OS === 'ios'`, research R9).
- [X] T019 [P] [US1] Create `src/ui/ReloadButton.tsx` per contracts/reload-ui.md "Reload button": props `busy: boolean`, `disabled: boolean`, `hint: string`, `onPress: () => void`; a bordered `Pressable` with `minHeight` and `minWidth` `TOUCH_TARGET`, Ionicon `refresh` and the label `strings.reload`, or an `ActivityIndicator` and `strings.reloading` when `busy`; `accessibilityRole="button"`, `accessibilityLabel` equal to the shown label, `accessibilityHint={hint}`, `accessibilityState={{ disabled, busy }}`; theme colors from `useTheme`.
- [X] T020 [US1] Update `src/ui/PickStep.tsx`: make the search row `[search box (flex 1)] [ReloadButton]` with `flexWrap: 'wrap'` and a gap (research R10); show the button only when the platform's `section` in `PLATFORMS` is `automatic` (FR-RL-001); `onPress` dispatches `setReloadNote: null` and calls `reloadOld(state, dispatch)`; show `state.reloadNote` in the bottom bar above the Move button in `colors.success` with `accessibilityLiveRegion="polite"`; dispatch `setReloadNote: null` in the row toggle, both All handlers, the Move handler, the Reload handler, the Allow handlers, and `onChangeText` of the search box; section collapse does not clear it (contracts/reload-ui.md "Messages").
- [X] T021 [US1] Run `npm test` and `npm run typecheck`. Commit as `feat(pick): add Reload button that merges a fresh old-account read`.

**Checkpoint**: Reload works when the app can read the old account now (YouTube with the old account signed in; Bluesky after US4).

---

## Phase 4: User Story 2 - Keep saved progress safe (Priority: P1)

**Goal**: Moved, Tomorrow, Already there, and half-done rows survive a reload exactly as the Merge rules say, and the result survives an app restart.

**Independent Test**: A progress with 4 Moved, 6 Tomorrow, and 1 half-copied playlist (10 of 30 videos). The old playlist changes and 1 Moved channel is unfollowed. After Reload, statuses are unchanged, the Moved row stays, and Continue copies videos 11 to 30 of the saved list into the same copy.

### Tests for User Story 2

- [X] T022 [P] [US2] Extend `tests/components/youtubePlaylists.test.tsx`: after a move paused at the limit with a half-copied playlist showing "10 of 30 videos", the mocked old playlist gets videos added and removed and a Moved channel is unfollowed; tap Reload (old account signed in): the playlist row still shows "10 of 30 videos" and its pick, the Moved channel row stays Moved, Tomorrow rows stay Tomorrow and picked; Continue (after the new-account sign-in) sends `playlistItems.insert` only for saved videos 11 to 30 to the same copy ID (FR-RL-021, SC-004). An unpicked half-done playlist stays unpicked. A playlist that has not started shows the new video count after Reload. A half-copied playlist deleted on the old account leaves the list, counts as gone, and no request goes to the new account (FR-RL-019).
- [X] T023 [P] [US2] Extend `tests/unit/reloadFlow.test.ts`: after `reloadOld`, a fresh `getItems` (as after closing and reopening the app) returns the merged rows, picks, and statuses (US2 scenario 6); a gone `couldnt_move` row is removed and a still-present one keeps its status and is not retried (Edge Cases); an item Moved, removed, and added again with the same ID stays Moved (Edge Cases).

### Implementation for User Story 2

- [X] T024 [US2] No new code is expected: `mergeItems` (T009) carries the rules. If T022 or T023 fails, fix it in `src/store/progressStore.ts` (`mergeItems`) or `src/state/reloadFlow.ts` only, and keep the rule text of data-model.md. Run `npm test`. Commit as `test(pick): cover saved progress across a reload`.

**Checkpoint**: P1 stories done. A reload can never move an item twice or lose moved work.

---

## Phase 5: User Story 3 - Clear loading, error, and empty states (Priority: P2)

**Goal**: The busy state, locked controls, failure messages, the partial message, and the empty list behave as the spec says.

**Independent Test**: Simulate a slow read, no internet, a platform limit, a partial read, and an empty old account. Check the busy button, locks, each message, that the list does not change on failure, and that Moved rows stay on an emptied list.

### Tests for User Story 3

- [X] T025 [P] [US3] Extend `tests/components/pickReload.test.tsx`: while `listOld` is pending, the button reads "Reloading…" with a spinner and is disabled, the list stays visible, Move, row checkboxes, the list and section All boxes, and Allow buttons are disabled (`accessibilityState.disabled`), and search and section collapse still work (FR-RL-008, FR-RL-026); a `DriverError('retry')` shows "No internet. Try again when you're online." with rows unchanged; `DriverError('later')` shows the driver's `limitReached` text with rows unchanged; any other error shows `strings.signInFailed` with rows unchanged (FR-RL-028); `missing: ['playlist']` or a `partial` ID shows "Some items couldn't load. The rest were reloaded." instead of a counts line and keeps the failed kind's rows (FR-RL-024, US3 scenario 4); an empty fresh list with no moved work shows the platform's `noItems` text and no Move button; an empty fresh list with Moved and Already there rows keeps only those (FR-RL-029).

### Implementation for User Story 3

- [X] T026 [US3] Update `src/state/reloadFlow.ts`: wrap `listOld` and `mergeItems` in `try/catch` and set the notice with `noticeFor(e, driver, state.items)`, leaving rows unchanged (the merge transaction rolls back on its own); after a merge, when `missing` has a covered kind or `partial` is not empty, set the notice `strings.reloadPartial` and leave `reloadNote` null; if `openPair` or `checkNew` throws after the merge, keep the merge, dispatch `setItems` from `getItems`, and still show the result line (plan "Error handling map").
- [X] T027 [US3] Update `src/ui/PickStep.tsx`: pass `disabled={state.reloading}` to every `ItemRow`; disable the list All, the section All, both Allow buttons, and Move while `state.reloading` (add it to the existing `moving || !!state.signingIn` checks and their `accessibilityState`); pass `busy={state.reloading}` to `ReloadButton`. Run `npm test`. Commit as `feat(pick): show reload busy, failure, and partial states`.

**Checkpoint**: Every outcome of a reload is visible and safe.

---

## Phase 6: User Story 4 - Sign in to the old account only when needed (Priority: P2)

**Goal**: Reload signs in to the old account only when the app cannot read it now, accepts only that account, warns on one-account platforms, shows a device code on Pick, and never reads Bluesky mutes and feeds; their own "Allow" reloads them.

**Independent Test**: On GitHub, tap Reload: the code shows on Pick; a different account is refused; the old account reloads the list and its token is dropped again. On YouTube with the new account signed in, the warning shows; Cancel changes nothing; Go on reloads and To asks for the same new account. On Bluesky, Reload opens no browser and keeps mute rows; "Allow" on Mutes reloads only mutes.

### Tests for User Story 4

- [X] T028 [P] [US4] Extend `tests/unit/reloadFlow.test.ts`: with `canAct('old')` false, `reloadOld` calls `signIn('old', [], onCode, signal, oldAccount.handle)` (FR-RL-010); a different account is signed out with `signOut('old')`, shows "This is not your old account. Sign in to it to reload.", and leaves rows unchanged (FR-RL-011); `cancelled` shows no notice and changes nothing; `failed` shows `strings.signInFailed` (FR-RL-012); with `oneAccount` and a signed-in new account, the `Alert.alert` title is "You'll need to sign in to your new account again after this." with buttons "Go on" and "Cancel"; Cancel calls no `signIn` and changes nothing; Go on signs in, reloads, then sets `newAccount` to `null` and `expectedNew` to the saved new account, and the progress keeps its new account (FR-RL-014, FR-RL-025); without `oneAccount`, no alert shows.
- [X] T029 [P] [US4] Extend `tests/components/githubPick.test.tsx`: tap Reload; the device code shows on Pick in `SignInCodeBox` with Copy and Cancel (the To and From panes are not needed, at a Compact width); Cancel ends the sign-in with no notice; after a sign-in as the old account, the list reloads and the old token is gone (`getOld()` is `null`) (FR-RL-013, research R7); a sign-in as another account shows the refusal.
- [X] T030 [P] [US4] Extend `tests/components/blueskyMutesFeeds.test.tsx`: with mute and feed rows on Pick, Reload opens no browser (`openAuthSessionAsync` not called), reloads people, blocks, and lists, and keeps every mute and feed row (FR-RL-015); the Mutes section header shows an "Allow" button with label "Allow Mutes" and hint "Signs in to your old account to read these again."; tapping it signs in for `mute` only, merges only mute rows (a gone unmoved mute is removed, a new one added), leaves feed rows unchanged, and shows the result line; the first "Allow" on an empty locked Mutes section behaves as before (rows added, no result line).
- [X] T031 [P] [US4] Extend `tests/unit/blueskyDriver.test.ts`: with a saved private old-account session but no look-up in this app run (as after a restart), `canAct('old', did)` is `false`; after `signIn('old', [], ..., handle)` looks the account up and a session exists, it is `true`. Extend `tests/unit/reloadFlow.test.ts` with the Bluesky driver: with a saved session and no look-up, Reload looks the account up (no browser) and reloads instead of showing `strings.signInFailed` (contracts/platform-driver-changes.md "Bluesky driver changes").
- [X] T032 [P] [US4] Extend `tests/components/youtubePlaylists.test.tsx` or `tests/components/moveFlow.test.tsx`: with the new account signed in, tap Reload, choose Go on in the mocked alert, sign in to the old account; after the reload, To shows the new account signed out and asks for that exact account (`signInTo(handle)` text when opened), and the next Move asks for the new account.

### Implementation for User Story 4

- [X] T033 [US4] Update `src/state/reloadFlow.ts`: replace the US1 placeholder. When `canAct('old')` is false: if `driver.oneAccount && state.newAccount`, ask with `Alert.alert(strings.reloadSignsOutNew, undefined, [{ text: strings.cancel, style: 'cancel' }, { text: strings.goOn }], { cancelable: true, onDismiss: cancel })` wrapped in a Promise, and return on Cancel; run `whileSigningIn(d, 'old', () => signInAs(state, d, 'old', [], oldAccount.handle))`; on `!ok`, set `failNotice(reason)` and return; on another account, `await driver.signOut('old')`, set `strings.notYourOld`, and return. After the merge, when `driver.oneAccount` and `state.newAccount` and `!(await driver.canAct('new', newAccount.id))`, dispatch `setNew: null` and `setExpectedNew: newAccount` (FR-RL-014). Add `// ponytail: look-up by saved handle; pass the account's DID (lookup accepts it) if users who changed handles report a refusal` above the `signInAs` call (research R2).
- [X] T034 [P] [US4] Update `canAct` in `src/platforms/blueskyDriver.ts`: for `role === 'old'`, return `oldTarget?.did === accountId && (await blueskyStores.hasSession(accountId))`. Comment: "listOld needs the looked-up account in memory; after a restart only a new look-up sets it."
- [X] T035 [US4] Update `src/ui/PickStep.tsx`: while `state.reloading` and `state.signInCode?.role === 'old'`, show `SignInCodeBox` above the list with `onCancel={cancelSignIn}` (research R7); give section headers of `needsOld` kinds that hold rows a key-icon "Allow" button (label `${strings.allow} ${heading}`, hint `strings.allowAgainHint`) that calls `allowOld(state, dispatch, kind)`, disabled while reloading, moving, or signing in (contracts/reload-ui.md "Bluesky Allow").
- [X] T036 [US4] (Done as `reloadKind` in `src/state/reloadFlow.ts` so the flow module owns the merge and result line and no import loop forms; `allowOld` only gained `whileSigningIn`.) Update `allowOld` in `src/state/flows.ts` to take `kind: string` (research R6): sign in for `[kind]` only, inside `whileSigningIn(dispatch, 'old', ...)` so `signingIn` is set and Reload is disabled while the sign-in waits (FR-RL-006, analyze C2); when that kind already has rows, set `reloading` for the run, merge with `mergeItems(progressId, withDefaultPick(driver, items), [kind].filter(k => !missing.includes(k)), partial ?? [])`, then `openPair` or `setItems`, and set `reloadNote` (or `strings.reloadPartial`); when it has no rows, keep today's path (add rows, no result line). Update the existing locked-section call in `PickStep.tsx` to pass `r.kind`.
- [X] T037 [US4] Run `npm test`. Commit as `feat(pick): sign in to the old account for Reload only when needed`.

**Checkpoint**: Reload works on YouTube, GitHub, and Bluesky with each platform's own access rules.

---

## Phase 7: User Story 5 - No Reload during a move (Priority: P2)

**Goal**: Reload is disabled with a clear hint while a move runs, and Move is disabled while a reload runs.

**Independent Test**: Start a move: Reload is disabled and its hint is "Wait until the move ends." Let the move pause at the limit: Reload is enabled.

### Tests for User Story 5

- [X] T038 [P] [US5] Extend `tests/components/pickReload.test.tsx`: while `moveState === 'moving'`, Reload has `accessibilityState.disabled` true and the hint "Wait until the move ends.", and pressing it calls no `listOld` (FR-RL-006); with `moveState` `limit`, `offline`, `auth`, `stopped`, or `done`, Reload is enabled with the normal hint (FR-RL-007); while a sign-in waits on From or To (`signingIn` set), and while a Bluesky "Allow" sign-in waits on Pick, Reload is disabled; while a reload runs, Move is disabled and pressing it starts no move (US5 scenario 3).

### Implementation for User Story 5

- [X] T039 [US5] Update `src/ui/PickStep.tsx`: pass `disabled={state.reloading || moving || !!state.signingIn}` and `hint={moving ? strings.reloadWaitHint : strings.reloadHint}` to `ReloadButton`. Run `npm test`. Commit as `feat(pick): lock Reload during a move`.

**Checkpoint**: All five stories work on their own.

---

## Phase 8: Polish & Cross-Cutting Concerns

- [X] T040 [P] Extend `tests/components/pickReload.test.tsx` for layout (Principle VI, FR-RL-031, FR-RL-032) with the helpers in `tests/components/window.ts`: at Compact (360 points) and Medium (700 points) the button is in the Pick tool row; at 320 points with `fontScale` 2 the label "Reload" is not cut (no `numberOfLines` on it) and the row wraps; at Expanded (900 points) the button is inside `pane-pick`; a window change during a pending reload keeps the same `PickStep` (search text kept) and `listOld` is called once; going to To during a pending reload, letting the read finish, and coming back to Pick shows the new rows and the result line (spec Edge Cases).
- [X] T041 [P] Extend `tests/components/largeText.test.tsx` if it lists Pick controls: add the Reload button to its checks.
- [X] T042 Check the Bluesky known limit: add `// ponytail: Bluesky reads stop at 50,000 items, rows past that count as gone on Reload; throw at the cap if an account that large appears` above `MAX_PAGES` in `src/api/bluesky.ts` (research R4).
- [X] T043 Run `npm test`, `npm run typecheck`, and `npm run lint`. All pass. Run `npm audit` and confirm no high or critical issue (no dependency was added).
- [ ] T044 Run the device checks in `specs/020-pick-reload/quickstart.md` on Android, including the SC-006 speed check (about 500 items under 10 seconds), (local build, `npx expo run:android`) and record the result of each in this file under "Device check results". If a check cannot run (for example no second test account), write why.
- [ ] T045 Commit any polish as `test(pick): cover Reload layout and large text`. Push the branch and update PR #61's description.

---

## Dependencies & Execution Order

### Phase dependencies

```mermaid
flowchart LR
    P1["Phase 1 Setup"] --> P2["Phase 2 Foundational"]
    P2 --> US1["Phase 3 US1 (MVP)"]
    US1 --> US2["Phase 4 US2"]
    US1 --> US3["Phase 5 US3"]
    US1 --> US4["Phase 6 US4"]
    US1 --> US5["Phase 7 US5"]
    US2 --> Polish["Phase 8 Polish"]
    US3 --> Polish
    US4 --> Polish
    US5 --> Polish
```

- Phase 2 blocks everything: the merge, state fields, and strings are used by every story.
- US1 adds `reloadOld`, `ReloadButton`, and the Pick wiring that US2 to US5 extend.
- US2 to US5 depend only on US1. US3, US4, and US5 all edit `src/ui/PickStep.tsx` and US3 and US4 both edit `src/state/reloadFlow.ts`, so run them one after another in priority order (US3, US4, US5) unless each works on its own branch.

### Within each phase

- Tests first; they must fail before the code is written.
- Store and driver before flow; flow before UI.
- Commit at each checkpoint (AGENTS.md: one logical change per commit).

## Parallel Opportunities

- Phase 2 tests T003 to T006 are in four different files: run them together.
- Phase 2 code T012 (strings), T013 (`SignInCodeBox`), and T014 (`ItemRow`) touch separate files: run them together, after T007 to T011 or beside them.
- US1: T016 and T017 together; T019 (`ReloadButton`) beside T018 (`reloadFlow`).
- US4 tests T028 to T032 are in five files: run them together.

### Parallel example: Phase 2

```text
T003 tests/unit/progressStore.test.ts (mergeItems)
T004 tests/unit/youtubeDriver.test.ts (partial)
T005 tests/unit/appState.test.ts (reload fields)
T006 tests/components/youtubePlaylists.test.tsx (first load unchanged)
```

### Parallel example: User Story 4

```text
T028 tests/unit/reloadFlow.test.ts (sign-in paths)
T029 tests/components/githubPick.test.tsx (code on Pick)
T030 tests/components/blueskyMutesFeeds.test.tsx (Allow reload)
T031 tests/unit/blueskyDriver.test.ts (canAct after restart)
T032 tests/components/moveFlow.test.tsx (one-account warning)
```

## Implementation Strategy

### MVP first

1. Phase 1 and Phase 2 (no visible change, one commit).
2. Phase 3 (US1): the button and the merge when the old account can be read now.
3. Stop and check: `npm test`, then on a device with YouTube while the old account is signed in.

### Then, in order

4. US2: proves saved progress is safe (P1, needed before any release).
5. US3: states and failures.
6. US4: sign-in paths; after this, Reload works on GitHub and Bluesky.
7. US5: the move lock.
8. Polish and device checks, then mark the spec `Implemented` when PR #61 is merged.

## Device check results

Run on 2026-11-30 on the `Pixel_6_API_33` AVD with a local debug build (`npx expo run:android`) with YouTube test accounts and, for part of check 4, a Bluesky account. At the first run the YouTube old account had 181 items (142 channels and 39 playlists). T044 stays open because checks 1 and 2, and the GitHub part of check 4, are not complete. The 500-item part of check 6 is skipped by the project owner.

| Check | Result |
| --- | --- |
| 1 New and gone | Not run. It is written for GitHub, and only the YouTube accounts were signed in. |
| 2 Saved progress safe | Partly passed. A copy of a 27-video playlist stopped at 7 videos in airplane mode. After a reload with the old-account sign-in, the row still showed "7 of 27 videos" and stayed picked, Moved rows stayed Moved, and the pause stayed. After the new-account sign-in, Continue finished the copy (the app reported 1 video that could not be added). Not run: adding a video and unsubscribing on the old account, and a check on YouTube that the copy used the same playlist. |
| 3 States | Passed. In airplane mode the list stayed and "No internet. Try again when you're online." showed. During a reload the button showed "Reloading…" with a spinner, and taps on the row checkbox and both "All" checkboxes changed nothing. The "All" checkboxes did not look dimmed while locked. They are now dimmed, checked on the AVD. |
| 4 Sign-in only when needed | Failed, then passed after the fix in `d57045e` (YouTube). When the new account was signed in and the wrong account was picked, the "This is not your old account" message did not show, because the sign-out of the new account cleared it. After the fix it showed. The warning's Cancel changed nothing, and a reload while the old account was signed in asked for no sign-in. Bluesky passed: Reload opened no sign-in page, both before and after Mutes and Feeds were allowed, and it kept the 2 mute rows, the 4 feed rows, and an unpicked mute. "Allow" on Mutes with rows opened the sign-in, and after the sign-in the list showed the result line and kept the pick. That only mutes were read again was not visible on screen, because nothing had changed on the account. The GitHub step was not run. |
| 5 No reload during a move | Passed on screen. Reload was dimmed and a tap did nothing. TalkBack was not tested. |
| 6 Speed (SC-006) | Failed, then improved. At first, one reload of 181 items took 34 to 45 seconds on screen. Temporary timing logs showed two costs: the playlist videos were read one playlist at a time, and the merge wrote every saved row even when nothing changed (3.7 seconds). After reading 10 playlists at a time and writing only changed rows, three reloads of 182 items (143 channels and 39 playlists) took 7.9 to 8.5 seconds, with a merge of about 0.2 seconds. Not measured: a list of about 500 items. The project owner decided to skip that test because lists of that size are rare. The read time grows mostly with the number of playlists and their video pages. |
| 7 Layout | Passed. At font scale 2.0 the button kept its label, and after a rotation during a reload the reload finished once and showed its result. A font size change restarts the app to Home, so the size was set before the reload started. |

Automated checks after the fixes: 958 tests, typecheck, and lint pass. `npm audit` was last run before the device checks, with 28 moderate findings and none high or critical.
