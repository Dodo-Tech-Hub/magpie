# Contract: Platform Driver changes

Adds to [008 platform-driver](../../008-github-platform/contracts/platform-driver.md) and [019 driver changes](../../019-youtube-playlists/contracts/platform-driver-changes.md). Both additions are optional. GitHub needs no driver change. Bluesky needs one fix so it meets the `canAct` rule below (see "Bluesky driver changes").

```ts
type Driver = {
  // ...unchanged members

  // new: the platform's sign-in holds one account at a time. Signing in to the old account signs the new one out,
  // so Reload warns first (spec 020, FR-RL-014, research R5). Set on YouTube.
  oneAccount?: boolean;

  // changed: partial lists item IDs whose own contents could not be read (for example a playlist's videos).
  // Such an item is returned with its name and picture and `data: null`. A kind in `missing` failed as a whole.
  listOld(): Promise<{ items: NewItem[]; missing: string[]; partial?: string[] }>;
};
```

## Rules for every driver

| Rule | Why |
| --- | --- |
| A kind whose read failed on any page MUST be in `missing`, and none of its items returned. | A cut-off read must never look like gone items (Clarification Q1, FR-RL-024). All three drivers already do this, because every API reader throws on a failed page. |
| An item in `partial` MUST have the same `itemId`, `kind`, `title`, and `thumbnailUrl` as a full read would give. Its `data` is ignored. | Reload updates its row but keeps its saved contents (FR-RL-021). The first sign-in leaves it out. |
| When every kind the driver tried failed, `listOld` MUST throw the first `DriverError`, as today. | Reload then shows the failure message and changes nothing (FR-RL-028). |
| `listOld` MAY return items of a `needsOld` kind when a private session exists. Reload ignores them. | Reload never covers `needsOld` kinds (Clarification Q3). |
| `canAct('old', id)` MUST be true only when `listOld` can run now for that old account without a sign-in. | Reload skips the sign-in only then (FR-RL-009). |
| After `listOld`, a driver MUST hold old-account access exactly as its spec says after the first read. | FR-RL-013. Unchanged code: GitHub drops the token, Bluesky cancels a private session. |

## YouTube driver changes

| Member | Change |
| --- | --- |
| `oneAccount` | `true`. |
| `listOld` → `readPlaylists` | A playlist whose video read fails is returned with `data: null` and its ID in `partial`. `playlist` goes in `missing` only when the list of playlists itself fails. |

## Bluesky driver changes

| Member | Change |
| --- | --- |
| `canAct('old', id)` | True only when a private old-account session exists **and** the looked-up old account (`oldTarget`, memory only) is set for `id`. Today it checks only the session, so after an app restart `listOld` throws `auth` and Reload would never sign in. |

## Flow callers of `listOld`

| Caller | Use of `partial` |
| --- | --- |
| `signInOld` (first load) | Filters `partial` items out before `saveItems`; shows `loadPartial` when `partial` is not empty. Same visible result as today. |
| `allowOld`, first Allow of a kind | Same as `signInOld`. |
| `allowOld`, kind already has rows, and `reloadOld` | Passes `partial` to `mergeItems`; shows `reloadPartial`. |
