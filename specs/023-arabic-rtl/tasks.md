# Tasks: Arabic and right-to-left layout

Use [the plan](plan.md), [presentation contract](contracts/direction.md) and [device checks](quickstart.md). A checked trial task records only the evidence in the [trial log](quickstart.md#trial-log).

## Phase 1. Trial setup

- [X] T001 Build a local-only trial of `src/ui/PickStep.tsx`, `src/ui/ItemRow.tsx` and `src/ui/AccountCard.tsx` using English and Arabic samples, 20 mixed names, and a fake driver that holds the second add. Keep it out of the shipping entry point.
- [X] T002 Verify the trial against `src/move/mover.ts` with a delayed add and against `src/ui/layout.ts` with a query and username across direction and width changes. Record the scope in `specs/023-arabic-rtl/quickstart.md`.

## Phase 2. Decide the native approach

- [X] T003 [P] Record the owner's iPhone trial result in `specs/023-arabic-rtl/quickstart.md`.
- [X] T004 [P] Run the same trial on physical Android. Record device, native configuration, switch behaviour and duplicate count in `specs/023-arabic-rtl/quickstart.md`.
- [ ] T005 Verify trial input, pane and screen-reader behaviour on both platforms using the direct switch in `specs/023-arabic-rtl/quickstart.md`. Record the working configuration in `specs/023-arabic-rtl/research.md`. If a reproducible failure remains, follow decision 3 before further implementation.

## Phase 3. US1 — Use Arabic (P1)

Start with Arabic in a test build. Open on an Arabic phone and compare the first frame, Home, Settings and a complete sample move with the wireframes.

- [X] T006 [P] [US1] Cover every FR-003 boundary and count-bearing function in `tests/unit/arabic.test.ts`, including mixed kinds, time estimates, summaries and skipped videos.
- [X] T007 [P] [US1] Test first-frame direction, directional icons, tabs, cards, rows and expanded panes in `tests/components/rtl.test.tsx`. Cover 360 and 700 points per changed screen and 840 for two panes.
- [X] T008 [US1] Add simple modern standard Arabic in `src/strings/ar.ts` with Arabic punctuation, digits 0–9, all six count forms and both agreement markers. Use test registration only.
- [X] T009 [US1] Publish effective texts and direction together from `src/strings/index.ts`. Resolve the initial choice in `src/strings/LanguageProvider.tsx` before mounting either screen in `App.tsx`.
- [X] T010 [US1] Mirror the first-launch list, Home, Settings, picker, corner buttons and bars in `src/ui/` using logical edges. Keep logos, photos and non-directional icons unchanged.
- [X] T011 [US1] Mirror `src/ui/FlowView.tsx`, step content, rows and actions. Keep keys stable and match `src/ui/ItemRow.tsx` heights with the offsets in `src/ui/PickStep.tsx`.

## Phase 4. US2 — Preserve name and code order (P1)

Compare 20 names in English and Arabic and verify that copied codes, sent handles and new playlist names retain the intended characters.

- [X] T012 [P] [US2] Add mixed-script and punctuation fixtures to `tests/unit/direction.test.ts`. Include the English fallback, numbers, names at either end and pasted direction controls.
- [X] T013 [P] [US2] Verify copying, sign-in and playlist creation with mocked boundaries in `tests/components/rtlValues.test.tsx`.
- [X] T014 [US2] Apply display-only isolates from `src/strings/direction.ts` to dynamic names, Latin codes, notifications and alerts. Check first-letter avatars, ellipses and sentence endings.
- [X] T015 [US2] Align editable text and hints in `src/ui/AccountCard.tsx` and `src/ui/PickStep.tsx`. Strip direction controls from username submissions only. Copy raw codes in `src/ui/SignInCodeBox.tsx`.

## Phase 5. US3 — Switch during a move (P2)

Change direction twice during a held request. Verify one coherent update within one second, unchanged picks and drafts, and one add per ID.

- [X] T016 [P] [US3] Extend language coverage in `tests/components/rtl.test.tsx` for Settings and background Auto changes during a move, including draft restoration, stable steps and no new sign-ins.
- [X] T017 [P] [US3] Extend `tests/unit/refreshReminders.test.ts` for both directions, checking body, identifier and original delivery time.
- [X] T018 [US3] Keep draft and selection state across Settings in `App.tsx` and `src/state/AppState.tsx` where required. Clear drafts on account replacement or reset. Keep language changes independent of the move worker.

## Phase 6. US4 — Respect the selected language on RTL phones (P3)

Open in Auto with Hebrew, Persian or Urdu only. Expect English LTR. Repeat with Arabic later in the list, then override with English.

- [X] T019 [P] [US4] Test ordered locales, Arabic regions, manual override and reset in `tests/unit/arabic.test.ts` and `tests/components/rtl.test.tsx`.
- [X] T020 [P] [US4] Cover manual English on an Arabic phone, manual Arabic on an English phone and Auto on a Hebrew phone in `tests/components/rtl.test.tsx`.
- [X] T021 [US4] Apply the proven native direction configuration in `app.config.ts` and test both cold starts and foreground changes with `src/strings/LanguageProvider.tsx`.

## Phase 7. Review and enablement

- [X] T022 Obtain independent reviews of `src/strings/ar.ts` from two providers that did not author it. Check counts, punctuation, Latin-leading sentences and back-translations of deletion and agreement. Resolve disagreements with the owner and close all findings before registration.
- [ ] T023 Complete the outstanding checks in `specs/022-localization/tasks.md` and the pre-registration Arabic owner and device checks in `specs/023-arabic-rtl/quickstart.md`. Verify all seven existing languages and 320-point maximum text.
- [X] T024 Register العربية as ar in `src/strings/index.ts` and `app.config.ts` together. Rebuild locally, verify per-app language selection, repeat cold starts and Auto changes, and run typecheck, lint and the full suite. Record evidence in `specs/023-arabic-rtl/quickstart.md`.

## Dependencies and implementation strategy

T001–T005 precede production changes. US1 provides the first testable layout. US2 and US3 build on US1 and may proceed independently. US4 verifies their integration. T022 can start once Arabic wording is complete. The owner approved merging after the [native picker checks](quickstart.md#native-picker-follow-up-on-2026-12-26) on virtual devices. T005 and T023 remain open for incomplete device checks. The owner skipped manual VoiceOver and TalkBack testing. Neither has a pass result.

Within each story run the independent test work in parallel where practical. The pairs are T006/T007, T012/T013, T016/T017 and T019/T020. Run device trials independently and compare results before deciding the native configuration.
