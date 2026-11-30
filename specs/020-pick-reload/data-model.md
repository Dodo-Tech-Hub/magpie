# Data Model: Reload the Pick List

No schema change. The SQLite schema stays at the version spec 019 left (`progress`, `progress_item` with `work`, `add_log`, `setting`; see [008 data-model](../008-github-platform/data-model.md) and [019 data-model](../019-youtube-playlists/data-model.md)). Reload writes only existing columns of `progress_item`. Two fields are added to the in-memory app state, and nothing new is saved.

## Saved: `progress_item` (unchanged columns, new write rules)

| Column | Written by Reload? | Rule |
| --- | --- | --- |
| `progress_id`, `item_id` | On insert only | Item identity is `(progress_id, item_id)`. `item_id` is the platform's ID (FR-RL-016). |
| `kind` | On insert only | From the fresh item. |
| `title`, `thumbnail_url` | Yes, for every row in the fresh list | Always updated from the fresh read (FR-RL-017). |
| `data` | Only when moving has not started | Replaced when `work IS NULL` and `status IN ('waiting','later')` and the ID is not in `partial` (FR-RL-021, Clarification Q1). |
| `picked` | On insert only | Kind default (`Kind.startUnpicked`), then cleared for kinds the new account has no access for by `openPair` (FR-GH-020). Never changed for existing rows (FR-RL-017). |
| `status` | On insert only (`waiting`) | Existing statuses are never changed by the merge. `checkNew` may then set `already_there` for new rows (FR-RL-022), through the existing `markAlreadyThere`. |
| `reason` | No | Kept. |
| `work` | No | Kept, so a half-done item resumes from its count (FR-RL-021). |
| `updated_at` | Yes | Set on every row the merge inserts or updates. |

### Removal rule (FR-RL-019, FR-RL-020)

A row of a covered kind whose `item_id` is not in the fresh list:

| `status` | `work` | Result |
| --- | --- | --- |
| `waiting`, `later`, `couldnt_move` | any | Deleted |
| `moved`, `already_there` | any | Kept |
| `moving` (left by a crash only) | any | Kept; `recoverInterrupted` settles it later |

A deleted half-done row leaves the copy on the new account untouched: nothing calls the platform (spec 019 Edge Cases).

### Covered kinds

`covered = driver.kinds.filter(k => !k.needsOld).map(k => k.id) − missing` for Reload, and `[tappedKind] − missing` for a Bluesky "Allow" on a kind that already has rows (R6). Rows of kinds outside `covered` are not read, updated, inserted, or deleted (FR-RL-015, FR-RL-024).

### Transaction

`mergeItems` runs inside one `withTransactionAsync`. If the app is killed, or any statement throws, SQLite rolls back and the saved progress is exactly as before (FR-RL-023, SC-005). `markAlreadyThere` and `setPicked` for kinds without access run after it, in their own transactions; both are safe to repeat, and the next new-account sign-in runs them again.

## New store function

```ts
// Merges one fresh read of the old account into a progress (spec 020, Merge rules).
// kinds: the kinds this read covered. partial: IDs whose own contents failed to read.
mergeItems(
  progressId: string,
  fresh: (NewItem & { picked: boolean })[],
  kinds: string[],
  partial: string[],
): Promise<{ added: number; removed: number }>;
```

Returns `{ added: 0, removed: 0 }` and writes nothing when the progress no longer exists (deleted by "Don't save" while the read ran).

## In memory: `State` (src/state/AppState.tsx)

| Field | Type | Meaning |
| --- | --- | --- |
| `reloading` | `boolean` | A reload is running: sign-in, read, or merge. Drives the busy button and the disabled controls (FR-RL-006, FR-RL-008, FR-RL-026). Not saved: a killed app has no reload (Edge Cases). |
| `reloadNote` | `string \| null` | The result line of the last reload (FR-RL-027). Not saved. Cleared by the next Pick action and by `setStep`, `startFlow`, `setOld`. |

New actions: `{ type: 'setReloading'; reloading: boolean }`, `{ type: 'setReloadNote'; note: string | null }`. `startFlow` and `reset` return both to their start values (`false`, `null`).

## Reload result (spec Key Entities)

`{ added, removed }` from `mergeItems`, plus `partialRead: boolean` (any `missing` kind or `partial` ID). Turned into one line of text and discarded:

| added | removed | partialRead | Line |
| --- | --- | --- | --- |
| 0 | 0 | false | "Reloaded. Nothing changed." |
| N > 0 | 0 | false | "Reloaded. N new." |
| 0 | M > 0 | false | "Reloaded. M gone." |
| N > 0 | M > 0 | false | "Reloaded. N new, M gone." |
| any | any | true | "Some items couldn't load. The rest were reloaded." (shown as the notice; the counts line is not shown) |

## State transitions of the Reload button

Same as the spec's state diagram. In code:

| `reloading` | `moveState` | `signingIn` | Button |
| --- | --- | --- | --- |
| false | not `moving` | null | Ready |
| true | any | any | Busy ("Reloading…", disabled) |
| false | `moving` | any | Disabled, hint "Wait until the move ends." |
| false | not `moving` | `old` or `new` | Disabled |

`signingIn` is set during Reload's own sign-in too (`whileSigningIn`), but `reloading` wins, so the button shows Busy, not plain Disabled.
