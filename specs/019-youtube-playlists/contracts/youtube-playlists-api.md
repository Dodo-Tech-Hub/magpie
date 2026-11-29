# Contract: YouTube Data API v3, playlist calls

Adds to [001 youtube-api](../../001-subscription-migration/contracts/youtube-api.md). Same base URL (`https://www.googleapis.com/youtube/v3/`), same header, same token source (`src/auth/google.ts`), same host (`www.googleapis.com`). Code goes in `src/api/youtubePlaylists.ts`. Errors are read with the existing `errorReason` (move it from `src/api/youtube.ts` into a shared export of that file, do not copy it).

## 1. List my playlists

Used for the old account's list (scope `youtube.readonly`) and for names on the new account (scope `youtube`, R6 and R7).

- `GET playlists?part=snippet,status&mine=true&maxResults=50&pageToken=<token>`
- Cost: 1 unit per page.
- Fields used: `id`, `snippet.title`, `snippet.description`, `snippet.thumbnails.default.url` (optional), `status.privacyStatus`. `nextPageToken`. The number of videos comes from the saved video list, not from the playlist.
- Validation: response MUST have an `items` array. A kept item MUST have a string `id` and `title`. Other items are skipped.
- `mine=true` returns only playlists the user made. Watch Later, Liked videos, and saved playlists of other channels are not in it (FR-PL-006). No filter is needed.

## 2. List a playlist's videos

Old account only, during `listOld` (R1).

- `GET playlistItems?part=snippet,status&playlistId=<id>&maxResults=50&pageToken=<token>`
- Cost: 1 unit per page.
- Fields used: `snippet.resourceId.videoId`, `status.privacyStatus`. `nextPageToken`.
- Kept in old order. Entries with `privacyStatus` `private` or `privacyStatusUnspecified`, or with no string `videoId`, count as `dead` (R8).
- A read error for one playlist leaves that playlist out and adds `playlist` to `missing`, so Pick shows "Some items couldn't load" and the channels still move.

## 3. Make a playlist

New account.

- `POST playlists?part=snippet,status`
- Body: `{"snippet":{"title":"<name from R7>","description":"<description>"},"status":{"privacyStatus":"<privacy>"}}`
- Cost: 50 units.
- Used: `id` of the answer, saved as `work.copyId` at once.

## 4. Add a video

New account.

- `POST playlistItems?part=snippet`
- Body: `{"snippet":{"playlistId":"<copyId>","resourceId":{"kind":"youtube#video","videoId":"<id>"}}}`
- No `position`: each video goes at the end, so adding in old order keeps the order (spec Feasibility).
- Cost: 50 units.

## Error mapping

| HTTP / reason | Call | Result |
| --- | --- | --- |
| 200 | 3 | Save `copyId`, go on with videos |
| 200 | 4 | `done + 1`, save, next video |
| 403 `quotaExceeded`, `dailyLimitExceeded` | 1, 3, 4 | `later` at `nextQuotaReset` |
| 401 | any | Fresh token once, try again. Second 401: `auth` |
| 404 `channelNotFound` | 1, new account | `stop`: the new account has no channel. The row stays waiting (FR-PL-029) |
| 429, 5xx, network error | any | `retry` |
| 404 `playlistNotFound` | 4 | Copy deleted: reset `work`, make a new copy (once per `add`), start from the first video (FR-PL-019) |
| 403 `playlistContainsMaximumNumberOfVideos` | 4 | Skip all remaining videos, no more calls |
| Any other 4xx | 4 | Skip this video: `done + 1`, `skipped + 1` |
| Any other 4xx | 3 | `couldnt_move`, reason `YouTube didn't allow this playlist.` |

## Not used

No update or delete call on playlists or playlist items, on either account (FR-PL-013). No `position`, no `contentDetails.note`, no custom thumbnails (spec, YouTube section "Not copied"). No new scope, no new host (FR-PL-022).
