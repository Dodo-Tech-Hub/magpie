# Contract: Texts and Languages

## Module `@/strings`

| Export | Use |
| --- | --- |
| `Texts` | The type of a full set of texts. UK English defines it. |
| `LANGUAGES` | The list of languages: code, name written in that language, and texts. Settings and the language choice read only this list. |
| `useTexts()` | For components. Returns the current texts and redraws the component on a change. |
| `texts()` | For code outside React. Call it when the text is needed. Never keep the result in a module constant. |
| `setLanguage(code)` | Called only by the language provider. |

Every component that shows text MUST call `useTexts()`, even when the text reaches it through `driver.words`.

## Rules for a language file

- A sentence with a name or a number is one function per language, never joined from parts at the call site (FR-006).
- The agreement line is one sentence with the marks `{terms}` and `{privacy}`. The screen puts the links where the marks are.
- Texts hold no web addresses, icon names, or platform names on their own.
- Official document names, such as "YouTube Terms of Service", stay in English. So does a button name that the user must find on an English platform page, such as GitHub's 'Switch account'.
- If a language file has no translation for a text, the app shows that text in UK English (FR-007). The compiler already reports a missing translation before a release (FR-008), so this is only a safety net.

## Adding a language

1. Add `src/strings/<code>.ts` with a full `Texts` object, and have it reviewed (FR-004). Reviewers get the English text, where each text appears, and the word list, and check meaning, tone, plural forms, and length.
2. Add one entry to `LANGUAGES`.
3. Add the code to `supportedLocales` in `app.config.ts`, so the phone's own settings list it. A unit test fails when this list and `LANGUAGES` differ.

No screen and no move code changes.

## Settings block

| Item | Rule |
| --- | --- |
| Position | Directly below Look |
| Heading | `language-outline` icon and the word "Language" in the current language |
| Closed | One row with the current choice and a down arrow |
| Open | The list opens in place: Auto, then `LANGUAGES` in order. Picking one closes it. No flags. |
| Accessibility | The row is a button that says the current choice and if it is open. The list is a radio group. Each choice is a radio with its label and its checked state. |
| Layout | One choice per row, long names wrap. Touch target as in the shared layout values. |

## Vietnamese word list, for the owner's review

One English word keeps one Vietnamese word everywhere, apart from GitHub's own terms, which stay in English. These are proposals and are not yet reviewed by a fluent speaker.

| English | Vietnamese |
| --- | --- |
| Old account, New account | Tài khoản cũ, Tài khoản mới |
| From, Pick, To | Cũ, Chọn, Mới |
| Move, Moving…, Moved | Chuyển, Đang chuyển…, Đã chuyển |
| Couldn't move | Chuyển không thành công |
| Already there | Đã có sẵn |
| Continue | Tiếp tục |
| Later, Tomorrow | Để sau, Ngày mai |
| Reload | Tải lại |
| Sign in, Sign out | Đăng nhập, Đăng xuất |
| Settings, Look, Language | Cài đặt, Giao diện, Ngôn ngữ |
| Light, Dark, Auto | Sáng, Tối, Tự động |
| Channels, Playlists | Kênh, Danh sách phát |
| Stars, Lists, Gists (GitHub) | Stars, Lists, Gists |
| Lists (Bluesky) | Danh sách |
| People, Blocked, Mutes, Feeds | Tài khoản, Đã chặn, Đã ẩn, Bảng tin |
