# Implementation Plan: YouTube Playlists

**Branch**: `feature/youtube-playlists` | **Date**: 2026-11-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/019-youtube-playlists/spec.md`

## Summary

Add a second YouTube item kind, `playlist`, to the existing From, Pick, To flow. `listOld` reads the old account's own playlists and every video in them while the old account is signed in, and saves each playlist's video list as a fixed snapshot. On Move, the YouTube driver copies one playlist inside one `add` call: it picks a free name, makes the playlist, and adds the videos one by one in the old order. After every video it saves its progress in a new `work` column, so a daily limit, a lost network, or a closed app resumes from the saved count in the same copy.

The shared code gets small generic additions, with no YouTube branch: a per-kind default pick, a `save` callback and a `rowNote` on the driver, a `work` column in the store, and words that depend on the picked kinds. Channels behave exactly as before (SC-006).

| Piece | What | Research |
| --- | --- | --- |
| Read | Playlists and their videos read in `listOld`. Deleted and private videos left out and counted. | R1, R8 |
| Snapshot | Video list in `data`, never rewritten (existing `INSERT OR IGNORE`). | R2 |
| Copy | One `add` call per playlist, in `src/platforms/youtubePlaylist.ts`. | R3 |
| Progress | `progress_item.work` (schema 4), written through `save`. | R4, R5, R6 |
| Names | `pickName` reads the new account's names right before each copy. | R7 |
| Errors | Skip dead videos, recreate a deleted copy, stop at the limit. | R8, R9 |
| Rows | `rowNote` shows "24 videos" or "8 of 24 videos" under the name. | R10 |
| Picks and words | `startUnpicked` kind, `moveButton(n, byKind)`, `withKind` texts. | R11, R12 |

## Technical Context

**Language/Version**: TypeScript (strict), React Native 0.88 via Expo SDK 58 (unchanged)

**Primary Dependencies**: None added. `fetch` for the API, `expo-sqlite` for the store, `@react-native-google-signin` through `src/auth/google.ts` as today.

**Storage**: `expo-sqlite`, schema version 3 to 4: one nullable column `progress_item.work` ([data-model.md](data-model.md)).

**Testing**: Jest with `jest-expo` and React Native Testing Library. `fetch` and Google sign-in mocked at the boundary. See [quickstart.md](quickstart.md).

**Target Platform**: Android first, iOS. No platform-specific behavior.

**Project Type**: Mobile app (single Expo project, no backend)

**Performance Goals**: SC-001: 3 playlists of up to 20 videos in under 3 minutes with sign-ins. Each add is one request with no pace wait, so 63 writes take well under a minute. Pick load reads 1 page per 50 videos.

**Constraints**: YouTube quota 10,000 units per day shared by all users: 50 units per playlist made and per video added, 1 unit per list page. No new scope. Snapshot at most 5,000 video IDs per playlist (about 60 KB of JSON in one row).

**Scale/Scope**: About 4 new source files, 10 edited, 1 migration step, about 4 new test files and 3 extended.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Checked against `.specify/memory/constitution.md` v1.8.0.

| Principle / rule | How the plan complies | Status |
| --- | --- | --- |
| I. No new screen | Playlists are a section on Pick. Row progress uses the existing tag and second line. | Pass |
| I. Simple words, labels | New texts are the spec's ("24 videos", "Moved as Music (2)", "2 videos couldn't be added"). All in `src/strings.ts`. The row's accessibility label adds the note. Section headings and All boxes reuse spec 008 controls, which have labels. | Pass |
| I. Confirmations | None added. Nothing is removed on either account. | Pass |
| II. Tests | Unit tests for name picking, the copy (order, skip, limit, resume, recreate, made-not-saved), the API map, the migration, and the mover's `save`. Component tests for Pick at Compact and Medium widths. Fetch mocked. | Pass |
| III.1 Scopes | Unchanged: `youtube.readonly` old, `youtube` new. Both cover the playlist calls. | Pass |
| III.2 Sign-in | Unchanged native Google sign-in. | Pass |
| III.3, 4 Tokens, secrets | Unchanged. Tokens never enter `work` or `data`. | Pass |
| III.5 Hosts | API calls go only to `www.googleapis.com`. Playlist pictures come from `i.ytimg.com`, see "Open item" below. | Pass with open item |
| III.6 Data minimization | Keeps only names, descriptions, privacy, picture URLs, video IDs, and progress (FR-PL-023). No video titles. Delete all removes them (cascade). | Pass |
| III.7 Logging | Nothing about playlists, videos, or `work` is logged. | Pass |
| III.8 Untrusted input | Every API answer and every read of `data` and `work` is shape-checked. | Pass |
| III.9 to 12 | No permission, backup, dependency, or update change. | Pass |
| IV. One home per thing | API calls in `src/api/youtubePlaylists.ts`, copy logic in `src/platforms/youtubePlaylist.ts`, name rule in `src/platforms/playlistName.ts`, merge of words in `src/platforms/wordsFor.ts`. No new folder. | Pass |
| IV. Extend, do not patch | Shared code gets optional, generic members (`startUnpicked`, `save`, `rowNote`, `withKind`, `work`). No `if (playlist)` or `if (youtube)` outside the YouTube files. | Pass |
| IV. Reuse first | Reuses Pick sections (spec 008), the mover's pause and retry, `nextQuotaReset`, `errorReason`, `INSERT OR IGNORE` for the snapshot, `recoverInterrupted`. | Pass |
| IV. Simplest first | No new table, no new state, no new screen. Shortcuts carry `ponytail:` comments (R1, R2, data-model). | Pass |
| V. Platform rules | Official YouTube Data API only, within quota. No automation. | Pass |
| VI. Adaptive layout | No layout change. The row note uses the existing second line with an ellipsis. Default single column (FR-PL-025). | Pass |

**Post-design re-check**: the design in Phase 1 adds no screen, scope, dependency, or table. Same result as above.

### Open item: picture host

Channel pictures already load from `yt3.ggpht.com`, and playlist pictures load from `i.ytimg.com`. Neither host is listed in any spec or plan today, and FR-PL-022 says "no host beyond the ones the YouTube flow already uses". Principle III.5 requires every host to be listed. Proposed fix, for the project owner to approve before `speckit-implement`:

- List `yt3.ggpht.com` and `i.ytimg.com` in this plan and in the spec's YouTube section as picture hosts. The app only loads images from them and sends no user data.
- Change FR-PL-022 to "no new API host and no new access".

If the owner rejects this, playlist rows show the first-letter fallback that `ItemRow` already has, and no picture URL is saved.

## Project Structure

### Documentation (this feature)

```text
specs/019-youtube-playlists/
├── spec.md
├── plan.md               # this file
├── research.md           # R1 to R13
├── data-model.md         # work column, snapshot and work JSON, row states
├── quickstart.md         # tests and device checks
├── contracts/
│   ├── youtube-playlists-api.md
│   └── platform-driver-changes.md
├── checklists/requirements.md
└── tasks.md              # next step: speckit-tasks
```

### Source Code (repository root)

```text
src/
├── api/
│   ├── youtube.ts             # edit: export errorReason and isRecord for reuse
│   └── youtubePlaylists.ts    # new: list playlists, list videos, make playlist, add video
├── platforms/
│   ├── driver.ts              # edit: Kind.startUnpicked, Words.moveButton(n, byKind), Words.withKind, add(..., save), rowNote
│   ├── youtubeDriver.ts       # edit: two kinds, listOld reads playlists, add sends playlists to the copy, rowNote
│   ├── youtubePlaylist.ts     # new: copy one playlist with saved progress (R3 to R9)
│   ├── playlistName.ts        # new: pickName (R7)
│   ├── wordsFor.ts            # new: merge withKind texts (R12)
│   ├── githubDriver.ts        # no change (moveButton ignores byKind)
│   └── blueskyDriver.ts       # no change
├── move/mover.ts              # edit: pass save to add, write work with setWork, redraw
├── store/
│   ├── migrate.ts             # edit: version 4 adds progress_item.work
│   └── progressStore.ts       # edit: work in StoredItem and getItems, setWork, saveItems takes picked per item
├── state/flows.ts             # edit: startUnpicked picks in signInOld and allowOld, wordsFor for notices and reminder
├── ui/
│   ├── PickStep.tsx           # edit: moveButton(n, byKind), wordsFor, rowNote to ItemRow
│   ├── ItemRow.tsx            # edit: note prop replaces reason when given, note in accessibility label
│   └── LimitNote.tsx          # edit: wordsFor
└── strings.ts                 # edit: YouTube headings, video counts, moved-as and skipped notes, withKind playlist texts

tests/
├── unit/
│   ├── playlistName.test.ts         # new
│   ├── youtubePlaylist.test.ts      # new
│   ├── youtubePlaylistsApi.test.ts  # new
│   ├── migrate.test.ts              # extend
│   ├── mover.test.ts                # extend
│   └── youtubeDriver.test.ts        # extend: listOld with playlists, missing on read error
└── components/
    └── youtubePlaylists.test.tsx    # new
```

**Structure Decision**: the existing single Expo project. Every new file goes in the folder that owns its job. No new folder.

## How one playlist is copied (inside `add`)

```mermaid
flowchart TD
    Start["add(playlist, save)"] --> HasCopy{"work.copyId?"}
    HasCopy -->|yes| Next
    HasCopy -->|no| Names["Read new account's playlist names"]
    Names --> Planned{"work.name set and a playlist with that name exists?"}
    Planned -->|yes, made before the app stopped| Adopt["copyId = that playlist, save"]
    Planned -->|no| Pick["name = pickName(...), save"]
    Pick --> Make["Make playlist"]
    Make -->|ok| SaveId["save copyId"]
    Make -->|other 4xx| Couldnt["couldnt_move"]
    Adopt --> Next
    SaveId --> Next{"done < videoIds.length?"}
    Next -->|no| Moved["moved, reason: moved as / skipped"]
    Next -->|yes| Add["Add videoIds[done]"]
    Add -->|ok or video error| Count["done + 1 (skipped + 1 on error), save"] --> Next
    Add -->|playlistNotFound, first time| Reset["reset work"] --> Names
    Add -->|playlist full| Full["skip the rest, save"] --> Moved
    Add -->|limit| Later["later"]
    Add -->|401 twice| Auth["auth"]
    Add -->|network| Retry["retry"]
```

The mover's existing handling then applies: `later` pauses the move and marks the rest Tomorrow, `retry` tries twice and then stops as offline, `auth` asks for a new sign-in. In each case `work` is already saved.

## Order of work

1. Store: migration to 4, `work` in `StoredItem`, `setWork`, `saveItems` with per-item `picked`. Tests first.
2. Driver contract and mover: `save`, `rowNote`, `startUnpicked`, `moveButton(n, byKind)`, `withKind`, `wordsFor`. GitHub and Bluesky keep passing.
3. API file and its tests.
4. `pickName` and the copy logic, with tests.
5. YouTube driver: kinds, `listOld`, `add`, `rowNote`, words.
6. UI: Pick and the row note, component tests at two widths.
7. Device checks from the quickstart.

Steps 1 and 2 touch shared code. They can ship as their own commit inside the same pull request, so a reviewer sees the generic change apart from the YouTube one.

## Complexity Tracking

No constitution violation needs a justification. The picture host is an open item for the owner, not a violation in the plan.
