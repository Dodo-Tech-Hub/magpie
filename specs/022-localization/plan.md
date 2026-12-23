# Implementation Plan: App Languages

**Branch**: `feature/localization` | **Date**: 2026-12-23 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/022-localization/spec.md`

## Summary

Move every text into `src/strings/`, with one file per language, and let screens read the current language through a hook. Save row reasons as codes instead of English sentences. Then add Vietnamese, a Language choice in Settings, and reminders that follow the language.

| Piece | What | Research |
| --- | --- | --- |
| Texts | One TypeScript file per language, checked by the compiler, no text library | R1 |
| Reading texts | `useTexts()` in components, `texts()` elsewhere | R2, R3 |
| Phone languages | `expo-localization` and its config plugin | R4 |
| Choice | Saved in `setting`; load and save logic shared with the theme | R5 |
| Row reasons | Codes in the existing `reason` column | R6 |
| Messages | Cleared on a change | R7 |
| Reminders | Planned again with the same identifier and time | R8 |
| Checks | Compiler and a trial language | R10 |

## Needs the project owner's approval

1. **Two pull requests** (R11). The first is a restructure with no visible change. The constitution requires approval for it before work starts.
2. **Constitution change**, 1.9.0 to 1.10.0. Principle IV names `src/strings.ts` as the home of user-facing text. Proposed wording: "user-facing text in `src/strings/`, one file per language, with every text in every supported language". It goes in the first pull request.
3. **New dependency**: `expo-localization`. It is an Expo SDK module, which the constitution prefers.

## Technical Context

**Language/Version**: TypeScript (strict), React Native 0.88 via Expo SDK 58

**Primary Dependencies**: `expo-localization` ~58.0.5 added

**Storage**: `expo-sqlite`, no schema change ([data-model.md](data-model.md))

**Testing**: Jest with `jest-expo` and React Native Testing Library. `expo-localization` is mocked at the boundary. See [quickstart.md](quickstart.md).

**Target Platform**: Android first, iOS

**Project Type**: Mobile app (single Expo project, no backend)

**Performance Goals**: SC-002: the whole app changes within 1 second

**Constraints**: Works offline, no new host, permission, or data collection (FR-022)

**Scale/Scope**: 2 languages, about 150 texts. About 20 components, 3 drivers, and 2 API files edited.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Checked against `.specify/memory/constitution.md` v1.9.0.

| Principle / rule | How the plan complies | Status |
| --- | --- | --- |
| I. Simple UX | No new screen or dialog. Three choices shown inline. Icon and label on the section. Vietnamese follows the same simple-words rule and is reviewed by a fluent speaker. | Pass |
| II. Tests | Unit and component tests for each behavior in [quickstart.md](quickstart.md). Mocks only at the boundary. | Pass |
| III. Security | No scope, token, host, permission, or logging change. The saved choice and saved reasons are checked when read. | Pass |
| III.11 Dependencies | One Expo SDK module. Lockfile committed. | Pass |
| IV. One home per thing | `src/strings/` replaces `src/strings.ts`, the home the constitution names today. | Needs the amendment |
| IV. Reuse first | `useSavedChoice` and `ChoiceRow` serve both Look and Language. | Pass |
| IV. Simplest first | No text library, no schema change. | Pass |
| IV. Restructure first | The restructure is its own pull request, done and tested first. | Needs approval |
| V. Platform rules | No platform call changes. | Pass |
| VI. Adaptive layout | The choices wrap. Tests cover Compact, Medium, and 320-point widths with large text. | Pass |

**Post-design re-check**: same result. The two open items are the owner's decisions above.

## Project Structure

### Documentation (this feature)

```text
specs/022-localization/
├── spec.md
├── plan.md               # this file
├── research.md           # R1 to R11
├── data-model.md         # saved choice, reason codes, state changes
├── quickstart.md         # tests and device checks
├── contracts/texts.md    # text module, language files, Settings block, word list
├── checklists/requirements.md
└── tasks.md              # next step: speckit-tasks
```

### Source Code (repository root)

```text
src/
├── strings/                     # replaces strings.ts
│   ├── index.ts                 # LANGUAGES, texts(), useTexts(), setLanguage(), fallback
│   ├── en.ts                    # UK English, defines Texts
│   ├── vi.ts                    # Vietnamese (second PR)
│   ├── reason.ts                # reason codes: save, read, and turn into text
│   └── LanguageProvider.tsx     # choice, phone languages, current language (second PR)
├── store/useSavedChoice.ts      # new: load, save, reset; used by theme and language (second PR)
├── theme/theme.tsx              # edit: uses useSavedChoice (second PR)
├── state/
│   ├── AppState.tsx             # edit: showHint, languageChanged
│   ├── flows.ts, reloadFlow.ts  # edit: texts()
│   └── refreshReminders.ts      # new (second PR)
├── platforms/                   # edit: words and headings as getters, reasons as codes
├── api/github.ts, bluesky.ts    # edit: reasons as codes, paused notices from texts()
├── move/mover.ts                # edit: saves reason codes
├── reminders/reminder.ts        # edit: texts(), list planned reminders
└── ui/
    ├── ChoiceRow.tsx            # new: inline choice from SettingsView (second PR)
    ├── SettingsView.tsx         # edit: Language block
    └── other components         # edit: useTexts()
app.config.ts                    # edit: expo-localization plugin (second PR)
```

**Structure Decision**: the existing single Expo project. `src/strings/` is the only new folder. It replaces the file of the same name, so imports from `@/strings` keep their path.

## Known limits

- Rows saved before this feature keep their English reasons until they expire after 30 days (spec, Edge Cases).
- Opening Settings already clears the search text and a typed username, because the flow leaves the screen. The language change does not cause this, but FR-017 can be read to include it. The plan does not change it.
- A language also needs its code in `app.config.ts` for the phone's own per-app setting. A test guards it ([contracts/texts.md](contracts/texts.md)).
- A phone's screen reader may read Vietnamese with an English voice when the app and the phone use different languages.

## Complexity Tracking

No violations, once the owner approves the items above.
