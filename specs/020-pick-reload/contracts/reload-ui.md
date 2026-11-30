# Contract: Reload on Pick (UI)

What the user sees and what assistive tech reads. Component tests check these rows. Texts live in `src/strings.ts`.

## Reload button (`src/ui/ReloadButton.tsx`, placed in `PickStep`'s tool row)

| Property | Value | Spec |
| --- | --- | --- |
| Shown when | Platform section is `automatic` and `state.oldAccount` is set | FR-RL-001 |
| Place | Same row as the search box, right side; wraps under it when it does not fit; above the list, outside the `FlatList` | FR-RL-002, FR-RL-031 |
| Icon and label (ready) | Ionicon `refresh` + "Reload" | FR-RL-002 |
| Icon and label (busy) | `ActivityIndicator` + "Reloading…" | FR-RL-026 |
| `accessibilityRole` | `button` | FR-RL-003 |
| `accessibilityLabel` | "Reload" (busy: "Reloading…") | FR-RL-003 |
| `accessibilityHint` | "Reads the list from your old account again." While a move runs: "Wait until the move ends." | FR-RL-003, FR-RL-006 |
| `accessibilityState.disabled` | `reloading \|\| moveState === 'moving' \|\| signingIn !== null` | FR-RL-006, FR-RL-007 |
| Size | `minHeight` and `minWidth` 48 | FR-RL-004 |
| Tap | Clears `reloadNote` and the notice, then `reloadOld(state, dispatch)` | FR-RL-005 |

No pull-to-refresh on the `FlatList` (no `refreshControl`, no `onRefresh`). No automatic reload on mount, focus, or timer (FR-RL-005).

## Controls locked while `reloading` (FR-RL-008)

| Control | Locked? |
| --- | --- |
| Move / Continue | Yes (`disabled`, `accessibilityState.disabled`) |
| Row checkbox (`ItemRow`) | Yes, through a new `disabled` prop |
| List "All" and section "All" | Yes |
| "Allow" buttons (new-account and old-account) | Yes |
| Search box | No |
| Section collapse | No |

## Messages

| When | Where | Text | Read by screen readers |
| --- | --- | --- | --- |
| Reload ended, full read | Bottom bar, success color | `reloaded(n, m)`: "Reloaded. 3 new, 1 gone." / "Reloaded. 3 new." / "Reloaded. 1 gone." / "Reloaded. Nothing changed." | Android: `accessibilityLiveRegion="polite"`. iOS: `AccessibilityInfo.announceForAccessibility`. |
| Some kinds or contents failed | Bottom bar, notice | "Some items couldn't load. The rest were reloaded." | Same |
| No internet | Notice | "No internet. Try again when you're online." (existing `strings.offline`) | Same |
| Platform limit | Notice | The driver's `limitReached` (spec 009) | Same |
| Sign-in or read failed | Notice | Existing `strings.signInFailed` | Same |
| Sign-in cancelled | None | — | — |
| Another account signed in | Notice | "This is not your old account. Sign in to it to reload." | Same |
| One-account platform, new account signed in | System alert before the sign-in | Title "You'll need to sign in to your new account again after this." Buttons "Go on", "Cancel" (cancel style). Android back or tap outside = Cancel. | Native alert |
| Device code sign-in waiting | Above the list, `SignInCodeBox` | The code, the platform's hint, Copy and Cancel (same as on From) | Code read digit by digit (existing `codeLabel`) |

The result line and the notice clear on the next Pick action: pick, All, Move, Reload, Allow, or a search edit. Collapsing or opening a section does not clear them.

## Bluesky "Allow" on a section that has rows (FR-RL-015)

| Property | Value |
| --- | --- |
| Shown on | Section headers of `needsOld` kinds that hold rows |
| Icon and label | Ionicon `key-outline` + "Allow" |
| `accessibilityLabel` | "Allow {heading}" (for example "Allow Mutes") |
| `accessibilityHint` | "Signs in to your old account to read these again." |
| Tap | `allowOld(state, dispatch, kind)`: sign-in for that kind, read, merge, result line |
| Locked | While `reloading`, while a move runs, while a sign-in waits |

## Layout (Principle VI, spec 010)

| Window | Behavior |
| --- | --- |
| Compact | Search and Reload on one row; at the largest font or 320 points the button wraps to its own line, full label kept |
| Medium, Expanded one pane | Same row in the centered column |
| Expanded two panes | In the Pick pane; From and To on the left are unchanged |
| Rotation, fold, resize during a reload | Nothing restarts; `PickStep` stays mounted and the reload runs outside React |
