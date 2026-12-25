# Arabic validation

## First experiment

Use a physical Android device and an iOS device or simulator. Use a local trial build with fake accounts, at least 20 mixed-script names, three selected items and a controllable delay on the second add. Start from the existing language and two-pane component test fixtures. No real account or API call is needed.

1. Run `npx expo run:android --device` and `npx expo run:ios --device` locally. Select the intended device. Record OS, width, text scale and native RTL configuration.
2. On Pick, type a mixed query, collapse a section and scroll. Flip direction twice. Repeat with an empty and filled username box. Through Settings, verify draft restoration, picks, row order and bottom bar after returning. With the input mounted, trigger an Auto locale change and check the placeholder, text, focus, caret and selection. Repeat after backgrounding.
3. At 840 points or wider, check From and To on the right, Pick on the left and the separator between them. Rotate or resize back to one pane. Verify the same picks and drafts.
4. During the delayed second add, change direction. Verify one coherent redraw within one second. Release the request and check each of the three IDs was added exactly once. Verify no new sign-in or navigation.
5. Capture matching before and after screenshots using synthetic data. Check reading order with TalkBack and VoiceOver. Record pass or failure separately for each platform. Follow [the fallback decision](research.md#fallback-decision) only for reproduced failures.

## Before enabling Arabic

Run `npm run typecheck`, `npm run lint` and `npm test -- --runInBand`. Exercise the counts in FR-003, missing text, copied codes, pasted usernames and unchanged outbound names. Verify both review reports and the [owner checks](spec.md#checking-the-layout-without-reading-arabic).

Repeat on both platforms at 320, 599, 600, 839 and 840 points where available, with maximum text size and both orientations. Include first launch, all steps, Settings, dark mode, alerts, reminders and account switching. Compare all seven existing languages against their previous layouts.

Cold-start in Auto with Arabic, with an unsupported RTL language followed by English, and with a non-Arabic language first. Check manual Arabic on an English phone and manual English on an Arabic phone. Verify the first frame, per-app language setting, saved choice on reopen and reset after deletion.
