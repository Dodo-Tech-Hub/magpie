# Quickstart: Reload the Pick List

How to prove the feature works. The design is in [data-model.md](data-model.md), [contracts/platform-driver-changes.md](contracts/platform-driver-changes.md), and [contracts/reload-ui.md](contracts/reload-ui.md).

## Prerequisites

- Node and the project dependencies (`npm ci`).
- For device checks: a local Android build (`npx expo run:android`) with the OAuth client IDs in the local `.env`, as for each platform today. No new value is needed.
- Test accounts as for specs 001, 008, 013, and 019: a Google old and new test account (old one with a few channels and 2 playlists), a GitHub old and new account, a Bluesky old and new account (old one with a few mutes).

## Automated checks

```sh
npm run typecheck
npm run lint
npm test
```

All must pass. Tests mock `fetch`, Google sign-in, and secure store at the boundary (Principle II). Expected new or extended tests:

| Test | Proves |
| --- | --- |
| `tests/unit/progressStore.test.ts` (extend) | `mergeItems`: every row of the Merge rules table; names and pictures update; `data` replaced only before moving starts; half-done row keeps `work` and `data`; `partial` keeps `data` and skips inserts; uncovered kinds untouched; counts; a thrown statement rolls everything back (SC-005); deleted progress writes nothing. |
| `tests/unit/reloadFlow.test.ts` | Read with no sign-in when `canAct('old')`; sign-in when not; other account refused and signed out; cancel shows nothing; `missing` and `partial` give the partial notice; failure keeps the list; second call while running does nothing; one-account warning: Cancel changes nothing, Go on signs the new account out and sets `expectedNew`; new rows checked against the new account when it can act. |
| `tests/unit/youtubeDriver.test.ts` (extend) | A playlist whose videos fail is returned in `partial`; `playlist` is missing only when the playlist list fails. |
| `tests/unit/appState.test.ts` (extend) | `setReloading`, `setReloadNote`; `setStep`, `startFlow`, `setOld` clear the note. |
| `tests/components/pickReload.test.tsx` | Button label, hint, role, size; busy label; controls locked while reloading; search and collapse still work; result lines; disabled with "Wait until the move ends." during a move; enabled after a limit pause; empty list keeps Moved rows; no pull-to-refresh; Compact (360) and Medium (700) widths and a 320-point window at large font (Principle VI). |
| `tests/components/youtubePlaylists.test.tsx` (extend) | Reload keeps a half-copied playlist's "10 of 30 videos" and its pick; an unstarted playlist shows the new count. |
| `tests/components/githubPick.test.tsx` (extend) | Reload shows the device code on Pick with Copy and Cancel; token dropped after the read. |
| `tests/components/blueskyMutesFeeds.test.tsx` (extend) | Reload opens no sign-in and keeps mute rows; "Allow" on Mutes with rows reloads only mutes and shows the result line. |
| Existing tests | Unchanged and passing: first sign-in, Allow, and move behave as before. |

## Device checks

Run each on Android. Repeat on iOS when an iOS build is made; the only differences are listed in the spec's "Android and iOS" table.

1. **New and gone** (User Story 1): load Pick on GitHub. In the browser, star 2 repositories and unstar 1 unmoved one. Tap Reload, enter the code. Pick shows the 2 new rows picked, the unstarred row is gone, other picks unchanged, and "Reloaded. 2 new, 1 gone." shows. TalkBack reads it.
2. **Saved progress safe** (User Story 2): on YouTube, start a move with a playlist of about 30 videos and stop it with airplane mode partway. Turn the network on. In the YouTube app on the old account, add a video to that playlist and unsubscribe from one Moved channel. Tap Reload and accept the warning. The playlist still shows "x of 30 videos", the Moved channel stays Moved. Sign in to the new account again on To, tap Continue: the copy goes on in the same playlist with the saved videos only.
3. **States** (User Story 3): tap Reload with airplane mode on: "No internet. Try again when you're online." and the list is unchanged. With the network back, a reload shows "Reloading…" with a spinner and locked checkboxes while it runs.
4. **Sign-in only when needed** (User Story 4): on GitHub, at the code step sign in to a different account: "This is not your old account. Sign in to it to reload." and the list is unchanged. On Bluesky, Reload opens no browser; mute rows stay; "Allow" on Mutes opens the sign-in and reloads only mutes.
5. **No reload during a move** (User Story 5): start a move. Reload is dimmed and TalkBack reads "Wait until the move ends."
6. **Speed** (SC-006): with an old account of about 500 items and no sign-in needed (YouTube with the old account signed in), time from tap to result line on Wi-Fi. Under 10 seconds.
7. **Layout**: rotate the phone and set the largest font during a reload; the reload finishes once and the button label wraps instead of being cut.
