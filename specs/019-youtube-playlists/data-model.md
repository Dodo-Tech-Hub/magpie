# Data Model: YouTube Playlists

The tables are the ones in [008 data-model](../008-github-platform/data-model.md), at schema version 3. This feature adds one column and uses the existing `data` column for a new kind. Research entries R1 to R13 are in [research.md](research.md).

## Schema change (version 3 to 4)

| Table | Change | Why |
| --- | --- | --- |
| `progress_item` | Add `work TEXT` (null by default). | Progress inside one item that changes while it moves (R4). Deleted with its row (`ON DELETE CASCADE` from `progress`), so "Delete all my data" removes it (FR-PL-023). |

Migration in `src/store/migrate.ts`:

```sql
ALTER TABLE progress_item ADD COLUMN work TEXT;
PRAGMA user_version = 4;
```

Every older path (0, 1, 2) runs its steps up to 3 and then this step, in the same transaction. A new install creates `progress_item` with the column.

## Item kinds of YouTube

| Kind | `item_id` | `title` | `thumbnail_url` | `data` | `work` |
| --- | --- | --- | --- | --- | --- |
| `channel` | channel ID (unchanged) | channel name | channel picture | `null` | `null` |
| `playlist` | `playlist:` + old playlist ID | playlist name | playlist picture (`default` size) | Playlist snapshot | Playlist work |

The `playlist:` prefix keeps playlist IDs apart from channel IDs in the same progress, as GitHub does for `person:` IDs.

## Playlist snapshot (`data`, written once)

Written by `listOld` (R1). Never changed after the row exists (R2).

| Field | Type | Rule |
| --- | --- | --- |
| `description` | string | As read. Up to 5,000 characters (YouTube limit). Empty string if none. |
| `privacy` | `'public' \| 'unlisted' \| 'private'` | As read. Any other value: `private`, the safe choice. |
| `videoIds` | string[] | Video IDs in old order. Duplicates kept (spec edge case). Deleted and private videos left out (R8). At most 5,000. |
| `dead` | number | How many entries were left out of `videoIds` (R8). |

Total videos shown on the row: `videoIds.length + dead`.

## Playlist work (`work`, changes while moving)

Written through the `save` argument of `driver.add` (R4). `null` until copying starts.

| Field | Type | Rule |
| --- | --- | --- |
| `name` | string | The name the copy got or is about to get (R6, R7). Saved before `playlists.insert`. |
| `copyId` | string, optional | The new account's playlist ID. Saved right after `playlists.insert` succeeds. |
| `done` | number | Entries of `videoIds` handled (added or skipped). Continue goes on from `videoIds[done]` (R5). |
| `skipped` | number | Videos that could not be added, including `dead`. Shown when done (FR-PL-011). |

Rules:

- `done` only grows, by 1 after each answer for one video. It is saved after each video.
- When a copy turns out to be deleted (FR-PL-019), `work` is reset to `{ name, done: 0, skipped: dead }` with a new name from R7, and copying starts again.
- `work` is kept when the user unpicks the row (FR-PL-027) and when the move stops for any reason.
- `work` is read with a shape check (Principle III, rule 8). A value that fails the check is treated as `null`. `// ponytail: an unreadable work starts the playlist again, a duplicate copy is possible, only after a broken write`.

## Row status

The status values do not change: `waiting`, `moving`, `later`, `moved`, `couldnt_move`. `already_there` is never set for a playlist (FR-PL-020). The spec's state diagram maps one to one:

| Spec state | `status` | `work` | Row tag | Row note (`rowNote`) |
| --- | --- | --- | --- | --- |
| Waiting, not started | `waiting` | `null` | none | `24 videos` |
| Waiting, part done (stopped or unpicked) | `waiting` | set | none | `10 of 30 videos` |
| Moving | `moving` | set or `null` | `Moving…` | `8 of 24 videos` |
| Tomorrow, part done | `later` | set | `Tomorrow` | `10 of 30 videos` |
| Tomorrow, not started | `later` | `null` | `Tomorrow` | `30 videos` |
| Moved | `moved` | set | `Moved` | `reason`: empty, `Moved as Music (2)`, `2 videos couldn't be added`, or both joined with ` · ` |
| Couldn't move | `couldnt_move` | any | `Couldn't move` | `reason` from the outcome |

"Tomorrow, part done" shows the count of done videos, and the spec's example "Tomorrow · 0 of 30 videos" applies when the copy exists and no video was done yet.

## Kinds (driver)

```ts
kinds: [
  { id: 'channel', heading: 'Channels' },
  { id: 'playlist', heading: 'Playlists', startUnpicked: true },
]
```

The Pick order is also the move order (FR-PL-008). No `moveOrder` is needed. Inside a kind, items move in Pick order (title, then ID), as today.

## Relations

```mermaid
erDiagram
    progress ||--o{ progress_item : has
    progress_item {
        text kind "channel or playlist"
        text data "snapshot, written once"
        text work "playlist work, changes while moving"
    }
```
