# Research: App Languages

Checked on 2026-12-23 against the code on `main` and the source of `expo-localization` 58.0.5 (the version for SDK 58). Nothing has been run on a device yet; [quickstart.md](quickstart.md) lists what must be.

## R1. Text library or plain TypeScript

**Decision**: No text library. Each language is one TypeScript file in `src/strings/` that exports a `Texts` object. UK English defines the type (`export type Texts = typeof en`), and Vietnamese must match it.

**Rationale**: `src/strings.ts` already holds texts as constants and functions such as `continueLeft(n)`. Functions give each language its own word order and plurals (FR-006) with no message format to learn. The compiler reports a missing or misspelled text (FR-008) in `npm run typecheck`, which is already a merge gate.

**Alternatives considered**: `i18next` or `i18n-js`: a new dependency, string keys, and a second way to write texts, for about 150 texts. It becomes worth another look if outside translators edit the texts in a translation service. `Intl.PluralRules`: not needed, because no planned language has more than two forms here.

**Plural forms**: English and Spanish use the singular for 1. French, Brazilian Portuguese, and Hindi use it for 0 and 1. Vietnamese and Chinese have one form. Each language file holds its own rule.

## R2. How screens and other code get the text

**Decision**: `src/strings/index.ts` keeps the current language in one small module store. Screens call `useTexts()`, which uses React's `useSyncExternalStore`. Code outside React (flows, drivers, reminders) calls `texts()` at the moment it needs a text.

**Rationale**: FR-016 needs every screen to redraw at once. The hook redraws each component that shows text, including the memoized `ItemRow`. Flows and drivers are not components, so a React context alone cannot serve them.

Texts are now read once, when a module loads. These places would freeze the first language and must read at draw time instead: `STEPS` in `TopBar.tsx`, `CHOICES` in `SettingsView.tsx`, `TAGS` in `ItemRow.tsx`, `words` and `kinds[].heading` of the three drivers, and `REFUSED` in `youtubePlaylist.ts`.

**Alternatives considered**: Remount the whole app with a `key` on change: loses the search text, open sections, and scroll position, against FR-017. Re-assign an exported `strings` variable: works for reads but redraws nothing.

## R3. Driver words

**Decision**: `Driver.words` and `Kind.heading` keep their names and types, and become getters that read `texts()`. The screen that shows them calls `useTexts()`, so it redraws.

**Rationale**: The driver contract and `wordsFor()` do not change. The test helper `patchDriver` copies a driver by value and then assigns it back, which fails on a getter, so it must copy property descriptors.

## R4. The phone's languages

**Decision**: Add `expo-localization` (Expo SDK module). Use `useLocales()` and take the first entry whose `languageCode` is supported. Match on the language part only, so `en-US` gives UK English and `pt-PT` gives Brazilian Portuguese. Chinese also needs the script `Hant`, or no script and the region `TW`, `HK`, or `MO`, because Android may leave the script empty.

**Rationale**: FR-011 needs the ordered list. React Native and `Intl` give one language only. The source shows the list comes from `LocaleListCompat.getDefault()` on Android and `Locale.preferredLanguages` on iOS, and the hook updates when it changes.

**Native settings**: The library's config plugin adds `locale|layoutDirection` to the activity's `configChanges`, which the current manifest does not have. Without it, Android recreates the activity when the phone's language changes, which risks losing the open step. The plugin's `supportedLocales` lists the offered languages, starting with `['en', 'vi']`, in the phone's own per-app language setting on both platforms. `supportsRTL: false` keeps English text from showing in a mirrored layout on a phone set to a right-to-left language, until a right-to-left language is supported. The plugin also limits Android's packaged library texts to these languages.

The native projects must be rebuilt, because this is a native module.

## R5. Saving the choice, and no flash

**Decision**: Save under the key `languageChoice` in the existing `setting` table. Unknown values mean Auto. The app draws nothing until the choice is read, as the theme does.

**Rationale**: `deleteAll()` already clears `setting` (FR-014). The theme has the same load, save, and reset logic, so it moves to one shared hook, `src/store/useSavedChoice.ts`, used by both (constitution IV, Reuse first). 

**The list in Settings**: With 8 choices the constitution asks for a dropdown. `LanguagePicker` is one row that opens a radio list in place, built from React Native parts. It needs no dialog and no dependency. It has no search box, because 8 rows are quick to scan. Look keeps its inline choice.

## R6. Reasons on saved rows

**Decision**: The `reason` column stores a code and its values as JSON, for example `[{"key":"leftOut","n":3}]`, instead of a finished sentence. `ItemRow` turns it into text when it draws. A value that is not in this form is an older sentence and is shown as it is. No schema change.

**Rationale**: FR-018. A finished sentence cannot change language. A playlist row can have two reasons ("Moved as Music (2) · 3 videos couldn't be added"), so the value is a list. Details: [data-model.md](data-model.md).

**Alternatives considered**: Match old English sentences and translate them: the spec allows those rows to stay in English, and they expire after 30 days.

## R7. Messages on screen when the language changes

**Decision**: Clear `notice` and `reloadNote` when the language changes. The sign-in code box stores whether to show its hint, not the hint's text, so it changes language and stays.

**Rationale**: The spec allows a message to be cleared. A cleared notice does not lose work: the move state still shows, and Continue shows the message again when the problem is still there.

**Known limit**: A native dialog that is open while the phone's language changes keeps its old text until it is closed. Settings cannot be reached while a dialog is open, so a change by hand is not affected.

## R8. Reminders

**Decision**: A new function, `refreshReminders()`, runs at app start and after each language change. It reads the reminders still planned on the phone. For each one it looks up the progress and plans it again with the same identifier, the progress's saved `resume_at`, and the text in the current language. It skips a progress that is gone or whose time has passed.

**Rationale**: FR-019. The identifier is `progress-<id>`, and planning with a used identifier replaces the old reminder, so none is doubled. The time comes from the database because phones return a planned time in different forms. Running at start covers a phone language that changed while the app was closed.

**Alternatives considered**: Cancel and plan again: a stop between the two would lose the reminder.

## R9. Texts outside `src/strings.ts`

A search found user-facing English in these places. All move to the language files.

| File | Texts |
| --- | --- |
| `src/api/github.ts`, `src/platforms/githubDriver.ts` | Refused, deleted or private, list not made, paused, "left out" |
| `src/api/bluesky.ts`, `src/platforms/blueskyDriver.ts` | Refused, deleted, no access, paused, "left out" |
| The three drivers | Section headings: Channels, Playlists, Stars, Lists, Gists, People, Blocked, Mutes, Feeds |
| `AccountCard`, `PickStep`, `FromStep` | Spoken labels joined from two parts, such as "Allow" plus a heading |
| `TopBar` | The state of a step that a screen reader says: current, done, locked, not started |
| `AccountCard` | The agreement sentence, built from fixed fragments that only fit English word order |

Platform names, "Magpie", and web addresses are not translated. They become constants outside the language files, so a translator cannot change them.

## R10. How a missed text is found

**Decision**: Two checks. The compiler finds a text missing from a language. A component test runs the app in a trial language whose every text is wrapped in marks, walks through each step and Settings, and fails on any visible text or spoken label without marks, apart from names.

**Rationale**: The compiler cannot see an English sentence typed straight into a screen. The trial language finds those, and it also proves SC-007.

## R11. Order of work

**Decision**: Two pull requests. The first moves the texts and reasons into the new structure, in English only, with no visible change. The second adds Vietnamese, the setting, and reminders. After that, each language is its own small pull request, merged when its review is done.

**Rationale**: About 20 components and all three drivers change how they read text. The constitution (IV, "Restructure instead of forcing it") asks for such a restructure to be approved by the owner, done, and tested before the feature. The existing component tests check the English texts, so they prove that the first one changes nothing.
