# Data Model: App Languages

No SQLite schema change. One new key in `setting`, and a new form for the values in `progress_item.reason`.

## Saved: `setting`

| Key | Values | Missing or unknown |
| --- | --- | --- |
| `languageChoice` | `pending`, `auto`, `en`, `vi`, `es`, `fr`, `pt`, `hi`, `zh-Hant` | `auto` |

`pending` is written only when creating a new database. It shows the first-launch picker in the phone language until the user selects an option. Upgrades and data resets do not add it.

`auto` means the app follows the phone's languages, as in "Which language shows" below. Only the word `auto` is saved, never the language it leads to, so a later change of the phone's language still takes effect.

"Delete all my data" clears the table, so the choice goes back to Auto (FR-014).

## Saved: `progress_item.reason`

| Stored value | Written by | Shown as |
| --- | --- | --- |
| `NULL` | A row with no reason | Nothing |
| A JSON list of reasons | This feature | Each reason in the current language, joined with ` · ` |
| Any other text | Versions before this feature | The text as it is |

A list with an unknown key or a wrong value type skips that reason, so a damaged row never shows a code.

| `key` | Value | English text |
| --- | --- | --- |
| `accountDeleted` | | Account was deleted. |
| `deletedOrPrivate` | | It was deleted or is private. |
| `githubRefused` | | GitHub didn't allow this one. |
| `githubListFailed` | | GitHub couldn't make this list. |
| `blueskyRefused` | | Bluesky didn't allow this one. |
| `blueskyNoAccess` | | Magpie doesn't have access for this. |
| `youtubePlaylistRefused` | | YouTube didn't allow this playlist. |
| `leftOut` | `n`: number | 3 left out |
| `videosSkipped` | `n`: number | 3 videos couldn't be added |
| `movedAs` | `name`: text | Moved as Music (2) |

`name` is the user's own playlist name and is never translated (FR-005).

## In memory

| Item | Change |
| --- | --- |
| Current language | New, in `src/strings/index.ts`. Worked out from the choice and the phone's languages. Never saved. |
| `State.signInCode.hint` | Text becomes `showHint: boolean`. The text comes from the role when drawn. |
| Action `languageChanged` | New. Sets `notice` and `reloadNote` to null and changes nothing else. |
| `Outcome.reason` | Text becomes a list of reasons for `moved` and `couldnt_move`. |

## Which language shows

```mermaid
flowchart TD
    A[Saved choice] --> B{Is it a supported language?}
    B -- yes --> C[Use it]
    B -- "no: Auto, missing, or unknown" --> D{Is any phone language supported?}
    D -- yes --> E[Use the first one in the phone's order]
    D -- no --> F[Use UK English]
```
