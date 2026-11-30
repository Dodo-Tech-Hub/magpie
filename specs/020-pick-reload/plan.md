# Implementation Plan: Reload the Pick List

**Branch**: `feature/pick-reload` | **Date**: 2026-11-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/020-pick-reload/spec.md`

## Summary

Add one Reload button to Pick on every Automatic platform. It reads the old account's list again and merges it into the open progress in place. A new flow action, `reloadOld` in `src/state/reloadFlow.ts`, decides whether a sign-in is needed with the existing `driver.canAct('old')`. If it is, the action uses the platform's existing old-account sign-in (read-only). Then it calls the existing `driver.listOld()` and writes the result with a new store function, `mergeItems`, in one SQLite transaction. The merge updates names and pictures, adds new items with the kind's default pick, and removes unmoved items that are gone. It never touches Moved, Already there, or the saved contents of an item whose move has started. A read that fails on any page leaves its kind untouched.

The shared code gets small generic additions with no platform branch: an optional `partial` list in `listOld`'s result, an optional `oneAccount` driver flag, two in-memory state fields, a `disabled` prop on `ItemRow`, a `ReloadButton` component, and a `SignInCodeBox` component taken out of `AccountCard`. Only YouTube's driver changes: it sets `oneAccount` and reports a playlist whose videos failed in `partial`. Bluesky's "Allow" on Mutes or Feeds reuses the same merge.

| Piece | What | Research |
| --- | --- | --- |
| Flow | `reloadOld` in a new `src/state/reloadFlow.ts`; shared helpers exported from `flows.ts` | R1 |
| Access | `canAct('old')`, else the platform's own old sign-in; access dropped as each spec says | R2 |
| Merge | `mergeItems` in `progressStore.ts`, one transaction, returns new and gone counts | R3 |
| Partial reads | Failed kind untouched; `partial` IDs keep saved contents | R4 |
| One-account platforms | `oneAccount` flag, warning alert, new account signed in again after | R5 |
| Bluesky private kinds | Never read by Reload; per-section "Allow" merges that kind | R6 |
| Device code | Shown on Pick with `SignInCodeBox` | R7 |
| Busy and locks | `reloading`, `reloadNote`, `forProgress`, single-run guard | R8 |
| Result line | `reloaded(n, m)`, live region on Android, announcement on iOS | R9 |
| Button | Header row next to search, wraps at large text | R10 |
| Cost | No new requests beyond the first load's | R11 |

## Technical Context

**Language/Version**: TypeScript (strict), React Native 0.88 via Expo SDK 58 (unchanged)

**Primary Dependencies**: None added. `expo-sqlite` for the store, `react-native` core `ActivityIndicator`, `Alert`, and `AccessibilityInfo`, `@expo/vector-icons` as today.

**Storage**: `expo-sqlite`, no schema change. The merge writes existing `progress_item` columns ([data-model.md](data-model.md)).

**Testing**: Jest with `jest-expo` and React Native Testing Library. `fetch`, Google sign-in, secure store, and SQLite mocked at the boundary as in the existing suites. See [quickstart.md](quickstart.md).

**Target Platform**: Android first, iOS. Platform-specific: screen reader announcement (live region on Android, `announceForAccessibility` on iOS) and back behavior of the native alert, both listed in the spec's "Android and iOS" table.

**Project Type**: Mobile app (single Expo project, no backend)

**Performance Goals**: SC-006: 500 items in under 10 seconds with no sign-in. The read is the same as the first load. The merge is one transaction of about one statement per row.

**Constraints**: YouTube quota (a reload costs what the first load costs, about 31 units for 500 channels and 10 playlists of 100 videos). GitHub about 1 request per 100 items per kind. Bluesky public reads with the 20-second no-answer rule. No new host, scope, or permission.

**Scale/Scope**: 3 new source files (`reloadFlow.ts`, `ReloadButton.tsx`, `SignInCodeBox.tsx`). About 9 files edited. 2 new test files and about 6 extended.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Checked against `.specify/memory/constitution.md` v1.8.0.

| Principle / rule | How the plan complies | Status |
| --- | --- | --- |
| I. No new screen | Reload works in place on Pick. The device code shows on Pick, not on a new screen (R7). | Pass |
| I. Icon and label | Reload has the `refresh` icon and the "Reload" label. The per-section "Allow" keeps its key icon and label. | Pass |
| I. Confirmations | One confirmation only, and the spec requires it (FR-RL-014): on YouTube, Go on signs the new account out, so the user must sign in to it again. No prompt before removing gone rows (Clarification Q2). The owner approved this confirmation on 2026-11-30 (Governance: exception written in the plan). | Pass (R5) |
| I. Simple words, accessibility labels | Texts come from the spec, are in `src/strings.ts`, and every control has a label and hint ([contracts/reload-ui.md](contracts/reload-ui.md)). | Pass |
| II. Tests | Unit tests for `mergeItems` (every Merge rules row, rollback), `reloadFlow` (sign-in paths, refusals, warnings, single run), the YouTube `partial` read, and state. Component tests at Compact and Medium widths and at large font. Mocks only at the boundary. | Pass |
| III.1 Scopes | Unchanged. The old account uses only the read access its platform spec lists: `youtube.readonly`, no GitHub scope, Bluesky public reads. Reload never asks for Bluesky's private-kind access (Clarification Q3). | Pass |
| III.2 Sign-in | Unchanged flows: native Google SDK, GitHub device code, Bluesky public look-up. The account is checked against the progress's old account before anything is read (FR-RL-011). | Pass |
| III.3 Tokens | No new storage. GitHub drops the old token after the read; Bluesky cancels any private session; YouTube revokes on sign-out as today (FR-RL-013). | Pass |
| III.4, 5 Secrets, hosts | No new secret or host. | Pass |
| III.6 Data minimization | Same fields as the first load. The result counts are not saved. | Pass |
| III.7 Logging | Nothing about items, accounts, or counts is logged. | Pass |
| III.8 Untrusted input | The API readers already check every answer's shape. The merge reads only the drivers' checked `NewItem`s. | Pass |
| III.9 to 12 | No permission, backup, dependency, or update change. | Pass |
| IV. One home per thing, one job per file | Flow action in `src/state/reloadFlow.ts`, merge in `src/store/progressStore.ts`, button in `src/ui/ReloadButton.tsx`, code box in `src/ui/SignInCodeBox.tsx`. No new folder. | Pass |
| IV. Extend, do not patch | New function `mergeItems` instead of options on `saveItems`; new module for the flow; optional, generic driver members (`partial`, `oneAccount`). No `if (youtube)` outside the YouTube driver. `allowOld` gains a `kind` argument, which is its own job (R6). | Pass |
| IV. Reuse first | Reuses `canAct`, `signIn`, `listOld`, `checkNew`, `openPair`, `markAlreadyThere`, `withDefaultPick`, `signInAs`, `failNotice`, `noticeFor`, `forProgress`, `cancelSignIn`, the existing messages, and the `AccountCard` code block (moved, not copied). | Pass |
| IV. Simplest first | No schema change, no new table, no new screen, no dependency. Shortcuts carry `ponytail:` comments (R2, R4, R11). | Pass |
| IV. Flat logic | The merge decisions are a table in SQL `WHERE` clauses; the flow uses early returns. | Pass |
| V. Platform rules | Official APIs only, same calls as the first load, within each platform's limits. | Pass |
| VI. Adaptive layout | Header row wraps before cutting the label; button in the Pick pane in two panes; reload outside React so window changes do not restart it; 48-point target ([contracts/reload-ui.md](contracts/reload-ui.md), Layout). | Pass |

**Post-design re-check**: Phase 1 adds no screen, scope, host, dependency, or table. The one confirmation is the spec's FR-RL-014 warning. Same result as above.

## Project Structure

### Documentation (this feature)

```text
specs/020-pick-reload/
├── spec.md
├── plan.md               # this file
├── research.md           # R1 to R11
├── data-model.md         # merge write rules, state fields, result line
├── quickstart.md         # tests and device checks
├── contracts/
│   ├── platform-driver-changes.md
│   └── reload-ui.md
├── checklists/requirements.md
└── tasks.md              # next step: speckit-tasks
```

### Source Code (repository root)

```text
src/
├── platforms/
│   ├── driver.ts              # edit: Driver.oneAccount, listOld result gets partial
│   ├── youtubeDriver.ts       # edit: oneAccount true; a playlist whose videos fail goes in partial
│   ├── githubDriver.ts        # no change
│   └── blueskyDriver.ts       # edit: canAct('old') also needs the looked-up old account in memory (analyze C1)
├── store/progressStore.ts     # edit: new mergeItems (R3)
├── state/
│   ├── AppState.tsx           # edit: reloading, reloadNote, setReloading, setReloadNote, cleared by setStep/startFlow/setOld/reset
│   ├── flows.ts               # edit: export shared helpers; signInOld and allowOld filter partial; allowOld(kind) merges a kind with rows
│   └── reloadFlow.ts          # new: reloadOld (R1, R2, R5, R8)
├── ui/
│   ├── PickStep.tsx           # edit: tool row with ReloadButton, locks while reloading, result line, code box, per-section Allow on needsOld kinds with rows
│   ├── ReloadButton.tsx       # new: icon, label, busy and disabled states, hints
│   ├── SignInCodeBox.tsx      # new: code, hint, Copy, Cancel, moved out of AccountCard
│   ├── AccountCard.tsx        # edit: uses SignInCodeBox
│   └── ItemRow.tsx            # edit: disabled prop
└── strings.ts                 # edit: reload, reloading, reloadHint, reloadWaitHint, reloaded(n, m), reloadPartial, notYourOld, reloadSignsOutNew, goOn, allowAgainHint

tests/
├── unit/
│   ├── progressStore.test.ts  # extend: mergeItems
│   ├── reloadFlow.test.ts     # new
│   ├── youtubeDriver.test.ts  # extend: partial
│   └── appState.test.ts       # extend: reload fields
└── components/
    ├── pickReload.test.tsx    # new
    ├── youtubePlaylists.test.tsx  # extend
    ├── githubPick.test.tsx    # extend
    └── blueskyMutesFeeds.test.tsx # extend
```

**Structure Decision**: the existing single Expo project. Every new file goes in the folder that owns its job. No new folder.

## How `reloadOld` runs

```mermaid
sequenceDiagram
    actor U as User
    participant P as Pick (PickStep)
    participant F as reloadFlow
    participant D as Platform driver
    participant S as progressStore
    U->>P: tap Reload
    P->>F: reloadOld(state, dispatch)
    F->>F: guard: not reloading, not moving, no sign-in
    F->>D: canAct('old', oldAccount.id)
    alt cannot read now
        opt oneAccount and new account signed in
            F->>U: alert "You'll need to sign in to your new account again after this."
            U-->>F: Go on (Cancel ends here, nothing changed)
        end
        F->>D: signIn('old', [], onCode, signal, handle)
        D-->>F: account (refuse and sign out if not the old one)
    end
    F->>D: listOld()
    D-->>F: items, missing, partial
    F->>S: mergeItems(progressId, items, covered kinds, partial)
    S-->>F: added, removed (one transaction)
    alt new account can act
        F->>D: granted(), checkNew()
        F->>S: setPicked (no access), markAlreadyThere
    else oneAccount signed the new account out
        F->>F: newAccount = null, expectedNew = saved new account
    end
    F->>P: items, reloadNote or partial notice
```

## Error handling map

| Where it fails | What the user sees | Saved progress |
| --- | --- | --- |
| Warning: Cancel | Nothing | Unchanged |
| Sign-in cancelled | Nothing | Unchanged |
| Sign-in failed | `strings.signInFailed` | Unchanged |
| Other account | "This is not your old account. Sign in to it to reload." (account signed out) | Unchanged |
| `listOld` throws `retry` | `strings.offline` | Unchanged |
| `listOld` throws `later` | Platform's limit text (spec 009) | Unchanged |
| `listOld` throws `auth` or other | `strings.signInFailed` | Unchanged |
| Some kinds `missing` or `partial` IDs | "Some items couldn't load. The rest were reloaded." | Covered kinds merged, others unchanged |
| `mergeItems` throws | `strings.signInFailed` | Unchanged (rollback) |
| `checkNew` throws after the merge | Result line; Already there is checked at the next new-account sign-in | Merge kept |

## Complexity Tracking

No violations. The FR-RL-014 confirmation is an owner-approved exception, recorded in Constitution Check, Principle I.
