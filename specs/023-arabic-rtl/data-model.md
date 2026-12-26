# Language and direction state

| Value | Lifetime and rule |
| --- | --- |
| Language definition | Existing code, native name and texts plus optional direction. Default ltr. Arabic uses rtl. |
| Saved choice | Existing SQLite languageChoice. Add ar as a supported value at rollout. Keep pending, auto, unknown-value fallback and deletion behaviour from 022. |
| Effective language | Resolve from saved choice and ordered phone locales. Match language code ar regardless of region. Skip unsupported fa, ur and he. |
| Presentation snapshot | Stable in memory until effective code changes. Contains texts with the existing English fallback and the selected direction. Publish once per change. |
| Dynamic values | Keep raw names, handles, codes and row reasons in their current stores. Create isolated display strings only when rendering. |

On startup resolve the choice before mounting either screen. While pending, use the phone's resolved language for first launch. Manual selection overrides subsequent phone changes. Switching to Auto recomputes immediately. Deleting all data resets to Auto. Never save direction independently.

Keep the current `texts()` and `useTexts()` interfaces. Read direction from the same snapshot. Preserve the existing notice clearing and reminder refresh on a language change. Do not use a direction change as a navigation, sign-in or move event.
