# Quickstart: App Languages

How to prove the feature works. The design is in [data-model.md](data-model.md) and [contracts/texts.md](contracts/texts.md).

## Prerequisites

- `npm ci`, then a new local native build (`npx expo run:android`). The feature adds a native module, so an old build does not work.
- Test accounts, as for each platform today.

## Native language lists

After changing the language list in `app.config.ts`, run `npx expo prebuild --no-install` before building existing native projects. Check that `android/app/src/main/res/xml/locales_config.xml` and `CFBundleLocalizations` in `ios/Magpie/Info.plist` match the app list. On Android, verify that the main activity handles `locale|layoutDirection` in `android:configChanges`. The in-app picker can work even while the phone's language settings still use an earlier list.

## Automated checks

```sh
npm run typecheck
npm run lint
npm test
```

| Test | Proves |
| --- | --- |
| Existing component tests | English texts are the same after the restructure. |
| `tests/unit/strings.test.ts` (new) | Which language shows, for every row of the FR-011 table and for unknown saved values; Traditional and Simplified Chinese phones; singular and plural in every language, with 0, 1, and 2; a missing text falls back to English; `supportedLocales` matches `LANGUAGES`. |
| `tests/unit/reason.test.ts` (new) | Each reason in every language; two reasons joined; old sentences unchanged; damaged values skipped. |
| `tests/unit/refreshReminders.test.ts` (new) | Same identifier and time, new text; gone or past progresses skipped; nothing planned that was not planned before. |
| `tests/components/language.test.tsx` (new) | Auto by default; change by hand redraws at once; kept after reopening; phone change ignored after a choice by hand and followed in Auto; Delete all goes back to Auto; a running move continues and adds each item once; Compact, Medium, and 320-point widths with large text. |
| `tests/components/noHardCodedText.test.tsx` (new) | In a trial language, no visible text or spoken label is hard-coded (research R10, SC-007). |

## Device checks

Run on Android, then on iOS.

1. **Phone in Vietnamese**: install fresh. The first screen is in Vietnamese. Complete a small move on each ready platform and look for English sentences.
2. **Change by hand**: phone in English, open the Language list in Settings and tap Tiếng Việt. The app changes at once. Close and reopen it: no flash of English.
3. **During a move**: start a move of a few items and change the language. The move ends once, and rows and reasons are in the new language.
4. **Phone language, Android**: in Auto, open Pick, leave the app open, change the phone's language, and come back. The app is in the new language and still on Pick with the same picks.
5. **Per-app language**: the phone's settings for Magpie list every offered language. In Auto, the app follows that setting.
6. **Reminder**: reach a limit, allow the reminder, change the language, and wait. One reminder arrives, at the planned time, in the new language.
7. **Screen reader**: phone in Vietnamese with TalkBack or VoiceOver. Every control is read in Vietnamese.
8. **Layout**: smallest window and largest text. No control in Settings, Pick, or To is cut off. Repeat for each language: French and Portuguese have long labels, and Hindi letters are taller.

Restore the phone's language and text size after the checks.

## Before release

Each language file is reviewed before it is added to `LANGUAGES` (FR-004). The project owner completes a move in Vietnamese (SC-006).
