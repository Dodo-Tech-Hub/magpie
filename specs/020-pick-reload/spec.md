# Feature Specification: Reload the Pick List

**Feature Branch**: `feature/pick-reload`

**Created**: 2026-11-29

**Status**: In progress

**Input**: User description: "Add a Reload button on the Pick screen that reads the list of items (channels, playlists, repos, and other kinds) again from the old account's platform. It applies to all platforms Magpie supports, not only YouTube, so write it in platform-neutral terms and put platform-specific notes (for example read-quota cost on YouTube) in clearly marked sections. Cover: where the button sits and its accessibility label; loading, error and empty states; what happens to the user's current picks and to saved progress (items already Moved, Tomorrow, or half done) after a reload; items that disappeared or were added on the old account since the last load; whether reload is allowed while a move is running; and behavior on Android and iOS."

**Related**: [001 Subscription Migration](../001-subscription-migration/spec.md) defines Pick, row states, and saved progress (FR-026, FR-033). [008 GitHub Platform](../008-github-platform/spec.md) defines Pick sections per kind (FR-GH-003, FR-GH-023, FR-GH-024) and drops the old account's token after the read. [013 Bluesky Platform](../013-bluesky-platform/spec.md) reads most kinds with no sign-in and reads mutes and feeds through a short "Allow" sign-in (FR-BS-020). [019 YouTube Playlists](../019-youtube-playlists/spec.md) adds half-copied playlists whose video list is saved when copying starts (FR-PL-017), and drops the saved progress of a half-copied playlist that is gone from the old account (019 Edge Cases). [010 Adaptive Layout](../010-adaptive-layout/spec.md) defines size classes and two panes.

## Summary

Today Pick reads the old account's list once, when the old account signs in (or when a saved progress is first made). After that, the list is frozen. If the user follows a new channel, stars a new repository, or deletes a playlist on the old account, Pick does not show it. The only way to see the change is to switch the old account, which loses the picks of that progress.

This feature adds one **Reload** button to Pick. It reads the old account's list again from the platform and merges the result into the current progress. Picks, row states, and saved progress are kept. Items that are new on the old account are added. Items that are gone from the old account are removed, unless the app has already moved them. A move that is running blocks Reload.

Reload works on every Automatic platform (a platform where the app reads the old account through the platform's API): today YouTube, GitHub, and Bluesky. Guided platforms (spec 005), where the list comes from the user's own export or a paste, do not show Reload; they load a new list by importing again.

## How Reload works, from tap to result

```mermaid
flowchart TD
    Tap["User taps Reload on Pick"] --> Busy{"Move running,<br/>or a read or sign-in<br/>already running?"}
    Busy -->|yes| Blocked["Nothing happens.<br/>Button is disabled."]
    Busy -->|no| Access{"Can the app read<br/>the old account now?"}
    Access -->|yes| Read["Read the old account's list<br/>(button shows Reloading…)"]
    Access -->|no| SignIn["Sign in to the old account<br/>(read access only)"]
    SignIn -->|cancelled or failed| Unchanged["List stays as it was.<br/>Message says why."]
    SignIn -->|different account| Refuse["Refuse: This is not your old account.<br/>List stays as it was."]
    SignIn -->|same old account| Read
    Read -->|no internet, limit, or error| Unchanged
    Read -->|some kinds failed| Partial["Merge the kinds that loaded.<br/>Failed kinds keep their saved rows."]
    Read -->|all kinds loaded| Merge["Merge into the progress<br/>(rules in Merge rules)"]
    Partial --> Check
    Merge --> Check{"Can the app read<br/>the new account now?"}
    Check -->|yes| Mark["Mark new items the new account<br/>already has as Already there"]
    Check -->|no| Later["Already there is checked<br/>at the next new-account sign-in"]
    Mark --> Done["Save. Show result line,<br/>for example: 5 new, 2 gone."]
    Later --> Done
```

## Merge rules

The merge compares each item in the saved progress with the fresh list from the old account. An item is the same item when the platform gives it the same ID (for example the same channel, repository, person, or playlist), even if its name or picture changed.

**Half done** means moving has started for the item but has not finished: the app has already made part of it on the new account (for example a playlist copy that has some of its videos). An item whose move has not started yet is Waiting or Tomorrow with nothing made on the new account.

| Item in fresh list? | Status in saved progress | Result |
| --- | --- | --- |
| Yes | Any | Keep the row, its pick, and its status. Update its name and picture. Update other shown details (for example a playlist's video count) only when they do not come from saved contents that Reload must keep (see the contents table below). |
| Yes (new item) | Not in progress | Add the row as Waiting. Pick it or not by the kind's default for a first load (for example channels picked, playlists unpicked). |
| No (gone item) | Waiting, picked or not | Remove the row from the list and from the saved progress. |
| No (gone item) | Tomorrow (not started) | Remove the row from the list and from the saved progress. |
| No (gone item) | Couldn't move | Remove the row from the list and from the saved progress. Anything the failed move already made on the new account (for example a partial playlist copy) stays there, unchanged. |
| No (gone item) | Moved | Keep the row as Moved. The item is already on the new account. |
| No (gone item) | Already there | Keep the row as Already there. |
| No (gone item) | Half done (part of the item was moved, for example a half-copied playlist), picked or not | Remove the row from the list and drop its saved progress. The part already made on the new account (for example the half copy) stays there, unchanged. Same as spec 019. |
| No (gone item) | Moving (left by an app crash during a move; no move runs during a reload) | Keep the row as it is. The next new-account sign-in settles it as Moved or Waiting, as today (spec 001). |

Extra rules for items that carry their own saved contents: a YouTube playlist (its videos), a GitHub list (its repositories), and a Bluesky list (its members):

| Moving started for this item? | What Reload does to its saved contents |
| --- | --- |
| No (Waiting or Tomorrow, nothing added yet) | Replace the saved contents with the fresh read. |
| Yes (half done, picked or not, or Moved) | Do not change the saved contents, the count of parts already added, or the copy it made on the new account. Update only the shown name and picture of the old item. |

## States of the Reload button

```mermaid
stateDiagram-v2
    [*] --> Ready
    Ready --> SigningIn: tap, no read access
    Ready --> Reloading: tap, read access
    SigningIn --> Reloading: same old account
    SigningIn --> Ready: cancelled, failed, or other account
    Reloading --> Ready: done, failed, or partly done
    Ready --> Disabled: move starts, or other sign-in starts
    Disabled --> Ready: move ends or pauses, sign-in ends
```

## Clarifications

### Session 2026-11-29

- Q: When the read of one kind stops partway (for example page 3 of 10 fails), or one playlist's video list fails to load, what must Reload do with that kind or playlist? → A: Treat the kind as failed: keep all its saved rows unchanged and show "Some items couldn't load. The rest were reloaded." A playlist whose videos fail to load keeps its saved video list; its row details still update.
- Q: Must Reload ask the user before it removes unmoved items that are gone from the old account? → A: No prompt. Remove the rows and show the count in the result line.
- Q: On Bluesky, if mutes and feeds were read before, must each Reload open the "Allow" sign-in again to reload them? → A: No. Reload reads only the public kinds with no sign-in. Mutes and feeds keep their saved rows, and their sections show an "Allow" button that reloads them.
- Q: On YouTube, is it OK that a reload after the new account signs in makes the user sign in to the new account again before the next Move? → A: Yes. Show the warning with Go on and Cancel, then require the new-account sign-in again after the reload (FR-RL-014).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See new and gone items after a change on the old account (Priority: P1)

A user loaded Pick yesterday. Today they followed 3 new channels and unfollowed 1 on the old account. They open the saved progress, tap Reload, and Pick now shows the 3 new channels and no longer shows the unfollowed one. Their other picks did not change.

**Why this priority**: This is the core value. Without it, the user must switch accounts and lose picks to see a change.

**Independent Test**: With a progress that holds 10 items and some unpicked, add 3 items and remove 1 unmoved item on the old account through the platform's own app. Tap Reload. Confirm the list shows 12 items, the 3 new ones follow the kind's default pick, the removed one is gone, and every other pick is unchanged.

**Acceptance Scenarios**:

1. **Given** Pick shows the old account's list, **When** the user taps Reload and the read succeeds, **Then** items added on the old account since the last load appear in the list, in the list's normal order and section.
2. **Given** an item the user had not moved yet is gone from the old account, **When** Reload succeeds, **Then** that row disappears from the list and the counter and Move button count it no more.
3. **Given** the user had unpicked some items, **When** Reload succeeds, **Then** those items stay unpicked and every picked item stays picked.
4. **Given** Reload added and removed items, **When** it ends, **Then** the screen shows a short result line, for example "Reloaded. 3 new, 1 gone.", and screen readers announce it.
5. **Given** the old account has no change, **When** Reload succeeds, **Then** the list is the same and the result line says "Reloaded. Nothing changed."
6. **Given** a new item is already on the new account and the app can read the new account, **When** Reload succeeds, **Then** that row shows "Already there" and cannot be picked.

---

### User Story 2 - Keep saved progress safe (Priority: P1)

A user's move stopped at the daily limit. Some items are Moved, some are Tomorrow, and one playlist is half copied. They tap Reload. Moved items stay Moved, Tomorrow items stay Tomorrow, and the half-copied playlist keeps the video list it saved when copying started. Continue still moves exactly what is left.

**Why this priority**: Losing or repeating moved work breaks the promise of spec 001 (SC-004: no item is moved twice). It is as important as the reload itself.

**Independent Test**: Simulate a move that stops at the limit with 4 Moved, 6 Tomorrow, and 1 half-copied playlist (10 of 30 videos added). Change the old playlist (add and remove videos) and unfollow 1 Moved channel on the old account. Tap Reload. Confirm statuses are unchanged, the Moved channel row stays, and Continue adds videos 11 to 30 of the saved list to the same copy.

**Acceptance Scenarios**:

1. **Given** some rows are Moved, **When** Reload succeeds, **Then** those rows stay Moved, even if the item is gone from the old account.
2. **Given** some rows are Tomorrow and still on the old account, **When** Reload succeeds, **Then** they stay Tomorrow and picked, and Continue moves them.
3. **Given** a row is half done, **When** Reload succeeds and the old item changed, **Then** the saved contents and the count already added do not change, and Continue finishes the item from its saved contents.
4. **Given** a row is half done and the old item is gone, **When** Reload succeeds, **Then** the row leaves the list, its saved progress is dropped, the part already made on the new account stays unchanged, and the result line counts it as gone.
5. **Given** an item has its own contents and moving has not started for it, **When** Reload succeeds, **Then** its saved contents are replaced with the fresh read, and the shown details (for example "24 videos") update.
6. **Given** Reload succeeded, **When** the user closes and reopens the app, **Then** the reloaded list, picks, and statuses are shown.

---

### User Story 3 - Clear loading, error, and empty states (Priority: P2)

The user always knows what Reload is doing. While it reads, the button shows it is busy. If the read fails, the list stays as it was and a plain message says why. If the old account now has nothing, Pick says so but keeps rows that hold moved work.

**Why this priority**: Without clear states, users tap again, think the list is lost, or think the app is broken.

**Independent Test**: Simulate a slow read, no internet, a platform limit, and an empty old account. Confirm the busy state, each message, that the list does not change on failure, and the empty message with Moved rows kept.

**Acceptance Scenarios**:

1. **Given** the user taps Reload, **When** the read is running, **Then** the button shows a spinner and the label "Reloading…", the list stays visible, and picks, Move, and Reload are locked until the read ends.
2. **Given** the read fails because there is no internet, **When** it ends, **Then** the list is exactly as before and the screen says "No internet. Try again when you're online."
3. **Given** the read stops at a platform limit, **When** it ends, **Then** the list is exactly as before and the screen shows the platform's limit message (spec 009).
4. **Given** one kind fails to read and the others succeed, **When** Reload ends, **Then** the kinds that loaded are merged, the failed kind keeps its saved rows, and the screen says "Some items couldn't load. The rest were reloaded." in place of the counts line.
5. **Given** the old account now has no items and no row holds moved work, **When** Reload succeeds, **Then** Pick shows the platform's empty message (for example "This account doesn't follow any channels yet") and Move is not offered.
6. **Given** the old account now has no items but some rows are Moved or Already there, **When** Reload succeeds, **Then** those rows stay, and every other row is removed.

---

### User Story 4 - Sign in to the old account only when needed (Priority: P2)

Some platforms let the app keep reading the old account. Others drop the old account's access right after the first read, or hold only one signed-in account at a time. Reload signs in to the old account again only when the app cannot read it now, and only accepts that same old account.

**Why this priority**: Security rules (Principle III) and platform rules decide when the app holds access. Reload must work within them, not widen them.

**Independent Test**: On a platform that drops the old token after reading, tap Reload, confirm the old-account sign-in opens with read access only, sign in with a different account and confirm the refusal, then sign in with the old account and confirm the list reloads and the old token is dropped again.

**Acceptance Scenarios**:

1. **Given** the app can read the old account now, **When** the user taps Reload, **Then** the read starts with no sign-in.
2. **Given** the app cannot read the old account now, **When** the user taps Reload, **Then** the platform's sign-in for the old account opens, asking only for read access.
3. **Given** the old-account sign-in is open, **When** the user signs in to a different account, **Then** the app refuses it with "This is not your old account. Sign in to it to reload.", signs that account out, and the list does not change.
4. **Given** the old-account sign-in is open, **When** the user cancels it, **Then** the list does not change and no message blames the user.
5. **Given** the platform keeps no old-account access after a read, **When** Reload ends, **Then** the app drops the old account's access again, as after the first read.
6. **Given** the platform holds one signed-in account at a time and the new account is signed in, **When** the user taps Reload, **Then** before the sign-in the app says "You'll need to sign in to your new account again after this." and the user can go on or cancel. After the reload, the To step shows the new account as signed out and the saved progress stays tied to that new account.

---

### User Story 5 - No Reload during a move (Priority: P2)

Reload cannot run while a move is running, so the list cannot change under the move.

**Why this priority**: A list that changes during a move could move a removed item or skip a new one.

**Independent Test**: Start a move, try to tap Reload, and confirm nothing happens and screen readers read the button as disabled. Let the move stop at the limit and confirm Reload is enabled again.

**Acceptance Scenarios**:

1. **Given** a move is running, **When** the user looks at Reload, **Then** it is shown disabled, and screen readers read it as disabled with the hint "Wait until the move ends."
2. **Given** a move has ended, paused at a limit, or stopped for no internet, **When** the user looks at Reload, **Then** it is enabled.
3. **Given** a reload is running, **When** the user taps Move, **Then** the move does not start until the reload ends; the Move button is disabled during the reload.

---

### Edge Cases

- The user taps Reload twice fast: only one reload runs. The second tap does nothing because the button is disabled.
- The app is closed or killed during a reload: the saved progress stays as it was before the reload. On return, Pick shows the old list and Reload can run again.
- The window changes size, folds, or rotates during a reload: the reload goes on and is not started again (Principle VI).
- The user leaves Pick (goes to From, To, or Home) during a reload: the read goes on; Pick shows the result when the user comes back. Tapping a different platform's card follows FR-GH-022 (save prompt); Save keeps the progress as it was before an unfinished reload.
- The user's search box has text: the search text stays, and the result is filtered by it. Collapsed sections stay collapsed. Scroll position is kept where practical.
- A new item belongs to a kind that had no rows before: its section appears (spec 008, FR-GH-003). A kind that has no rows left after the merge loses its section; with one kind left, Pick shows a plain list.
- A new item belongs to a kind the new account has no access for (spec 008, FR-GH-020): it joins the greyed section and is not picked.
- An item's name or picture changed on the old account: the row shows the new name and picture. Pick and status stay.
- An item was moved, then removed and added again on the old account: it has the same platform ID, so it stays Moved.
- The user taps another platform's card during a reload and picks "Don't save": the progress is deleted and the reload, when its read ends, writes nothing and shows nothing (FR-RL-023).
- A new playlist's videos fail to read: the playlist is not added this time, the message says some items couldn't load, and the next reload adds it (FR-RL-024).
- The old account was deleted or can no longer sign in: the sign-in fails, the list stays as it was, and the saved progress can still be continued or deleted (spec 001).
- The old-account sign-in has run out (for example a short-lived token): Reload treats it as "cannot read now" and opens the sign-in.
- The fresh list is very long (thousands of items): the read shows "Reloading…" for as long as it takes, the list stays usable for reading, and the merge does not freeze the screen.
- Reload while the move is paused at the daily limit: allowed. Tomorrow rows that are still on the old account stay Tomorrow. New items are Waiting and are moved by Continue if picked.
- The read of one kind stops partway (for example page 3 of 10 fails): that whole kind counts as failed and keeps its saved rows (FR-RL-024). No row is removed because of pages that did not load.
- One playlist's video list fails to load while its kind loads: the playlist keeps its saved video list, its name and picture update, and the screen says "Some items couldn't load. The rest were reloaded."
- A Couldn't move row is still on the old account: it keeps its status and pick; Reload does not retry it.

## Requirements *(mandatory)*

### Functional Requirements

**Button and placement**

- **FR-RL-001**: Pick MUST show one Reload button on every Automatic platform (a platform whose old-account list is read through the platform's API). Guided platforms (spec 005) MUST NOT show it.
- **FR-RL-002**: Reload MUST sit in the Pick header row, next to the search box and the counter, above the list. It MUST show a reload icon and the text label "Reload" (Principle I). It MUST NOT be inside the list, so it stays reachable without scrolling to the top of a long list.
- **FR-RL-003**: Reload MUST have the accessibility label "Reload" and the hint "Reads the list from your old account again." Screen readers MUST read it as a button and MUST read its disabled state when disabled.
- **FR-RL-004**: Reload MUST be one tap target of at least 48 x 48 points on Android and 44 x 44 points on iOS.
- **FR-RL-005**: Reload MUST be the only way to reload the list on Pick. The app MUST NOT reload the list on its own (for example on app start, on return to Pick, or on a timer), and MUST NOT add a pull-down gesture for it.

**When Reload is allowed**

- **FR-RL-006**: Reload MUST be disabled while a move is running, while a reload is running, and while any sign-in on From, To, or Pick is waiting for the user. While a move is running, its hint MUST be "Wait until the move ends."
- **FR-RL-007**: Reload MUST be enabled when Pick shows a list and no move, reload, or sign-in is running, including after a move ends, pauses at a limit, or stops for no internet.
- **FR-RL-008**: While a reload runs, the Move button, row checkboxes, the All checkboxes, and the "Allow" buttons MUST be disabled. Search and section collapse MUST still work.

**Reading and sign-in**

- **FR-RL-009**: When the app can read the old account now, Reload MUST read the list without a sign-in.
- **FR-RL-010**: When the app cannot read the old account now, Reload MUST open the platform's sign-in for the old account, asking only for the read access that platform's spec lists for the old account (Principle III, rule 1). It MUST NOT ask for write access.
- **FR-RL-011**: The app MUST refuse any account other than the progress's old account, sign that account out, show "This is not your old account. Sign in to it to reload.", and leave the list unchanged.
- **FR-RL-012**: A cancelled or failed sign-in MUST leave the list and saved progress unchanged. A cancel MUST NOT show an error.
- **FR-RL-013**: After the read, the app MUST hold the old account's access exactly as that platform's spec allows after the first read (for example, drop it at once where the spec says so).
- **FR-RL-014**: On a platform that holds one signed-in account at a time, if the new account is signed in, the app MUST say "You'll need to sign in to your new account again after this." before the old-account sign-in and offer Go on and Cancel. Cancel MUST change nothing. After the reload, To MUST show the new account signed out and ask for that exact new account again (spec 001, FR-033).
- **FR-RL-015**: Reload MUST read every kind the progress holds that the app can read with the old-account access Reload itself gets. A kind that needs an extra opt-in old-account sign-in (for example Bluesky mutes and feeds, FR-BS-020) MUST NOT be read by Reload and MUST NOT make Reload open that sign-in; it MUST keep its saved rows. Its section MUST keep its own "Allow" button, which opens that sign-in, reads only that kind again, and merges the result with the same rules (FR-RL-016 to FR-RL-024) and the same result line (FR-RL-027).

**Merge**

- **FR-RL-016**: The app MUST match items by the platform's item ID, not by name.
- **FR-RL-017**: For an item in both the saved progress and the fresh list, the app MUST keep its pick and status and MUST update its name, picture, and shown details.
- **FR-RL-018**: An item in the fresh list but not in the saved progress MUST be added as Waiting and picked by the kind's default when it first appears in a progress (spec 001, FR-017; spec 019, FR-PL-005). An item of a kind the new account has no access for MUST be added unpicked (spec 008, FR-GH-020). It MUST appear in the list's normal order and section.
- **FR-RL-019**: An item in the saved progress but not in the fresh list MUST be removed from the list and the saved progress when its status is Waiting, Tomorrow, Couldn't move, or half done. The app MUST NOT ask for a confirmation before this removal; the result line gives the count (FR-RL-027). For a half-done item, the part already made on the new account MUST stay there unchanged (spec 019).
- **FR-RL-020**: An item gone from the fresh list MUST be kept, with its status, when it is Moved or Already there.
- **FR-RL-021**: For an item that carries its own saved contents (a YouTube playlist's videos, a GitHub list's repositories, a Bluesky list's members), Reload MUST replace those contents only if moving has not started for that item. Once moving has started (half done, picked or not, or Moved), Reload MUST NOT change the saved contents, the count of parts already added, or the copy made on the new account (spec 019, FR-PL-017). An unpicked half-done item MUST stay unpicked (spec 019, FR-PL-027).
- **FR-RL-022**: When the app can read the new account now, Reload MUST check the added items against it and mark the ones it already has "Already there". When it cannot, the check MUST run at the next new-account sign-in, as today.
- **FR-RL-023**: The merge (every add, remove, and update of rows) MUST be saved as one change. If the app is closed, the read fails, or the merge fails, the saved progress MUST stay exactly as it was before the reload. The Already there check (FR-RL-022) and unpicking kinds without access run after the merge as separate steps; each is safe to run again, and the next new-account sign-in runs them again if they did not finish. If the progress was deleted while the reload ran (for example "Don't save", FR-GH-022), the merge MUST write nothing.
- **FR-RL-024**: When one kind fails to read and others succeed, the app MUST merge only the kinds that loaded, keep the saved rows of the failed kinds unchanged, and show "Some items couldn't load. The rest were reloaded." A kind counts as failed when any page of its read fails; the app MUST NOT remove or add rows from a partial read of a kind. For an item that carries its own contents, if reading its contents fails, the app MUST keep its saved contents unchanged, still update its name and picture from the item list, and show the same message; a platform MAY instead count the whole kind as failed. A new item whose contents fail to read MUST NOT be added (it has no saved contents to fall back on); a later reload adds it. A kind that Reload does not read (FR-RL-015) counts neither as loaded nor as failed: its rows stay and it does not cause the message.
- **FR-RL-025**: Reload MUST NOT change the progress's old or new account, and MUST NOT make a new progress.

**States and messages**

- **FR-RL-026**: While reading, Reload MUST show a spinner and the label "Reloading…" in place of the icon and "Reload", and the list MUST stay visible.
- **FR-RL-027**: When a reload ends, the screen MUST show one result line: "Reloaded. N new, M gone." (leaving out a zero part, for example "Reloaded. 3 new.") or "Reloaded. Nothing changed." N counts every added item, including ones then marked Already there; M counts every removed row. When some items couldn't load (FR-RL-024), that message MUST be shown instead of the counts line. The line MUST be announced by screen readers and MUST go away at the next action on Pick.
- **FR-RL-028**: On failure, the list MUST stay unchanged and the screen MUST show the matching existing message: no internet ("No internet. Try again when you're online."), the platform's limit message (spec 009), or the general sign-in or read failure message.
- **FR-RL-029**: When the merged list has no rows, Pick MUST show the platform's existing empty message and MUST NOT offer Move. When only Moved or Already there rows are left, Pick MUST show them with the summary, and Move or Continue follows the existing rules.
- **FR-RL-030**: All new text MUST use simple words, live with the other app text, and use each platform's item words (for example "channels" on YouTube, "items" on GitHub) where a count names the items.

**Layout and devices**

- **FR-RL-031**: Reload MUST follow spec 010. In Compact windows it MUST stay in the header row with its icon and label; when the label cannot fit (for example at the largest font size or a 320-point window), the header MUST wrap to a second line before the label is cut, and the button MUST stay visible. In Medium and Expanded windows, the header row sits in the centered column; with two panes, Reload sits in the Pick pane. Portrait and landscape behave the same.
- **FR-RL-032**: A window change (fold, rotation, split-screen resize) during a reload MUST NOT stop, restart, or repeat it.
- **FR-RL-033**: Behavior MUST be the same on Android and iOS, except where the "Android and iOS" section says otherwise.

### Key Entities

- **Progress**: The saved record for one old and new account pair (spec 001). Reload updates its items; it never changes its accounts.
- **Item**: One thing on the old account that can be moved (a channel, playlist, repository, person, list, and so on), with a kind, a platform item ID, a name, a picture, a pick, and a status.
- **Item contents**: For items that carry their own list (a YouTube playlist's videos, a GitHub list's repositories, a Bluesky list's members), the saved copy of that list and the count of parts already added.
- **Reload result**: The counts of new and gone items from one reload, shown once and not saved.

```mermaid
erDiagram
    PROGRESS ||--|{ ITEM : holds
    ITEM ||--o| ITEM_CONTENTS : "may carry"
    PROGRESS ||--o{ RELOAD_RESULT : "produces, shown once"
```

## Android and iOS *(platform-specific)*

| Topic | Android | iOS |
| --- | --- | --- |
| Button size | At least 48 x 48 dp. | At least 44 x 44 pt. |
| Screen reader | TalkBack reads "Reload, button" and the hint; disabled state is read. The result line is announced as a polite live region. | VoiceOver reads "Reload, button" and the hint; disabled state reads "dimmed". The result line is posted as an announcement. |
| Back during sign-in | The system Back button or gesture during the old-account sign-in cancels it (FR-RL-012). | Closing the sign-in sheet cancels it. |
| Back during read | Back leaves Pick as usual; the read goes on (Edge Cases). | Same with the back swipe. |
| Pull-down gesture | Not added (FR-RL-005). | Not added. |

## YouTube *(platform-specific)*

| Topic | Rule |
| --- | --- |
| Old-account access | The native Google sign-in holds one account at a time. If the new account is signed in, Reload needs the old account again, so FR-RL-014 applies (accepted in Clarifications; Reload is not hidden and no second sign-in method is added): the user signs in to the old account (read-only scope `https://www.googleapis.com/auth/youtube.readonly`), then must sign in to the new account again before the next Move. |
| Read cost | Reading costs 1 unit per page of up to 50 items (subscriptions, playlists, and each playlist's videos). A reload of 500 channels and 10 playlists of 100 videos costs about 10 + 1 + 20 = 31 units, far less than one write (50 units). It still counts against the shared 10,000-unit daily quota. |
| Limit during read | If the read hits `quotaExceeded`, the list stays unchanged and the daily limit message shows (FR-RL-028). |
| Playlists | Rules of spec 019 apply: a half-copied playlist keeps the video list saved when copying started (FR-PL-017, FR-RL-021). A playlist that has not started gets the fresh video list. A half-copied playlist deleted on the old account leaves the list and its half copy stays on the new account (019 Edge Cases). |
| Already there | The new account is signed out after the reload, so new channels are checked at the next new-account sign-in (FR-RL-022). |

## GitHub *(platform-specific)*

| Topic | Rule |
| --- | --- |
| Old-account access | The app drops the old account's token right after the first read (spec 008). Reload always opens the sign-in with a code for the old account, asking only for the read scopes of spec 008, and drops the token again after the read. |
| Read cost | About 1 request per 100 items per kind, within GitHub's limit of about 5,000 requests per hour per user. |
| Already there | The new account's token is kept for the move, so added items are checked at once (FR-RL-022). Kinds without access stay greyed (FR-GH-020). |

## Bluesky *(platform-specific)*

| Topic | Rule |
| --- | --- |
| Old-account access | Follows, blocks, and lists are public reads with no sign-in, so Reload reads them at once and never opens a sign-in. Mutes and feeds need the "Allow" sign-in (FR-BS-020), so Reload does not read them; they keep their saved rows. To reload them, the user taps "Allow" in the Mutes or Feeds section, which signs in, reads that kind, merges it with the Reload rules, and deletes the old token at once (FR-RL-015). |
| Read cost | Public reads, no daily quota. Each request uses the 20-second no-answer rule of spec 013. |
| Known limits | Reload finds the old account by its saved handle. If the old account changed its handle, Reload refuses it (FR-RL-011); the user can still continue or delete the progress. Each list is read up to 50,000 items; on a larger account, unmoved rows past that are counted as gone. Both are accepted for now and can be fixed if users report them. |
| Already there | The new account stays signed in, so added items are checked at once (FR-RL-022). |

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After a reload where every read kind loaded, 100% of items of those kinds on the old account are shown on Pick, and 0 rows remain for unmoved items of those kinds that are gone from the old account. Not counted: kinds Reload does not read (FR-RL-015), new items whose contents failed (FR-RL-024), and the Bluesky read cap (see Bluesky).
- **SC-002**: After a reload, 100% of picks of items still on the old account are unchanged.
- **SC-003**: No item is ever moved twice and no Moved or Already there row is lost because of a reload (keeps spec 001, SC-004).
- **SC-004**: A half-copied item that is still on the old account finishes with exactly the contents saved when moving started, whatever changed in it on the old account.
- **SC-005**: A failed or cancelled reload leaves the saved progress (every row's pick, status, name, picture, contents, and moving progress) exactly as it was, and Pick shows the same list, in 100% of test cases.
- **SC-006**: A user can reload a list of 500 items in under 10 seconds on a normal connection when no sign-in is needed.
- **SC-007**: In usability tests, 9 of 10 users find Reload and say correctly what it did from the result line, without help.

## Assumptions

- Reload is for Automatic platforms only. Guided platforms have their own import step and are out of scope.
- New items follow the kind's default pick for a first load, because the user has not seen them yet and the defaults were chosen per kind for cost (for example playlists unpicked on YouTube).
- Unmoved items that are gone from the old account are removed without asking (confirmed in Clarifications). The result line tells the user how many. A confirmation is not needed, because nothing on either account changes and a second reload brings back items that still exist (Principle IV).
- Couldn't move rows keep their status after a reload. Retrying them stays the job of the existing move flow.
- New items are not marked with a badge. The result line gives the count, and search finds them. A badge can be added later if users ask.
- Reload does not need a new screen. It works in place on Pick.
- The two Bluesky limits in the Bluesky section (look-up by saved handle, 50,000 items per list) are accepted for this release.
- No new hosts, scopes, or device permissions are needed. Reload uses the read access each platform's spec already lists.
