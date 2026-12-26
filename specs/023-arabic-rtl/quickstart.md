# Arabic validation

## First experiment

Use a physical Android device and an iOS device or simulator. Use a local trial build with fake accounts, at least 20 mixed-script names, three selected items and a controllable delay on the second add. Start from the existing language and two-pane component test fixtures. No real account or API call is needed.

1. Use the isolated Magpie Test builds in the trial log. The regular app entry point does not load the trial. Record OS, width, text scale and native RTL configuration.
2. On Pick, type a mixed query, collapse a section and scroll. Flip direction twice. Repeat with an empty and filled username box. With the input mounted, use the trial language buttons. Check placeholder, text, focus, caret, selection, row order and bottom bar.
3. At 840 points or wider, check From and To on the right, Pick on the left and the separator between them. Rotate or resize back to one pane. Verify the same picks and drafts.
4. During the delayed second add, change direction. Verify one coherent redraw within one second. Release the request and check each of the three IDs was added exactly once. Verify no new sign-in or navigation.
5. Capture matching before and after screenshots using synthetic data. Check reading order with TalkBack and VoiceOver. Record pass or failure separately for each platform. Follow [the fallback decision](research.md#fallback-decision) only for reproduced failures.

## Before enabling Arabic

Run `npm run typecheck`, `npm run lint` and `npm test -- --runInBand`. Exercise the counts in FR-003, missing text, copied codes, pasted usernames and unchanged outbound names. Verify both review reports and the [owner checks](spec.md#checking-the-layout-without-reading-arabic).

Repeat on both platforms at 320, 599, 600, 839 and 840 points where available, with maximum text size and both orientations. Include first launch, all steps, Settings, dark mode, alerts, reminders and account switching. Compare all seven existing languages against their previous layouts.

Check safe-area insets and 48-point touch targets. On each screen use TalkBack and VoiceOver to check Arabic labels, traversal order, names and codes. In the integrated test build, switch through Settings and check drafts and picks on return. Verify the real FlowView preserves its keyed panes.

## After native registration, before release

Rebuild with `npx expo run:android --device` and `npx expo run:ios --device`. Check that per-app settings offer العربية. Change the phone locale in Auto while backgrounded and verify input and move continuity on return. Cold-start in Auto with Arabic, with an unsupported RTL language followed by English, and with a non-Arabic language first. Check manual Arabic on an English phone and manual English on an Arabic phone. Verify the first frame, per-app language setting, saved choice on reopen and reset after deletion.

## Trial log

On 2026-12-26 the owner reported that the offline trial worked on an iPhone 12 Pro Max. The separate Magpie Test app used a local sample driver, explicit root direction and a manual English/Arabic switch. Two component tests passed for switching during the held add with zero duplicates and preserving the query and username during a simulated width change. These are automated assertions. The owner did not report separate measurements for latency, input focus, two-pane layout or VoiceOver.

For the same offline trial, tap Move 3 channels, wait for Finish, switch to العربية, then tap Finish. Check for three simulated adds and zero duplicates. Use the person icon to enter a sample username, then change direction again. Rotate to a window at least 840 points wide for both panes. The English trial controls above the content stay fixed. This build does not exercise the production Settings or Auto paths.

The trial reuses the production move worker and copies of Pick, row and account components. Its test panel uses the shared width rules and substitutes for FlowView. It tests layout direction independently of the full navigation path.

For a rerun from the locally retained trial workspace, set `TRIAL_DIR` to its root and `DEVICE` to the selected device identifier. Use the trial artifacts only. Run these commands from the repository root with the temporary source directories restored from the trial workspace. The iOS plist has a separate display name and no sign-in URL schemes. The Android project has a separate application ID, no sign-in intent filter and its own bundle entry point.

```sh
(cd androidRtlTrial && NODE_ENV=production ./gradlew :app:assembleRelease -PreactNativeArchitectures=armeabi-v7a,arm64-v8a -Pandroid.enableMinifyInReleaseBuilds=false -Pandroid.enableShrinkResourcesInReleaseBuilds=false)
adb -s "$DEVICE" install -r androidRtlTrial/app/build/outputs/apk/release/app-release.apk
adb -s "$DEVICE" shell am start -W -n io.github.dodotechhub.magpie.rtltrial/io.github.dodotechhub.magpie.MainActivity
```

```sh
(cd ios && xcodebuild -workspace Magpie.xcworkspace -scheme Magpie -configuration Release -destination 'generic/platform=iOS' -allowProvisioningUpdates PRODUCT_BUNDLE_IDENTIFIER=io.github.dodotechhub.magpie.firstlaunch INFOPLIST_FILE="$TRIAL_DIR/Info.plist" ENTRY_FILE="$PWD/../rtlTrial/index.tsx" build)
xcrun devicectl device install app --device "$DEVICE" "$BUILT_PRODUCTS_DIR/Magpie.app"
xcrun devicectl device process launch --device "$DEVICE" io.github.dodotechhub.magpie.firstlaunch
```

Set `BUILT_PRODUCTS_DIR` to the Release-iphoneos output directory reported by Xcode. On 2026-12-26 the Android arm64 and 32-bit ARM trial APK built successfully with native RTL disabled. Signing and the separate package ID were verified. The same offline trial was installed and launched on the owner’s Pixel 8 Pro running Android 16 at 448 points wide with text scale 1.0. The owner reported that it worked. Neither physical trial supplied an exact duplicate count or separate focus, selection, latency, pane or screen-reader results. Zero duplicates was verified with the automated held-add test.

## Integrated test build on 2026-12-26

Separate signed Magpie Test builds for iOS and Android use the real first-launch screen, Home, Settings and flow with local sample drivers. The temporary entry point adds العربية for testing only. The sign-in buttons select synthetic accounts. The sample list has 20 mixed names and the second item takes 15 seconds to move. Use YouTube, sign in to both sample accounts, start the move and change language from the gear while it runs. Use sample text only for Bluesky. No platform sign-in or add request is needed.

On an Android 13 emulator, the Arabic selection survived a cold start. At 320 points, Home, Settings, From, To and Pick were checked with sample accounts. The search hint was clipped next to Reload. After giving it a full row, the complete hint was visible at font scales 1.0 and 1.3. At 840 points the account cards appeared on the right and Pick on the left. The unfinished move showed the old account on the right and the new account on the left. The simulated move finished with 12 items at 320 points and text scale 1.3. Accessibility and the remaining device combinations still need testing.

Two independent translation reviews verified Arabic plurals, punctuation, platform names and the meaning of deletion and agreement. The empty states now avoid narrowing the supported items to people or repositories. Video labels use the same term, and the company name GitHub, Inc. stays together inside its sentence. The deletion warning means “Everything the app saved on this phone will be deleted. This action cannot be undone.” The agreement means “By signing in, you agree to the YouTube Terms of Service and Magpie’s Privacy Policy.”

The owner reported that the integrated sample build worked after installation on the Pixel 8 Pro and iPhone 12 Pro Max. The owner confirmed that neither TalkBack nor VoiceOver had been tested. The sample build did not exercise system language registration for Arabic.

The automated checks cover first launch, locale ordering, reset, active moves, reminder times, mixed names, copying codes, submitting handles and creating playlists. The component tests simulate locale changes. Physical foreground changes, timing, cursor behaviour, VoiceOver, TalkBack, the complete screen matrix and the outstanding checks in spec 022 were still unverified at the end of the sample trial.

## Large text and native locale checks on 2026-12-26

A separate local test entry mounted the app’s Settings, Pick and To components with synthetic data. Compared screenshots in English, Vietnamese, Spanish, French, Portuguese, Hindi, Traditional Chinese and Arabic. Android 14 used a 320-point emulator window at scale 2.0. The iOS 17.5 simulator used a 320-point content area inside a 375-point window at the largest accessibility setting (3.57). Also checked the opening Arabic language screen on both platforms.

Before the fixes, large controls pushed the list off the iPhone screen. Long search hints were truncated on Android, and appearance choices split words across several lines. After the fixes, the sample list and Move action were visible together, the full search hint fit, and the appearance choices stacked. The native iOS text fitting still clipped Arabic at the largest setting, so right-to-left tab labels and the narrow right-to-left Move label use a maximum multiplier of 1.6. The spoken labels keep their full text. Scrollable screens can still wrap long headings across lines.

With Auto selected, the Android emulator switched the per-app locale in the background between Vietnamese, Arabic, Hebrew and English. The process ID stayed the same and Pick returned with the six sample items selected. Arabic used RTL and Hebrew fell back to English LTR. Launching the iOS simulator with Vietnamese, French, Arabic and Hebrew language arguments gave the expected display languages and directions. These overrides test locale resolution independently of the public system picker.

A clean local Expo prebuild generated matching seven-language native lists, disabled phone-driven RTL and included Android locale and layout direction changes. The local native projects were brought into sync.

The owner’s earlier test preceded the large-text fixes. After the fixes, signed Magpie Test updates with the same sample accounts were installed and launched on the Pixel 8 Pro and iPhone 12 Pro Max. Those builds offered Arabic only in the test app’s language picker. TalkBack, VoiceOver and the remaining physical device checks are still open.

## Draft registration on 2026-12-26

The owner skipped manual TalkBack and VoiceOver testing. Neither has a pass result. The draft branch registers Arabic in the normal entry point so both native builds can be checked before merge. The separate sample installations on the phones were unchanged.

A clean Expo prebuild generated the same eight locales for both platforms. Typecheck, lint and 1,094 tests in 82 suites passed, excluding the unrelated checkout under `.claude/worktrees`. First-launch tests now save Arabic and reopen the app using the real language list.

On the Android 14 emulator at 320 points and text scale 2.0, a cold start with Arabic showed the RTL language picker. After selecting Auto, background changes from Arabic to Vietnamese and back moved Settings between the left and right edges in the same process. Android Settings listed all eight languages under All languages. Selecting Arabic and Egypt set `ar-EG`. A cold restart reopened Home in Arabic with Settings on the left.

The iOS 17.5 simulator build declared all eight locales. Cold starts with AppleLanguages overrides showed Arabic with mirrored rows and chevrons, English for Hebrew and Vietnamese for Vietnamese. These checks did not exercise the iOS Settings picker or a physical foreground change. The remaining physical checks in both specs are open.

## Native picker follow-up on 2026-12-26

Used isolated virtual devices for the owner's requested switch and restart checks. With Magpie in Auto, the Android 14 emulator and iOS 17.5 iPhone 15 simulator both listed all eight languages in the system app settings. Selecting Arabic moved the Settings button to the left and changed its label to الإعدادات. Returning to English restored Settings on the right. Both choices persisted after terminating and reopening Magpie on both platforms. No physical phone settings changed.

One separate Android command-line check switched to English and immediately resumed a warm activity that still showed Arabic. A cold start showed English. Repeating the rapid switches in both directions passed, as did switching through Android Settings. The cause of the first result is unknown. These checks do not establish screen-reader behaviour.
