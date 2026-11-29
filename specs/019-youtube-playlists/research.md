# Research: YouTube Playlists

Each entry gives the decision, why, and what else was looked at. Code paths are as of `main` at the start of this plan.

## R1. When the old playlist's videos are read

- **Decision**: `listOld` reads every playlist and all of its videos right after the old account signs in, and saves the video list in the item's `data`. Nothing is read from the old account later.
- **Rationale**: the Google sign-in SDK holds one account at a time (AGENTS.md). During the move the app is signed in to the new account, which cannot read the old account's private or unlisted playlists. The list must be read while the old account is signed in. This also matches the spec edge case "the app copies the videos it read when Pick loaded".
- **Alternatives**: read the videos when copying starts. Rejected: the old account is signed out by then. Read only counts at Pick and videos on Move with a second old sign-in. Rejected: an extra sign-in for every move breaks Principle I.
- **Cost**: listing is 1 unit per page of 50 (playlists and videos). 20 playlists of 200 videos is about 100 units, under 1% of the daily quota.
- **Speed**: playlists are read one after the other. `// ponytail: sequential reads, run 3 at a time if Pick load is slow for users with many big playlists`.

## R2. The video list stays fixed once saved (FR-PL-017)

- **Decision**: no new code. `saveItems` already uses `INSERT OR IGNORE`, so an existing row keeps its `data` when the list is read again. The video list saved at the first read is the list the copy uses.
- **Rationale**: the clarification (2026-11-29) says the list saved when copying started stays fixed. Today the list is fixed even earlier, at the first read. That is stricter and needs no code. Spec 020 (Pick reload) owns refreshing rows that have not started. It must not change `data` of a playlist row that has a `work` value (R4).
- **Known limit**: `saveItems` deletes a `waiting` row that the old account no longer has. A half-copied playlist that went back to `waiting` (no internet, sign-in ran out) and was then deleted on the old account loses its saved progress when the old account signs in again. Its half copy stays on the new account. This is rare and does no harm on the old account. `// ponytail: a half copy whose old playlist is gone is dropped, keep rows with work in saveItems if users report it`.

## R3. Where the copy logic lives

- **Decision**: the whole copy of one playlist runs inside one `driver.add()` call, like GitHub lists (`addList` in `src/platforms/githubDriver.ts`). The mover sees one item. The copy logic goes in a new file `src/platforms/youtubePlaylist.ts`. The YouTube API calls go in a new file `src/api/youtubePlaylists.ts`.
- **Rationale**: the mover already handles pause, retry, sign-in, and stop for one item. GitHub lists prove that a driver can do many requests inside one item. One job per file (Principle IV): `youtubeDriver.ts` stays a thin wrapper, and `api/youtube.ts` stays the subscription calls.
- **Alternatives**: one item per video. Rejected: Pick would show thousands of rows, and order and copy ID would need cross-item state. A playlist mode in the mover. Rejected: a feature flag in shared code (Principle IV, "extend, do not patch").

## R4. Saving progress inside one item

- **Decision**: add one column `work TEXT` to `progress_item` (schema version 4). It holds JSON that only the driver reads, like `data`, but it can change while the item moves. `driver.add` gets a fourth argument `save(work: string)`. The mover writes it with a new store function `setWork` and calls `onUpdate` so the row redraws.
- **Rationale**: FR-PL-017 needs the copy ID and the count to survive closing the app after every video. `data` is the snapshot and must not change (R2). A per-item `work` value is generic: any later driver with multi-step items can use it.
- **Alternatives**: a `playlist_copy` table. Rejected: YouTube-only table in the shared store, and more code for the same data. Rewrite `data`. Rejected: mixes the fixed snapshot with progress and breaks R2.

## R5. Where Continue goes on (FR-PL-018)

- **Decision**: from `work.done` (added plus skipped). The copy is not read back.
- **Rationale**: clarification 2026-11-29, least cost. A video added just before the app stopped and not yet saved can appear twice. Accepted in SC-003.
- **Item left in `moving`**: `recoverInterrupted` puts it back to `waiting` (the new account's channel list never has a playlist ID). Its `work` stays, so Continue goes on from the saved count.

## R6. A copy made but not saved (SC-003: no playlist copied twice)

- **Decision**: before `playlists.insert`, the driver saves `work = { name }` with the name it is about to use. If Continue finds `work.name` with no `work.copyId`, it reads the new account's playlists (already needed for R7) and uses the one with that exact name, if any, instead of making a new one.
- **Rationale**: the app can stop after YouTube made the playlist and before the app saved its ID. Without this, Continue would make a second copy, which SC-003 forbids. The cost is a list call (1 unit per 50) that R7 makes anyway.
- **Known limit**: if the user makes a playlist with that exact name in the same gap, the app uses it. This is very unlikely, and the app only adds videos to it.

## R7. Name with a number (FR-PL-020)

- **Decision**: just before making a copy, read the new account's playlist names (`playlists.list mine=true`, 1 unit per page). Use the old name if it is free, else the lowest free `Name (n)` from 2 up. A pure function `pickName(name, taken, max = 150)` in `src/platforms/playlistName.ts` does this. If the name plus ` (n)` is longer than 150 characters, cut the name and end it with `…` so the number still fits.
- **Rationale**: reading the account right before each copy counts copies made earlier in the same move (FR-PL-020) with no extra state. Names are compared exactly (spec Assumptions).
- **Alternatives**: read once at move start and add each new name to a set. Rejected: also needs the names after a pause, so it saves nothing.

## R8. Videos that cannot be added (FR-PL-011)

- **Decision**: two layers.
  1. When reading the old playlist, leave out entries whose `status.privacyStatus` is `private` or `privacyStatusUnspecified` (how YouTube shows deleted and private videos). They count as skipped from the start and cost no quota.
  2. When `playlistItems.insert` fails with an error for this video (404 `videoNotFound`, 403 `forbidden`, 400 `invalidResourceId`, or any other 4xx that is not listed below), count it as skipped and go on.
- **Full playlist**: on 403 `playlistContainsMaximumNumberOfVideos`, count all remaining videos as skipped without more calls (each would cost 50 units for nothing).
- **Rationale**: dead videos are common in old playlists. Skipping them at read time saves 50 units each.
- **Known limit**: the YouTube docs do not promise the `privacyStatusUnspecified` value for deleted videos. Layer 2 catches any that layer 1 misses.

## R9. Error map for the playlist calls

| Answer | Call | Result |
| --- | --- | --- |
| 403 `quotaExceeded` or `dailyLimitExceeded` | any | `later` at the next quota reset (`nextQuotaReset`). `work` is already saved. |
| 401 | any | Get a fresh token once and try again. A second 401 returns `auth`. Same as `add` in `youtubeDriver.ts`. |
| 429 or 5xx, or no network | any | `retry`. The mover tries twice, then stops the move as offline. |
| 404 `playlistNotFound` | `playlistItems.insert` | The copy was deleted (FR-PL-019): clear `work`, make a new copy, start again from the first video. Only once per `add` call, so a loop is not possible. |
| 403 `playlistContainsMaximumNumberOfVideos` | `playlistItems.insert` | Skip all remaining videos (R8). |
| other 4xx | `playlistItems.insert` | Skip this video (R8). |
| other 4xx | `playlists.insert` | `couldnt_move` with a plain reason (FR-PL-012). |

## R10. Row text

- **Decision**: add an optional `rowNote(item)` to the driver. `PickStep` shows `rowNote(item) ?? item.reason` on the second line of the row, and the status tag stays as it is. The row's accessibility label adds the note.
- YouTube's `rowNote` for a playlist: `24 videos` before copying starts, `8 of 24 videos` once `work` exists and the playlist is not done. When done it returns `null`, so the row shows the reason from the outcome: `Moved as Music (2)`, `2 videos couldn't be added`, or both joined with ` · `.
- **Rationale**: the row already has a tag (`Moving…`, `Tomorrow`, `Moved`) and a second line for `reason`. Tag plus note reads as the spec's "Moving… 8 of 24 videos" and needs no new layout (FR-PL-025).
- **Count**: the number is videos done (added plus skipped) out of all videos in the saved list, so it reaches the total when the playlist ends.

## R11. Playlists start unpicked (FR-PL-005)

- **Decision**: add `startUnpicked?: boolean` to `Kind`. `saveItems` takes an optional `picked` per new item (default `true`). `signInOld` and `allowOld` set `picked: false` for items of a `startUnpicked` kind. Existing rows keep their pick, as today.
- **Rationale**: today `saveItems` always inserts `picked = 1`. The pick default belongs to the kind, which is platform data.

## R12. Words that depend on the picked kinds (FR-PL-007, FR-PL-021)

- **Decision**:
  - `moveButton(n, byKind)`: the second argument counts the picked items per kind. YouTube builds "Move 12 channels and 3 playlists", "Move 3 playlists", or "Move 12 channels". Other platforms ignore it.
  - `withKind?: Record<string, Partial<Words>>` on `Words`: texts that replace the default ones when the list has at least one item of that kind. A small function `wordsFor(driver, items)` in `src/platforms/wordsFor.ts` merges them. `flows.ts` and `LimitNote` call it for `limitReached`, `reminderBody`, `needPick`, and `searchPlaceholder`.
- **Rationale**: SC-006 needs channel-only moves to keep today's texts. FR-PL-021 needs other texts when playlists are there. One generic merge serves both, with no YouTube branch in the flow.
- **Alternatives**: change the YouTube texts for everyone. Rejected: FR-PL-021 says "when the list has at least one playlist". A `hasPlaylists` flag in the flow. Rejected: a platform branch in shared code.

## R13. Development test switch

- **Decision**: no change. `EXPO_PUBLIC_SIMULATE_QUOTA_AFTER` counts items, not videos. Unit tests cover the limit inside a playlist with a mocked 403 `quotaExceeded` after N inserts. On a device, test with a small real quota run or a channel-count limit before a playlist (quickstart).
- **Rationale**: a per-video switch would add a dev-only hook in the driver for a case the unit tests already prove.
