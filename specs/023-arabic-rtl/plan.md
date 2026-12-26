# Implementation Plan: Arabic and Right-to-Left Layout

**Branch**: `feature/arabic-layout` | **Date**: 2026-12-25 | **Spec**: [023](spec.md)

## Summary

Start with a live direction trial on physical Android and on iOS hardware or a simulator. Switch the layout and text together using the effective app language. Keep the same screen instances and move worker. Arabic stays out of both public language lists until the trial, translation reviews, and layout checks pass.

## Technical context

Use the existing Expo SDK 58, React Native 0.88, TypeScript, SQLite, Jest and React Native Testing Library. Build locally. The scope is the app on both mobile platforms, including first launch, seven existing languages and one new language. No service, dependency, schema change or platform API change is needed for the live path.

## Constitution check

| Principle | Design and verification |
| --- | --- |
| I. Simple UX | Reuse both language pickers. No extra screen or confirmation. Check spoken labels and short wording. |
| II. Relevant tests | Test the direction change during a paused mock request and count each add. Use native checks for rendering and speech. |
| III. Security | Keep display formatting out of credentials, logs, copied values and API requests. No new permissions or persisted identifiers. |
| IV. Modular structure | Extend the existing language store. Keep Arabic grammar in the translation file and presentation rules in UI code. |
| V. Platform rules | Use mocked drivers for the trial. No real subscriptions, quota use or third-party UI automation. |
| VI. Adaptive layout | Run component tests for every changed screen at 360 and 700 points, plus 840 for two panes. Check large text, rotation, safe areas and 48-point targets on devices. |

Design review found no required exception for the live approach. Device evidence remains outstanding. Before enabling Arabic, close the outstanding owner and device checks in [022](../022-localization/tasks.md).

## Project structure and delivery order

1. **Trial** — In a local test build, use a temporary language entry with short Arabic samples, Latin-leading sentences and English labels. Apply direction to the content root in `App.tsx`. Exercise `PickStep`, `AccountCard` and `FlowView` using the [trial](quickstart.md). Record both platforms before expanding the change. Remove the trial entry from shipping builds.
2. **Language and layout** — In `src/strings/index.ts`, derive direction and texts together per [data model](data-model.md). Keep `LanguageProvider` responsible for resolving Auto. Apply [presentation rules](contracts/direction.md) to Home, first launch, Settings, account cards, tabs, item rows, progress, code panels and both panes. Preserve the existing keys in `FlowView`.
3. **Arabic** — Add `src/strings/ar.ts` conforming to `Texts`. Exercise every count-bearing function and mixed-script sentence. Obtain two independent reviews from different providers that did not author the file. Include English back-translations of agreement and deletion messages. Resolve disagreements with the owner.
4. **Integration** — Verify all screens in a test build, then register العربية as `ar` in the language list and Expo supported locales together. Repeat cold-start and per-app locale checks after a local native rebuild. Run all tests, typecheck and lint.

## Complexity tracking

No second renderer or separate RTL screen tree. [Research](research.md) records when to reconsider this decision.
