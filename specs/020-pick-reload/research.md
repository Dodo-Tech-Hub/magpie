# Research: Reload the Pick List

Decisions for [plan.md](plan.md). Each one names the spec requirement it serves. The code that exists today is the baseline: `src/state/flows.ts`, `src/store/progressStore.ts`, `src/platforms/*Driver.ts`, `src/ui/PickStep.tsx`.

## R1. Where the reload logic lives

- **Decision**: a new flow module `src/state/reloadFlow.ts` with one exported action, `reloadOld(state, dispatch)`, and the shared helper it needs from `flows.ts` (`openPair`, `signInAs`, `failNotice`, `noticeFor`, `withDefaultPick`, `pickOrder`, `driverOf`) exported from `flows.ts` instead of copied. The merge itself is a store function, `mergeItems`, in `src/store/progressStore.ts` (R3). The UI only calls `reloadOld` and reads state.
- **Rationale**: `flows.ts` is already 495 lines and holds the sign-in, move, and save actions. Reload is a separate capability with its own sign-in rules, so Principle IV ("extend, do not patch", "one job per file") puts it in its own file in the folder that owns flow actions (`src/state/`). The merge is pure data work in one transaction, so it belongs with the other progress writes and can be unit tested against the SQLite mock.
- **Alternatives considered**: (a) Add `reloadOld` to `flows.ts`: simplest, but the file keeps growing past one job. (b) A new `src/reload/` folder: rejected, no folder rule needs it; `src/state/` already owns user actions.

## R2. Can the app read the old account now? (FR-RL-009, FR-RL-010, FR-RL-013)

- **Decision**: use the existing `driver.canAct('old', oldAccount.id)`. When it is false, call the existing `driver.signIn('old', [], onCode, signal, oldAccount.handle)` through `signInAs`, so each platform uses the old-account sign-in it already has and the read-only access its spec lists. After the read, each driver already drops what its spec says (GitHub `dropOld` in `listOld`'s `finally`, Bluesky cancels a private session in `listOld`'s `finally`, YouTube keeps the one signed-in account as today).

| Platform | `canAct('old')` today | What Reload does when false |
| --- | --- | --- |
| YouTube | The signed-in Google account is the old one. | Native Google sign-in with `youtube.readonly` (FR-RL-014 warning first when the new account is signed in, R5). |
| GitHub | An old token is held. Always false after the first read (dropped at once). | Device code sign-in with no scope, code shown on Pick (R7). Token dropped again after the read. |
| Bluesky | A private old-account session is held and the old account was looked up in this app run (fix in the driver, see contracts). Almost always false. | Public look-up by handle, no browser, no session (`signIn` with no kinds). Mutes and feeds are not read (R6). |

- **Rationale**: no new driver member is needed to decide or to sign in. The rules each platform spec set for the old account stay exactly as they are (Principle III.1).
- **Alternatives considered**: a new `driver.reloadOld()`: rejected, it would duplicate `signIn` plus `listOld` in every driver.
- **Known limit**: on Bluesky the look-up uses the saved handle. If the old account changed its handle, the look-up finds another account or none, and Reload refuses it (FR-RL-011). `// ponytail: look-up by saved handle; pass the account's DID (lookup accepts it) if users who changed handles report a refusal`.

## R3. The merge (FR-RL-016 to FR-RL-023, Merge rules table)

- **Decision**: a new store function `mergeItems(progressId, fresh, kinds, partial)` that runs in one `withTransactionAsync` and returns `{ added: number; removed: number }`. `kinds` is the set of kinds this read covered (R4). Rows of other kinds are not touched. Per row of a covered kind:

| Fresh list has it? | Saved row | SQL effect |
| --- | --- | --- |
| Yes | Exists, `work IS NULL` and status `waiting` or `later`, ID not in `partial` | `UPDATE title, thumbnail_url, data` |
| Yes | Exists, any other case (moving started, Moved, Already there, Couldn't move, or ID in `partial`) | `UPDATE title, thumbnail_url` only |
| Yes | Missing | `INSERT` as `waiting`, `picked` from the kind's default (`withDefaultPick`), unless the ID is in `partial` (then skipped: no saved contents to fall back on) |
| No | Status `waiting`, `later`, or `couldnt_move` (with or without `work`) | `DELETE` |
| No | Status `moved`, `already_there`, or `moving` | Kept as is |

- "Moving started" is `work IS NOT NULL` (the YouTube copy saves `work` with its name before it makes the copy, spec 019 R4) or a status other than `waiting` and `later`. This keeps the half-copied playlist's snapshot (FR-RL-021, FR-PL-017) and the count in `work`.
- A `moving` row only exists after a crash (no move runs during a reload, FR-RL-006). It is kept, so `recoverInterrupted` can still settle it at the next new-account sign-in. The spec table has no row for it; keeping it can never lose a Moved item (SC-003).
- `picked` is never written for an existing row (FR-RL-017), so an unpicked half-done playlist stays unpicked (FR-PL-027).
- `added` counts inserted rows; `removed` counts deleted rows. Both feed the result line (FR-RL-027). Items that `checkNew` then marks Already there still count as new: the result line describes what changed on the old account. This settles the "Outstanding" item from clarify.
- **Rationale**: one transaction gives FR-RL-023 (all or nothing) for free. The existing `saveItems` cannot be reused: it never updates names or data, it deletes only `waiting` rows, and its own `ponytail:` comment says half-copied rows are dropped by accident there. Changing `saveItems` would change the first sign-in and `allowOld` too, so the merge is a separate function (Principle IV, extend, do not patch).
- **Alternatives considered**: (a) Generalize `saveItems` with options: rejected, boolean options for a second job. (b) Merge in memory and write the whole list back: rejected, larger writes and harder to keep atomic with the 5,000-video snapshots of spec 019.

## R4. Which kinds a read covers, and partial reads (FR-RL-015, FR-RL-024, Clarifications Q1 and Q3)

- **Decision**: Reload covers `driver.kinds` minus kinds with `needsOld` (R6) minus `missing` from `listOld`. Fresh items of other kinds that a driver happens to return are ignored. `listOld` gets one new optional field in its result: `partial?: string[]`, the item IDs whose own contents could not be read. Today only YouTube sets it.
- Every list read in the three API modules already throws on any failed page (`listMySubscriptions`, `readAll` in `youtubePlaylists.ts`, `readPages` and the GraphQL readers in `github.ts`, `pages()` in `bluesky.ts`). A thrown read makes the driver put the kind in `missing`, so a cut-off read never reaches the merge. Clarification Q1 needs no change to the API modules.
- YouTube change: in `readPlaylists`, a playlist whose `listPlaylistVideos` fails is no longer left out with the whole kind marked missing. It is returned with its name and picture, `data: null`, and its ID in `partial`. Only a failure of `listMyPlaylists` itself marks `playlist` missing. The first sign-in (`signInOld`) and `allowOld` filter `partial` items out before `saveItems`, so they behave as today (the playlist is left out and "Some items couldn't load" shows).
- Any `missing` kind or any `partial` ID makes Reload show "Some items couldn't load. The rest were reloaded." (FR-RL-024). When every covered kind is missing, the driver already throws, and Reload shows the failure message with the list unchanged (FR-RL-028).
- **Known limit**: Bluesky's `pages()` stops quietly after 500 pages (50,000 items). For an account above that, Reload would see rows past the cap as gone. `// ponytail: Bluesky reads stop at 50,000 items, rows past that count as gone on Reload; throw at the cap if an account that large appears`.
- **Alternatives considered**: a `read: string[]` field listing covered kinds: rejected, the flow already knows the kinds it asked for; only `partial` is new information.

## R5. One-account platforms (FR-RL-014, Clarification Q4)

- **Decision**: a new optional driver flag `oneAccount?: boolean`, set on the YouTube driver. When `oneAccount` is set, a new account is signed in (`state.newAccount`), and `canAct('old')` is false, Reload first asks with the system alert (`Alert.alert`) "You'll need to sign in to your new account again after this." with Go on and Cancel. After a successful read on such a platform, `canAct('new', newAccount.id)` is false, so the flow sets `newAccount` to null and `expectedNew` to the progress's new account, and To asks for that exact account (FR-033).
- **Rationale**: the warning must come before the sign-in, so the flow cannot learn this from `canAct('new')` after the fact (the trick `signInOld` uses). An explicit flag matches the existing driver flags (`switchSignsOut`, `resumesNew`). Using `!resumesNew` as a stand-in was rejected: it means something else.
- **Why a confirmation is allowed** (Principle I: confirmations only for destructive actions): the spec requires this one (FR-RL-014) because Go on ends the new account's sign-in, which the user must then redo. It uses the native alert, like `askToSave`, so no new screen.

## R6. Bluesky mutes and feeds (FR-RL-015, Clarification Q3)

- **Decision**: Reload never covers a `needsOld` kind and never opens their sign-in. Their sections keep an "Allow" button after they hold rows. `allowOld` changes in two ways: (a) it takes the kind the user tapped and signs in for that kind only; (b) when that kind already has rows, it merges with `mergeItems(progressId, fresh, [kind], partial)` and shows the same result line; when the kind has no rows yet (first Allow), it keeps today's behavior (add rows, no result line).
- **Rationale**: one merge path gives the same rules everywhere. The first Allow keeps its current look, so spec 013 tests do not change.
- **Note**: the Bluesky driver's `listOld` reads mutes and feeds whenever a private session exists. Reload ignores those fresh items because the kinds are not covered (R4), so no driver change is needed.

## R7. GitHub device code shown on Pick

- **Decision**: while Reload waits on a device code, Pick shows the code with Copy and Cancel in place, above the list. The code box in `src/ui/AccountCard.tsx` is moved into a new `src/ui/SignInCodeBox.tsx` and used by both `AccountCard` and `PickStep`. Cancel calls the existing `cancelSignIn()`. The code is also copied and the browser opened, as every device sign-in does (`signInAs`).
- **Rationale**: in a Compact window only Pick is on screen; today the old-account code shows on the From card, which the user cannot see. Principle IV "reuse first" asks to extract the shared block instead of copying it.
- **Alternatives considered**: send the user to From for the code: rejected, extra step and Pick would lose focus (Principle I).

## R8. Busy state, disabled controls, and leaving Pick (FR-RL-006 to FR-RL-008, FR-RL-026, FR-RL-032, Edge Cases)

- **Decision**: one new state field `reloading: boolean` (set for the whole sign-in plus read plus merge) and one `reloadNote: string | null` (the result line). Disabled while `reloading`: Reload, Move, row checkboxes (new `disabled` prop on `ItemRow`), list and section All boxes, Allow buttons. Reload is also disabled while `moveState === 'moving'` or `signingIn !== null`. Search and section collapse stay live.
- A module-level guard (`let reloadRun: Promise<void> | null`) makes a second call a no-op, like `running` for moves. Every dispatch after the first `await` goes through `{ type: 'forProgress', progressId, action }`, so a reload that ends after the user opened another progress or platform changes nothing on screen. The write itself is tied to `progressId`, so it lands in the right progress.
- Leaving Pick for a different platform: `leaveFlowFor` already asks to save; the reload's single transaction either has committed (then Save keeps the merged list) or has not (then it keeps the old list). "Don't save" deletes the progress; a later `mergeItems` call for a deleted progress finds no rows of that progress and inserts none (it checks the progress exists first and returns zero counts). This settles the second "Outstanding" item from clarify.
- `PickStep` stays mounted across window changes (`FlowView` keys, spec 010), and the reload runs outside React, so a fold or rotation cannot restart it (FR-RL-032).
- **Rationale**: the flow already uses this exact pattern (`running`, `forProgress`, `signingIn`). `loading` is not reused: From shows "Loading your list…" for it.

## R9. Result line and announcements (FR-RL-027, Android and iOS table)

- **Decision**: `reloadNote` is shown in Pick's bottom bar above the Move button, in the success color, with `accessibilityLiveRegion="polite"` (Android). On iOS the flow also calls `AccessibilityInfo.announceForAccessibility(note)` (`Platform.OS === 'ios'`), because live regions are Android only. The note clears on the next Pick action: a pick change, an All box, Move, Reload, Allow, or a search edit (each handler dispatches `setReloadNote: null`), and on `setStep`, `startFlow`, and `setOld` in the reducer.
- Texts go in `src/strings.ts`: `reloaded(newCount, goneCount)` builds "Reloaded. 3 new, 1 gone.", "Reloaded. 3 new.", "Reloaded. 1 gone.", or "Reloaded. Nothing changed."; `reload`, `reloading`, `reloadHint`, `reloadWaitHint`, `reloadPartial`, `notYourOld`, `reloadSignsOutNew`, `goOn`. FR-RL-030 says counts use platform item words "where a count names the items"; the agreed line ("3 new, 1 gone") names no item, so no per-platform word is needed.
- **Rationale**: `HomeView` already uses `accessibilityLiveRegion="polite"` for its error line; same pattern. `announceForAccessibility` is in React Native core, no dependency (Principle IV, simplest first, step 4).

## R10. Button placement and size (FR-RL-002 to FR-RL-004, FR-RL-031)

- **Decision**: Pick's tool row becomes `[search box (flex 1)] [Reload]` with `flexWrap: 'wrap'`, then the existing All and counter row. Reload is a bordered button with the `refresh` Ionicon and the "Reload" label, `minHeight` and `minWidth` `TOUCH_TARGET` (48, which also meets the 44-point iOS rule). While reloading, an `ActivityIndicator` replaces the icon and the label reads "Reloading…". At large font scale or a 320-point window, the button wraps under the search box (wrap, not truncation). In two panes it is inside the Pick pane, because it is part of `PickStep`.
- Reload is shown only when the platform is in `PLATFORMS` with `section: 'automatic'` and Pick shows a list (`state.oldAccount` set). Guided platforms have no driver flow today, so FR-RL-001's "MUST NOT show" holds by construction; the check on `section` keeps it true when guided platforms arrive.
- **Rationale**: matches the spec and needs no new layout values.

## R11. Read cost and speed (SC-006, platform sections)

- **Decision**: no new requests beyond today's `listOld` and `checkNew`. Reload costs what the first load costs (YouTube about 31 units for 500 channels and 10 playlists of 100 videos). The merge is one transaction of at most a few thousand short statements; on the SQLite mock and on device this is well under a second for 500 items, so SC-006 (500 items under 10 seconds) is bound by the network read, as today.
- **Update after the device check**: on the AVD, reading one playlist at a time and writing every saved row were too slow for SC-006. The YouTube driver now reads the videos of 10 playlists at a time (same requests and quota), and the merge writes only rows whose title, picture, or data changed.
- `// ponytail: one statement per row inside one transaction; batch into multi-row statements if a merge of many thousand items is slow on low-end phones`.
