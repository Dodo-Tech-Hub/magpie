---

description: "Task list for App Languages"
---

# Tasks: App Languages

**Input**: Design documents from `specs/022-localization/` (plan.md, spec.md, research.md R1 to R11, data-model.md, contracts/texts.md, quickstart.md)

**Tests**: Required by the constitution (Principle II). In phases 3 to 6, write the tests of a phase first and see them fail. `expo-localization`, notifications, network, and sign-in are mocked at the boundary.

**Organization**: Each pull request below is reviewed and merged on its own.

| Pull request | Branch | Phases |
| --- | --- | --- |
| A. Text structure, no visible change | `chore/text-structure` | 1, 2 |
| B. Vietnamese and the Language setting | `feature/vietnamese` | 3 to 6 |
| C to G. One more language each | `feature/language-<code>` | 7 |

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 to US3. Setup, foundational, and later phases have no label
- Paths are from the repository root

## Phase 1: Setup (pull request A)

- [x] T001 Run `npm run typecheck`, `npm run lint`, and `npm test` before any code change. Write down the test count. (965 tests passed.)
- [x] T002 Set the `**Status**:` line in `specs/022-localization/spec.md` to `In progress`.
- [x] T003 Amend `.specify/memory/constitution.md` to 1.10.0, in its own commit: user-facing text lives in `src/strings/`, one file per language, with every text in every supported language. The project owner approves it by merging pull request A.

## Phase 2: Foundational, text structure (pull request A)

**Purpose**: Every text is read when it is shown, from one object per language. The app looks and works as before.

- [x] T004 Create `src/strings/en.ts` with every text of `src/strings.ts` and those listed in research R9, plus the spoken step states in `src/ui/TopBar.tsx`. Joined labels and the agreement line become whole sentences (contracts/texts.md). Delete `src/strings.ts`.
- [x] T005 Create `src/strings/index.ts` with `Texts`, `LANGUAGES`, `texts()`, `useTexts()`, and `setLanguage()`, with the UK English fallback (research R2).
- [x] T006 Create `src/strings/reason.ts` and `tests/unit/reason.test.ts`: every key of data-model.md, two reasons joined, an old sentence unchanged, damaged values skipped.
- [x] T007 Change `Outcome.reason` to a list of reasons in `src/platforms/driver.ts`, `src/api/github.ts`, `src/api/bluesky.ts`, the drivers, and `src/platforms/youtubePlaylist.ts`. Save them in `src/move/mover.ts`. Show them in `src/ui/ItemRow.tsx`.
- [x] T008 Make `words` and `heading` getters in the three drivers (research R3). Make `tests/components/patchDriver.ts` copy property descriptors.
- [x] T009 Use `texts()` in `src/state/flows.ts`, `src/state/reloadFlow.ts`, and `src/reminders/reminder.ts`. Change `signInCode.hint` to `showHint`.
- [x] T010 Use `useTexts()` in every component in `src/ui/` that shows text. No text is read when a module loads.
- [x] T011 Update the unit tests that check a reason value. Component tests keep their English texts unchanged: they prove that nothing visible changed.
- [x] T012 Add `tests/components/noHardCodedText.test.tsx` (research R10): in a trial language, no visible text or spoken label is hard-coded, and a change of language redraws the open screen.
- [x] T013 Run typecheck, lint, and all tests. (982 tests passed.)

**Checkpoint**: pull request A is ready for review.

## Phase 3: User Story 1, use the app in Vietnamese (P1)

**Goal**: On a phone in Vietnamese, the whole app is in Vietnamese.

**Independent Test**: Quickstart device check 1.

- [X] T014 [US1] Install `expo-localization` with `npx expo install`. Add its plugin to `app.config.ts` with `supportedLocales: ['en', 'vi']` and `supportsRTL: false`. Add `tests/mocks/expoLocalization.ts` and register it in `jest.setup.ts`.
- [X] T015 [P] [US1] Write `tests/unit/strings.test.ts`: every row of the FR-011 table, regions, Traditional and Simplified Chinese phones, plural forms for 0, 1, and 2, the fallback, and `supportedLocales` equal to `LANGUAGES`.
- [X] T016 [US1] Write `src/strings/vi.ts` from the word list in contracts/texts.md, and add it to `LANGUAGES`.
- [X] T017 [US1] Create `src/strings/LanguageProvider.tsx` and use it in `App.tsx`. In this phase it follows the phone only.
- [X] T018 [US1] The project owner approved `src/strings/vi.ts`, including the earlier edits, on 2026-12-26 (FR-004).

## Phase 4: User Story 2, pick a language by hand (P2)

**Goal**: The Language list in Settings changes the app at once and is remembered.

**Independent Test**: Quickstart device check 2.

- [X] T019 [P] [US2] Write `tests/components/language.test.tsx` as listed in quickstart.md, apart from the running move.
- [X] T020 [US2] Move the load, save, and reset logic of `src/theme/theme.tsx` to `src/store/useSavedChoice.ts` and use it there. The theme tests pass unchanged.
- [X] T021 [US2] Use `useSavedChoice` in `LanguageProvider`. Draw nothing until the choice is read (FR-012).
- [X] T022 [US2] Create `src/ui/LanguagePicker.tsx` and add it to `src/ui/SettingsView.tsx` below Look. "Delete all my data" resets it (FR-014).

## Phase 5: User Story 3, change language during a move (P2)

**Goal**: A change never disturbs a move, saved rows, or reminders.

**Independent Test**: Quickstart device checks 3 and 6.

- [X] T023 [P] [US3] Extend `tests/components/language.test.tsx`: a running move goes on, each item is added once, and rows show the new language.
- [X] T024 [P] [US3] Write `tests/unit/refreshReminders.test.ts` as listed in quickstart.md.
- [X] T025 [US3] Add the `languageChanged` action to `src/state/AppState.tsx` (research R7).
- [X] T026 [US3] Create `src/state/refreshReminders.ts` and run it at app start and after each change (research R8).

## Phase 6: Finish pull request B

- [X] T027 Run typecheck, lint, and all tests.
- [ ] T028 Make a new native build and run the device checks in quickstart.md on Android, then on iOS.

## Phase 7: More languages, one pull request each

Each task: write `src/strings/<code>.ts`, have two independent AI agents from different providers review it, ask for a translation back to English of the delete and agreement texts for the project owner, fix the findings, then add the language to `LANGUAGES` and to `supportedLocales`.

- [X] T029 [P] Spanish, `es`
- [X] T030 [P] French, `fr`
- [X] T031 [P] Brazilian Portuguese, `pt`
- [X] T032 [P] Hindi, `hi`
- [X] T033 [P] Traditional Chinese, `zh-Hant`, with Taiwan wording

## Dependencies

- Phase 2 blocks everything after it. Phase 3 blocks phases 4 and 5. Phase 5 needs the setting from phase 4.
- Phase 7 needs pull request B. Its tasks do not depend on each other, but each adds a line to the same two lists, so they merge one at a time.
- The Arabic feature has its own spec and starts after pull request B.
