# Quickstart: YouTube Playlists

How to prove the feature works. The design is in [data-model.md](data-model.md), [contracts/youtube-playlists-api.md](contracts/youtube-playlists-api.md), and [contracts/platform-driver-changes.md](contracts/platform-driver-changes.md).

## Prerequisites

- Node and the project dependencies (`npm ci`).
- For device checks: a local Android build (`npx expo run:android`) with the Google OAuth client IDs in the local `.env`, as for the YouTube flow today. No new value is needed.
- Two Google test accounts on the OAuth consent screen's test user list. The old account has at least 2 playlists of about 5 videos, one with a deleted or private video. The new account has a playlist named like one of the old ones (for example "Music").

## Automated checks

```sh
npm run typecheck
npm run lint
npm test
```

All must pass. The tests mock `fetch` and Google sign-in at the boundary (Principle II). Expected new tests:

| Test | Proves |
| --- | --- |
| `tests/unit/playlistName.test.ts` | Free name, `(2)`, `(3)`, two old playlists with the same name, cut to 150 characters with the number kept (FR-PL-020). |
| `tests/unit/youtubePlaylist.test.ts` | Copy in order, duplicate video kept, dead videos skipped, limit mid-playlist returns `later` with `work` saved, Continue goes on from `done` with no second copy, deleted copy starts again (FR-PL-019), full playlist skips the rest, made-but-not-saved copy is found by name (R6). |
| `tests/unit/youtubePlaylistsApi.test.ts` | Paging, shape checks, `mine=true` lists, error map of the contract. |
| `tests/unit/migrate.test.ts` (extend) | Version 3 to 4 adds `work` and keeps every row. Older versions reach 4. |
| `tests/unit/mover.test.ts` (extend) | `save` writes `work` and redraws, `work` survives `later`, `retry`, and `auth`. |
| `tests/components/youtubePlaylists.test.tsx` | Pick shows Channels and Playlists sections, playlists start unpicked, plain list with one kind, Move button text, row notes while moving and after a pause, unpick keeps the count (FR-PL-027), at Compact and Medium widths (Principle VI). |
| Existing YouTube component tests | Unchanged and passing: channel-only moves behave as before (SC-006). |

## Device checks

Run each on Android. Repeat on iOS when an iOS build is made (the spec has no platform-specific behavior).

1. **Copy** (User Story 1): sign in to the old account. Pick shows "Channels" and "Playlists", each with a count. Playlists show "N videos" and are not ticked. Tick 2 playlists, sign in to the new account, tap Move. The button read "Move N channels and 2 playlists". Rows show "Moving…" with "x of N videos". In the YouTube app on the new account, each copy has the same description, privacy, and video order.
2. **Name taken** (User Story 5): the copy of "Music" is named "Music (2)" and its row says "Moved as Music (2)". The new account's own "Music" is unchanged.
3. **Dead videos** (User Story 3): the playlist with a deleted video ends "Moved" with "1 video couldn't be added".
4. **Resume** (User Story 2): during a playlist copy, turn on airplane mode. The move stops with "No internet", and the row keeps "x of N videos". Close and reopen the app, turn the network on, tap Continue. The copy goes on from the next video. The new account has one copy, not two.
5. **Unpick** (FR-PL-027): stop a move during a playlist as in step 4, untick that playlist, tap Continue. The playlist is skipped and its half copy is unchanged. Tick it again and Continue: it goes on in the same copy.
6. **Limit**: the daily limit cannot be reached cheaply on purpose. Unit tests cover it. If a real limit is reached during testing, check that the row shows "Tomorrow" with "x of N videos", and that the reminder text names videos.
7. **Channels only** (SC-006): with an old account that has no playlists, Pick shows the plain channel list and the texts are the same as before.
8. **Window**: rotate the phone and, on a foldable or split screen, change the window during a move. The list, picks, and running move stay (Principle VI).
