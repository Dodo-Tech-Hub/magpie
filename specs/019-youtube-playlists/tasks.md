---

description: "Task list for YouTube playlists"
---

# Tasks: YouTube Playlists

**Input**: Design documents from `specs/019-youtube-playlists/` (plan.md, spec.md, research.md R1 to R13, data-model.md, contracts/youtube-playlists-api.md, contracts/platform-driver-changes.md, quickstart.md)

**Prerequisites**: The owner approved the picture hosts `yt3.ggpht.com` and `i.ytimg.com` on 2026-11-29 (plan, "Picture hosts"). No new client ID, scope, or `.env` value. The review checklist in `checklists/review.md` is reviewer-owned and does not block tasks.

**Tests**: Required by the constitution (Principle II). Test tasks come before the code they check and must fail first. Each test checks what the user sees or a business rule. `fetch` and Google sign-in are mocked at the boundary. No test calls YouTube. A test asserts a mocked call only where the call is the behavior (for example, no update or delete request goes out, FR-PL-013).

**Organization**: Phase 2 adds the generic pieces in shared code (store, driver contract, mover, words, row note) with no YouTube behavior change, so GitHub, Bluesky, and channel-only YouTube keep passing. It ships as its own commit. Phases 3 to 7 follow the spec's stories. US2, US3, and US5 build on US1's copy function. US4 needs only US1's kinds.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 to US5. Setup, Foundational, and Polish tasks have no label
- Paths are from the repository root

## Phase 1: Setup

**Purpose**: Status and a known-good start

- [X] T001 Set the `**Status**:` line in `specs/019-youtube-playlists/spec.md` to `In progress` (AGENTS.md: implementation has started).
- [X] T002 Run `npm test`, `npm run typecheck`, and `npm run lint` before any code change. All pass. Write the test count in the commit message of the Phase 2 commit.

---

## Phase 2: Foundational (shared code, no behavior change)

**Purpose**: The generic additions every story needs (research R4, R10, R11, R12; contracts/platform-driver-changes.md)

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

### Tests for Phase 2

- [X] T003 [P] Extend `tests/unit/migrate.test.ts`: a version 3 database with progress items reaches version 4, every row is kept, and `progress_item.work` exists and is `NULL`. A version 0, 1, and 2 database each reaches version 4 in one run. A new install has `work`.
- [X] T004 [P] Extend `tests/unit/progressStore.test.ts`: `getItems` returns `work` (`null` by default). `setWork(progressId, itemId, json)` saves it and a second `getItems` reads it back. `saveItems` with `picked: false` on a new item saves it unpicked; without `picked` it saves picked (today's behavior); an existing row keeps its pick, `data`, and `work` when saved again. Delete all removes `work` with the row.
- [X] T005 [P] Extend `tests/unit/mover.test.ts`: `runMove` passes a fourth argument `save` to `add`. Calling `save('x')` writes `work = 'x'` for that item (read back with `getItems`), sets `item.work` on the list the driver sees, and calls `onUpdate`. After an `add` that called `save` and then returned `later`, `retry`, or `auth`, the saved `work` is still there and the status is `later` or `waiting` as today.
- [X] T006 [P] Create `tests/unit/wordsFor.test.ts`: with no `withKind`, `wordsFor` returns `driver.words` unchanged. With `withKind.playlist`, the playlist texts replace the defaults only when `items` has at least one item of kind `playlist`, picked or not (FR-PL-004, FR-PL-007, FR-PL-021). Fields not in `withKind` stay.
- [X] T007 [P] Create `tests/components/itemRowNote.test.tsx` (a `.tsx` file, because it renders JSX; `tests/unit/itemRow.test.ts` keeps the `rowHeight` tests): with a `note` prop, the second line shows the note instead of `item.reason`, and the row's accessibility label is `${title}, ${note}` (FR-PL-024). Without `note`, it shows `reason` as today.

### Implementation for Phase 2

- [X] T008 Add schema version 4 in `src/store/migrate.ts`: add `work TEXT` to `progress_item` in `SCHEMA`, add `const V3_TO_V4 = 'ALTER TABLE progress_item ADD COLUMN work TEXT;\nPRAGMA user_version = 4;'`, end every older path with it inside the same transaction, make a new install write `PRAGMA user_version = 4`, and change the early return to `if (v >= 4) return;`. Update the header comment ("Version 4 adds work: progress inside one item, specs/019-youtube-playlists/data-model.md").
- [X] T009 Update `src/store/progressStore.ts`: add `work: string | null` to `StoredItem` and read `work` in `getItems`; add `export async function setWork(progressId: string, itemId: string, work: string)` that updates `work` and `updated_at`; let `saveItems` take `(NewItem & { picked?: boolean })[]` and insert `picked ?? true` (the `INSERT OR IGNORE` stays, so existing rows keep `data`, `work`, and pick, research R2).
- [X] T010 Update `src/platforms/driver.ts` per contracts/platform-driver-changes.md: `Kind.startUnpicked?: boolean`; `Words.moveButton: (n: number, byKind: Record<string, number>) => string`; `Words.withKind?: Record<string, Partial<Omit<Words, 'withKind'>>>`; `add(item, items, pacer?, save?: (work: string) => Promise<void>)`; `rowNote?(item: StoredItem): string | null`. Comment each new member in one line.
- [X] T011 Update `src/move/mover.ts`: `MoveOptions.add` takes the fourth argument; for each item build `save = async (w) => { await setWork(progressId, item.itemId, w); item.work = w; notify(); }` and pass it to every `opts.add(...)` call. No other change.
- [X] T012 [P] Create `src/platforms/wordsFor.ts` with `export function wordsFor(driver: Driver, items: StoredItem[]): Words`: start from `driver.words`, then for each kind in `driver.kinds` order that has at least one item in `items`, spread `driver.words.withKind?.[kind.id]`.
- [X] T013 Update `src/state/flows.ts`: pass `save` through in `startMove` (`add: (item, all, pacer, save) => driver.add(item, all, pacer, save)`); use `wordsFor(driver, state.items)` (or the progress items read at that point) for `limitReached` in `noticeFor` and `askOnce`, `reminderBody` in `scheduleReminder`, and `needPick`; in `signInOld` and `allowOld`, save items of a `startUnpicked` kind with `picked: false` (one small helper in this file, used by both, research R11).
- [X] T014 Update `src/ui/ItemRow.tsx`: optional `note?: string | null` prop; the second line shows `note ?? item.reason`; the accessibility label adds `, ${note}` when a note is shown.
- [X] T015 Update `src/ui/PickStep.tsx` and `src/ui/LimitNote.tsx`: read words through `wordsFor(driver, items)`; build `byKind` (count of movable items per kind) and call `words.moveButton(movable, byKind)`; pass `note={driver.rowNote?.(r.item) ?? null}` to `ItemRow`.
- [X] T016 Update the `moveButton` signatures in `src/strings.ts` (`youtubeWords`, `githubWords`, `blueskyWords`) to `(n, _byKind)` with no text change. Update `src/api/youtube.ts` to export `isRecord` and `errorReason` for reuse (no copy, plan "Source Code").
- [X] T017 Run `npm test`, `npm run typecheck`, and `npm run lint`. All pass, including every existing GitHub, Bluesky, and YouTube test with no expected text changed. Commit as `refactor(move): add item work, row note, and kind words for multi-step items`.

**Checkpoint**: Shared code ready. The app behaves exactly as before.

---

## Phase 3: User Story 1 - Copy my playlists to the new account (Priority: P1) 🎯 MVP

**Goal**: Pick shows a Playlists section (unpicked by default), and Move copies each picked playlist with the same name, description, privacy, and video order.

**Independent Test**: Old account with 2 playlists of 5 videos each, new account with no playlists. Pick both, tap Move. The new account has 2 playlists with the same names, privacy, and videos in order (spec, User Story 1).

### Tests for User Story 1

- [X] T018 [P] [US1] Create `tests/unit/youtubePlaylistsApi.test.ts` for `src/api/youtubePlaylists.ts` with a mocked `fetch`: `listMyPlaylists` pages with `nextPageToken`, calls `playlists?part=snippet,status,contentDetails&mine=true&maxResults=50`, keeps items with a string `id` and `title`, and skips others; `listPlaylistVideos` pages, keeps old order and duplicates, and returns entries with `privacyStatus` `private` or `privacyStatusUnspecified` or no string `videoId` as dead; `makePlaylist` posts `{"snippet":{"title","description"},"status":{"privacyStatus"}}` and returns the new `id`; `addVideo` posts `{"snippet":{"playlistId","resourceId":{"kind":"youtube#video","videoId"}}}` with no `position`. Each maps errors per the contract table: 403 `quotaExceeded` and `dailyLimitExceeded`, 401, 429, 5xx, network error, 404 `playlistNotFound`, 403 `playlistContainsMaximumNumberOfVideos`, other 4xx.
- [X] T019 [P] [US1] Create `tests/unit/youtubePlaylist.test.ts` for the copy function with mocked API functions: a playlist of 5 videos is made once with the snapshot's description and privacy, then 5 adds go out in old order; a video listed twice is added twice; `save` is called with `{ name }` before `makePlaylist`, with `copyId` right after, and with `done` after each video; the result is `{ kind: 'moved' }`; an empty playlist (`videoIds: []`) is made and moved with no add; no update or delete request is ever sent (FR-PL-013).
- [X] T020 [P] [US1] Extend `tests/unit/youtubeDriver.test.ts`: `kinds` is `channel` then `playlist` with `startUnpicked: true`; `listOld` returns channels and playlists, playlist `itemId` is `playlist:` + ID, `data` is the snapshot JSON (`description`, `privacy`, `videoIds`, `dead`); a privacy value other than `public`, `unlisted`, `private` becomes `private`; if one playlist's videos fail to read, that playlist is left out and `missing` is `['playlist']` while channels are returned; `checkNew` never returns a playlist ID; `granted()` is `['channel', 'playlist']`; `rowNote` gives `24 videos` for a waiting playlist with no `work` and `1 video` for one video, and `null` for a channel.
- [X] T021 [P] [US1] Create `tests/components/youtubePlaylists.test.tsx` (helpers from `tests/components/helpers.tsx`, mocked Google sign-in and `fetch`): after the old sign-in, Pick shows "Channels" and "Playlists" headings with counts; playlist rows show "24 videos"; all channels are picked and no playlist is picked; with only playlists, a plain list with no heading; picking 3 playlists with 12 channels makes the button read "Move 12 channels and 3 playlists", and only playlists reads "Move 3 playlists"; with nothing picked, Move shows "Pick at least 1 channel or playlist"; the search box reads "Search channels and playlists"; during a move a playlist row shows the "Moving…" tag and "8 of 24 videos"; channels move before playlists. Run at one Compact and one Medium width (Principle VI).

### Implementation for User Story 1

- [X] T022 [P] [US1] Create `src/api/youtubePlaylists.ts` per contracts/youtube-playlists-api.md: `listMyPlaylists(token)`, `listPlaylistVideos(token, playlistId)` (returns `{ videoIds: string[]; dead: number }`), `makePlaylist(token, { title, description, privacy })`, `addVideo(token, playlistId, videoId)`. Reuse `isRecord`, `errorReason`, and `BASE` from `src/api/youtube.ts`. Results use a small union (`ok`, `later`, `auth`, `retry`, `not_found`, `full`, `refused`) so the copy function maps them with a lookup, not nested `if`s. Shape-check every answer (Principle III.8). Comment the quota cost of each call.
- [X] T023 [US1] Create `src/platforms/youtubePlaylist.ts` with `copyPlaylist(item, save, deps)`: parse and shape-check `item.data` (snapshot) and `item.work` (an invalid `work` is `null`, with the `// ponytail:` comment from data-model.md); if no `copyId`, save `{ name: item.title, done: 0, skipped: dead }`, call `makePlaylist`, save `copyId`; then add `videoIds[done]` one by one, saving `done + 1` after each; return `{ kind: 'moved' }` at the end. Map `later` to `{ kind: 'later', resumeAt: nextQuotaReset(new Date()).getTime() }`, `retry` to `{ kind: 'retry' }`, a refused make to `{ kind: 'couldnt_move', reason: playlistRefused }`. Get the token from `getAccessToken`; on `auth`, get a fresh token once and try the same request again, a second `auth` returns `{ kind: 'auth' }` (same as `add` in `src/platforms/youtubeDriver.ts`). Names with a number come in US5; until then it uses the old name.
- [X] T024 [US1] Update `src/platforms/youtubeDriver.ts`: `kinds: [{ id: 'channel', heading: 'Channels' }, { id: 'playlist', heading: 'Playlists', startUnpicked: true }]`; `granted` returns both; `listOld` reads channels and playlists with `Promise.allSettled` (one failed playlist read leaves that playlist out and adds `playlist` to `missing`; all failed throws like today), reads each playlist's videos one after the other with the `// ponytail: sequential reads, ...` comment from research R1, and builds `data` as `{ description, privacy, videoIds, dead }` with `privacy` defaulting to `private`; `add` sends `playlist` items to `copyPlaylist(item, save)` and channels to today's code; `rowNote` returns the video count texts from `src/strings.ts` per data-model.md "Row status" (`null` for channels and for done or failed playlists).
- [X] T025 [US1] Update `src/strings.ts`: `youtubeWords.moveButton(n, byKind)` builds "Move 12 channels and 3 playlists", "Move 3 playlists", or "Move 12 channels" with singular forms ("1 channel", "1 playlist"); `youtubeWords.withKind.playlist` with `searchPlaceholder: 'Search channels and playlists'`, `needPick: 'Pick at least 1 channel or playlist'`, `limitReached: "YouTube lets Magpie move only some channels and videos each day. Today's limit is reached."`, `reminderBody: 'You can move the rest of your channels and playlists now.'`; add `videoCount(n)` ("24 videos", "1 video"), `videosDone(done, total)` ("8 of 24 videos", "0 of 1 video"), and `playlistRefused: "YouTube didn't allow this playlist."`. Channel-only texts stay exactly as today (SC-006).
- [X] T026 [US1] Run `npm test`, `npm run typecheck`, `npm run lint`. All pass. Commit as `feat(youtube): copy playlists to the new account`.

**Checkpoint**: Playlists can be picked and copied in one go when no limit or stop happens.

---

## Phase 4: User Story 2 - Finish a big playlist over several days (Priority: P1)

**Goal**: A playlist stopped by the daily limit, no internet, a closed app, or a sign-in that ran out goes on in the same copy from the next video.

**Independent Test**: Limit after 10 videos of a 30-video playlist. The row shows "Tomorrow" with "10 of 30 videos". After the reset, Continue ends with one copy of 30 videos in order (spec, User Story 2).

### Tests for User Story 2

- [X] T027 [P] [US2] Extend `tests/unit/youtubePlaylist.test.ts`: limit after 10 adds returns `later` with `work.done = 10`; a second call with that `work` makes no playlist and adds `videoIds[10]` to `videoIds[29]` only; the same for `retry` and for a second `auth`; with `work = { name }` and no `copyId`, a new account playlist with exactly that name is used and no playlist is made (research R6); with no such playlist, one is made; `addVideo` answering `not_found` (copy deleted) saves a reset `work` (`done: 0`, `skipped: dead`, no `copyId`), makes one new copy, and adds from the first video, and a second `not_found` in the same call returns `{ kind: 'couldnt_move', reason: playlistRefused }` so it cannot loop (FR-PL-019, research R9); a done playlist is not touched.
- [X] T028 [P] [US2] Extend `tests/components/youtubePlaylists.test.tsx`: a mocked 403 `quotaExceeded` on the 11th video add shows the playlist row with the "Tomorrow" tag and "10 of 30 videos", other waiting rows show "Tomorrow", and the limit text names videos; after unmount and a fresh mount (app reopened), the row still shows "10 of 30 videos"; Continue sends adds for the 11th video on, makes no second playlist, and ends "Moved"; a row whose copying stopped for no internet shows "10 of 30 videos" with no tag; unpicking a half-copied playlist and tapping Continue sends no request for it and keeps its count, and picking it again makes Continue go on in the same copy (FR-PL-027).

### Implementation for User Story 2

- [X] T029 [US2] Update `src/platforms/youtubePlaylist.ts`: when `work.name` is set and `copyId` is not, read `listMyPlaylists` on the new account and use the playlist whose title equals `work.name` exactly, saving its `copyId` (research R6); on `not_found` from `addVideo`, reset `work` and start again once per call (research R9); continue from `work.done` with no read of the copy (research R5).
- [X] T030 [US2] Update `rowNote` in `src/platforms/youtubeDriver.ts` per data-model.md: `videosDone(work.done + dead, total)` when `work` exists and the status is `waiting`, `moving`, or `later`; `videoCount(total)` when there is no `work`. `total` is `videoIds.length + dead`.
- [X] T031 [US2] Run `npm test`, `npm run typecheck`, `npm run lint`. All pass. Commit as `feat(youtube): resume a playlist in the same copy`.

**Checkpoint**: Large playlists finish over several days with no duplicate copy.

---

## Phase 5: User Story 3 - Videos that cannot be added (Priority: P2)

**Goal**: Deleted, private, or blocked videos are skipped, the rest are added in order, and the row says how many could not be added.

**Independent Test**: A playlist of 10 videos with 2 deleted. The copy has 8 videos in order and the row says "2 videos couldn't be added" (spec, User Story 3).

### Tests for User Story 3

- [X] T032 [P] [US3] Extend `tests/unit/youtubePlaylist.test.ts`: `dead: 2` starts `skipped` at 2 and sends no add for them; `addVideo` answering `refused` for one video counts it skipped and goes on; `full` counts every remaining video skipped with no more `addVideo` calls (research R8); the outcome is `{ kind: 'moved', reason: '2 videos couldn't be added' }` (singular "1 video couldn't be added"); a refused `makePlaylist` returns `couldnt_move` with `playlistRefused` and the mover goes on with the next item.
- [X] T033 [P] [US3] Extend `tests/components/youtubePlaylists.test.tsx`: a playlist with 2 dead videos ends with the "Moved" tag and "2 videos couldn't be added"; the summary counts it as moved; a playlist whose make is refused shows "Couldn't move" and "YouTube didn't allow this playlist.", and the next playlist still moves.

### Implementation for User Story 3

- [X] T034 [US3] Update `src/platforms/youtubePlaylist.ts`: count `refused` video adds as skipped, skip the rest on `full`, and build the done `reason` with `skippedNote(n)` from `src/strings.ts`.
- [X] T035 [US3] Add `skippedNote(n)` ("2 videos couldn't be added", "1 video couldn't be added") to `src/strings.ts`.
- [X] T036 [US3] Run `npm test`, `npm run typecheck`, `npm run lint`. All pass. Commit as `feat(youtube): skip videos that cannot be added`.

**Checkpoint**: Old playlists with dead videos copy cleanly.

---

## Phase 6: User Story 4 - Pick playlists fast (Priority: P2)

**Goal**: Search, the list's All, each section's All, collapse, and the counter work across channels and playlists.

**Independent Test**: 50 channels and 10 playlists. A search matching one channel and one playlist shows both, each in its section. The Playlists section's All picks only playlists. The counter counts both (spec, User Story 4).

### Tests for User Story 4

- [X] T037 [P] [US4] Extend `tests/components/youtubePlaylists.test.tsx`: a search shows matching channels and playlists each under its heading; the Playlists section's All picks every shown pickable playlist and no channel; the list's All picks both kinds; the counter reads "15 of 60 picked" style text counting both kinds; tapping a heading collapses and opens its section. If all pass with no code change (spec 008 already does this), keep the tests and write "no code change" in the commit message.

### Implementation for User Story 4

- [X] T038 [US4] Fix only what T037 shows failing, in `src/ui/PickStep.tsx`. Run `npm test`, `npm run typecheck`, `npm run lint`. Commit as `test(pick): cover playlists in search, All, and sections`.

**Checkpoint**: Picking works for long lists of both kinds.

---

## Phase 7: User Story 5 - Keep names apart on the new account (Priority: P3)

**Goal**: A copy whose name is taken on the new account gets the lowest free number, and the row says so.

**Independent Test**: New account has "Music" and "Music (2)". The old "Music" is copied as "Music (3)" and the other two are unchanged (spec, User Story 5).

### Tests for User Story 5

- [X] T039 [P] [US5] Create `tests/unit/playlistName.test.ts` for `pickName(name, taken, max = 150)`: a free name stays; taken "Music" gives "Music (2)"; taken "Music" and "Music (2)" give "Music (3)"; a gap ("Music", "Music (3)") gives "Music (2)"; compare is exact (case and spaces matter); a 150-character name that needs " (2)" is cut and ends with "… (2)" with a total length of 150; a 148-character name needing " (10)" is cut so the total is 150.
- [X] T040 [P] [US5] Extend `tests/unit/youtubePlaylist.test.ts`: before `makePlaylist`, the new account's names are read and the copy uses `pickName`; two old playlists named "Music" copied in one move become "Music" and "Music (2)" because the second read sees the first copy; the done reason is `Moved as Music (2)` (`movedAs(name)`), and with skipped videos `Moved as Music (2) · 2 videos couldn't be added`; no request changes the playlist that was already there (FR-PL-013).
- [X] T041 [P] [US5] Extend `tests/components/youtubePlaylists.test.tsx`: with "Music" on the new account, the copy row ends "Moved" with "Moved as Music (2)". The "signs in again, still Moved" check is a store test in `tests/unit/progressStore.test.ts` (a copied playlist keeps its status, pick, and reason when the same list is read again), because a component test cannot sign in to the same pair a second time inside one app session.

### Implementation for User Story 5

- [X] T042 [P] [US5] Create `src/platforms/playlistName.ts` with `export function pickName(name: string, taken: Set<string>, max = 150): string` per research R7. Pure, no imports from the app.
- [X] T043 [US5] Update `src/platforms/youtubePlaylist.ts`: before saving `{ name }` and making the copy, read `listMyPlaylists` on the new account (the same read R6 uses, one read per copy) and set the name with `pickName(item.title, takenTitles)`; build the done `reason` from `movedAs(name)` when `name !== item.title`, joined with `skippedNote` by ` · ` when both apply.
- [X] T044 [US5] Add `movedAs(name)` ("Moved as Music (2)") to `src/strings.ts`.
- [X] T045 [US5] Run `npm test`, `npm run typecheck`, `npm run lint`. All pass. Commit as `feat(youtube): number playlist names that are taken`.

**Checkpoint**: All stories done.

---

## Phase 8: Polish & Cross-Cutting Concerns

- [X] T046 [P] Check `src/api/youtubePlaylists.ts`, `src/platforms/youtubePlaylist.ts`, and `src/platforms/youtubeDriver.ts` log nothing about playlists, videos, `data`, or `work` (Principle III.7, FR-PL-023). Search with `grep -n "console\.\|log(" src/api/youtubePlaylists.ts src/platforms/youtubePlaylist.ts src/platforms/youtubeDriver.ts`.
- [X] T047 [P] Extend `tests/components/largeText.test.tsx` with a playlist row at the largest font scale and a 320-point window: the name ends with an ellipsis, the video count stays visible, and the Move button stays on screen (Principle VI, spec edge case on long names).
- [X] T048 [P] Add a short "Playlists" part to `docs/limits/youtube.md` (the page `youtubeDriver.limitsUrl` opens): each playlist and each video use the daily limit like one channel, and a 100-video playlist uses about half of a day. Simple words, no hard wrap.
- [ ] T049 Run every check in `specs/019-youtube-playlists/quickstart.md` "Automated checks". Then do the device checks 1 to 8 on Android with the owner's test accounts; record the results in the pull request description. Steps that need the owner (test accounts, a device) are listed for the owner, not skipped. Automated checks passed on 2026-11-29 (`npm run typecheck`, `npm run lint`, `npm test`). Device checks run on 2026-11-29 on an Android 13 emulator (Pixel 6) with the owner's test accounts: 1 passed for private playlists (video order, description, and privacy compared through the app's reads of both accounts, not in the YouTube app; public and unlisted not tried), 2, 3, 4, and 5 passed (for 4 and 5 the button read Move, not Continue, after the app restart), 8 passed for rotation (fold and split screen not tried). Checks 6 and 7 were not run on the device, so this task stays open. The checks also found that a new account with no channel failed every playlist; FR-PL-029 fixes it, and the owner confirmed the move works after it.
- [X] T050 Run `npm audit` and confirm no high or critical issue (no dependency was added, so this should be unchanged).

---

## Dependencies & Execution Order

### Phase Dependencies

```mermaid
flowchart LR
    P1["Phase 1 Setup"] --> P2["Phase 2 Shared code"]
    P2 --> US1["Phase 3 US1 Copy (MVP)"]
    US1 --> US2["Phase 4 US2 Resume"]
    US1 --> US3["Phase 5 US3 Skip videos"]
    US1 --> US4["Phase 6 US4 Pick fast"]
    US1 --> US5["Phase 7 US5 Names"]
    US2 --> P8["Phase 8 Polish"]
    US3 --> P8
    US4 --> P8
    US5 --> P8
```

- US2, US3, and US5 all edit `src/platforms/youtubePlaylist.ts`, so do them one after the other (any order). Their test tasks can be written in parallel.
- US4 touches only tests (and `PickStep.tsx` if a test fails), so it can run beside US2, US3, or US5.

### Within Each Story

- Tests first, and they fail before the code.
- API before the copy function, the copy function before the driver, the driver before the UI texts.
- Commit at each story's last task.

### Parallel Opportunities

- Phase 2 tests T003 to T007 in parallel; T012 beside T008 to T011.
- US1 tests T018 to T021 in parallel; T022 beside them once written.
- US5 T039 and T042 (the pure name function) can be done any time after Phase 2.

## Parallel Example: User Story 1

```text
Task: "T018 Create tests/unit/youtubePlaylistsApi.test.ts"
Task: "T019 Create tests/unit/youtubePlaylist.test.ts"
Task: "T020 Extend tests/unit/youtubeDriver.test.ts"
Task: "T021 Create tests/components/youtubePlaylists.test.tsx"
Then: "T022 Create src/api/youtubePlaylists.ts"
```

## Implementation Strategy

### MVP first

1. Phases 1 and 2 (shared code, one commit, no behavior change).
2. Phase 3 (US1). Stop and check on a device with small playlists and no limit.
3. Phase 4 (US2) right after: US1 alone is not safe to release, because a limit or a stop in the middle of a playlist needs US2 to avoid a half copy that never finishes.

### Release order

US1 and US2 together are the smallest release. US3 and US5 follow before the release, because dead videos and taken names are common. US4 is mostly tests.

## Notes

- [P] tasks touch different files and do not depend on an unfinished task.
- Each story's checkpoint can be tested on its own.
- Never hard-wrap text in code comments or docs (AGENTS.md).
- Set the spec status to `Implemented` only when the work is merged (AGENTS.md).

## Phase 9: Convergence

**Purpose**: Gaps found by `/speckit-converge` on 2026-11-29. T049 (device checks) is still open from Phase 8 and is not repeated here.

- [X] T051 CRITICAL: Remove the local `isRecord` in `src/platforms/youtubePlaylist.ts` (line 20) and import the one that `src/api/youtube.ts` already exports. In `tests/unit/youtubePlaylist.test.ts`, make the `@/api/youtube` mock spread `jest.requireActual('@/api/youtube')` so `isRecord` still exists. Run `npm test`. Per Constitution IV, Reuse first (contradicts)
- [X] T052 HIGH: Update `docs/privacy-policy.md` so it stays true. In "Your lists" (line 25) add that for a playlist Magpie keeps its name, description, privacy, picture, and the list of video IDs. In the YouTube permissions line (line 104) say that the `youtube` access is used to subscribe to the channels you pick and to make playlists and add videos on the new account. Plain words, no hard wrap. Then check whether the Play Data Safety answers in `.agents/skills/app-store-audit/SKILL.md` need the same change, and tell the owner in the commit message or the PR. Per FR-PL-023 and Constitution III, rule 6 (contradicts)
- [X] T053 MEDIUM: Show the first letter of the name when a row's picture cannot be loaded. In `src/ui/ItemRow.tsx` add an `onError` on the `Image` that switches to the fallback circle, as `src/ui/PlatformCard.tsx` does with `logoFailed`. Add a test in `tests/components/itemRowNote.test.tsx` that fires the image `onError` and expects the first letter. Per Spec Edge Cases (picture cannot be loaded) and FR-PL-003 (partial)
- [X] T054 MEDIUM: Test the reminder text for a list with playlists. In `tests/components/youtubePlaylists.test.tsx`, in "the daily limit and Continue", set up the notification mocks as in `tests/components/dailyLimit.test.tsx` (lines 12 to 27, answer "Yes"), hit the limit, and expect the reminder question to contain "YouTube lets Magpie move only some channels and videos each day." and the scheduled notification body to be "You can move the rest of your channels and playlists now." Per FR-PL-021 (partial)
- [X] T055 LOW: Add the planned comment at the place in `src/store/progressStore.ts` (`saveItems`) where a waiting row the old account no longer has is deleted: `// ponytail: a half-copied playlist (work set) whose old playlist is gone is dropped, keep rows that have work if users report it`. Per plan: research R2 (partial)
- [X] T056 LOW: Remove the unused `itemCount` from `Playlist` in `src/api/youtubePlaylists.ts` and `contentDetails` from the `part=` of the playlists request, because the row count comes from the saved video list. Update `tests/unit/youtubePlaylistsApi.test.ts`, `tests/unit/youtubeDriver.test.ts`, `tests/components/youtubeWorld.tsx`, and the "List my playlists" part of `specs/019-youtube-playlists/contracts/youtube-playlists-api.md`. Per plan: Simplest solution first, Constitution IV (unrequested)
