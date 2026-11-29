# Contract: Platform Driver changes

Adds to [008 platform-driver](../../008-github-platform/contracts/platform-driver.md). All additions are optional or ignored by drivers that do not use them, so GitHub and Bluesky need no change except the `moveButton` signature in TypeScript.

```ts
type Kind = {
  id: string;
  heading: string;
  optional?: boolean;
  needsOld?: boolean;
  startUnpicked?: boolean;        // new: rows of this kind are saved unpicked the first time they are read (R11)
};

type Words = {
  // ...unchanged fields
  moveButton: (n: number, byKind: Record<string, number>) => string; // changed: byKind counts picked items per kind (R12)
  withKind?: Record<string, Partial<Omit<Words, 'withKind'>>>;       // new: texts used instead when the progress has items of this kind (R12)
};

type StoredItem = NewItem & {
  picked: boolean;
  status: Status;
  reason: string | null;
  work: string | null;            // new: JSON only the driver reads, changes while the item moves (R4)
};

type Driver = {
  // ...unchanged members
  add(
    item: StoredItem,
    items: StoredItem[],
    pacer?: Pacer,
    save?: (work: string) => Promise<void>, // new: saves item.work at once and redraws the row (R4)
  ): Promise<Outcome>;
  rowNote?(item: StoredItem): string | null; // new: second line of the row; null = show item.reason (R10)
};
```

## New helpers

| Function | File | Job |
| --- | --- | --- |
| `wordsFor(driver, items)` | `src/platforms/wordsFor.ts` | `driver.words` merged with `withKind[k]` for each kind `k` that has at least one item in `items` (FR-PL-004, FR-PL-007, FR-PL-021), in `kinds` order. |
| `setWork(progressId, itemId, work)` | `src/store/progressStore.ts` | Writes `progress_item.work`. |
| `pickName(name, taken, max)` | `src/platforms/playlistName.ts` | Lowest free name (R7). Pure. |

## Rules (added)

| Rule | Why |
| --- | --- |
| `save` is called before a request whose result must survive a stop (the planned name before making a playlist), and after each answer that changes progress. | FR-PL-017, R6. |
| `add` reads `item.work` to go on where it stopped. It never reads `work` of another item. | One item, one progress. |
| `rowNote` only reads the item. It returns plain words from `src/strings.ts`. | Principle I and IV. |
| The mover passes `save` for every item. A driver that does not use it ignores it. | No `if (playlist)` in the mover. |
| `work` is never logged. | Principle III, rule 7. |

## Who calls what (added)

| Caller | Uses |
| --- | --- |
| `src/move/mover.ts` | `add(..., save)`, `setWork` |
| `src/state/flows.ts` | `kinds[].startUnpicked`, `wordsFor` |
| `src/ui/PickStep.tsx`, `src/ui/LimitNote.tsx` | `wordsFor`, `rowNote`, `moveButton(n, byKind)` |
