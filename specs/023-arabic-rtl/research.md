# Direction decisions

## Live change first

The current store exposes text through `useSyncExternalStore`. Use one stable snapshot for text and direction so two updates cannot disagree. Keep the same component tree. Reversing arrays changes reading order and keys, while changing a root key discards local state. Neither is needed for a direction trial.

Keep Expo's existing `supportsRTL: false` for the first experiment to prevent phone-driven mirroring. Test explicit `direction` on the app content independently of native defaults. If ignored, try a local rebuild with native support enabled and explicit direction in both modes. Check a left-to-right app on a right-to-left phone for double mirroring. Record which configuration works. Do not infer native behaviour from a Jest style assertion.

## Trial decision on 2026-12-26

Proceed with live switching in the integrated test build. The owner reported successful offline trials on an iPhone 12 Pro Max and a Pixel 8 Pro. Keep native phone-driven mirroring disabled and set direction on the first-launch and main content roots. Let native text inherit the starting edge. Forcing a right-aligned paragraph in an RTL container would reverse alignment again. Android and iOS inputs need separate native checks. The draft branch registers Arabic in both lists to exercise native language selection. Keep release approval separate from these [device checks](quickstart.md#trial-log). The owner skipped manual TalkBack and VoiceOver checks. Both remain unverified.

## Evidence from the current code

| Site | Consequence |
| --- | --- |
| `App.tsx` renders first launch outside Screen | Put direction above both paths, inside safe-area boundaries. |
| Settings replaces the flow in Screen | Check typed values after opening Settings as well as changing Auto. Lift lost draft values only as far as the stable flow owner. Clear them on account change and reset. |
| `PlatformCard` uses physical right and `FlowView` uses borderRightWidth | Trial logical end and borderEndWidth. Inspect the info button and separator after each flip. |
| `AccountCard` and `PickStep` own native inputs | Test placeholder, cursor, keyboard, mixed input and selection independently. |
| `SignInCodeBox` spaces code glyphs | Keep spacing confined to the Latin code. Copy its raw value. |

## Fallback decision

A reproducible native failure after local fixes triggers spec decision 3. Record device, OS, configuration, failing screen and evidence. Stop the live rollout. Amend the plan and acceptance criteria for a deferred restart before implementing it. Hold both text and direction until the worker finishes, show the short waiting notice, and restore step, picks and drafts without persisting credentials. If safe restoration or restart cannot be demonstrated, keep Arabic disabled. A missing device is not a failed trial.

## Text order

Use Unicode isolates at display boundaries. Prefer language-specific complete sentences to concatenated fragments. Do not reverse strings. Test native rendering of mixed punctuation and screen-reader output separately. Use an explicit Arabic integer rule to keep count selection independent of device locale and digit preferences.
