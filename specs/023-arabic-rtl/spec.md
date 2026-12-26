# Feature Specification: Arabic and Right-to-Left Layout

**Feature Branch**: `feature/arabic-rtl`

**Created**: 2026-12-23

**Status**: In progress

**Input**: User description: "Add Arabic to Magpie, with a layout that reads from right to left, as its own feature after the app languages feature. The owner has no experience with right-to-left design and wants to be guided carefully."

**Related**: [022 App Languages](../022-localization/spec.md) is the parent feature. It defines the language list, Auto, the fallback to UK English, and the rules for changing language. This feature needs it to be finished first. [010 Adaptive Layout](../010-adaptive-layout/spec.md) defines size classes, the two-pane layout, and large text rules.

## Summary

Arabic is read from right to left, so an Arabic app is laid out like a mirror image of an English one. This feature adds Arabic (العربية) to the languages of 022 and makes every screen work in both directions. The layout follows the language of the app: Arabic reads from the right, every other language from the left. Names, usernames, numbers, codes, logos, and pictures keep their normal form. Changing to or from Arabic works like any other language change: at once, with no restart, and without disturbing a running move.

## How right-to-left works

This section is for a reader who has never seen an Arabic app. It explains the idea. The rules are in [Requirements](#requirements-mandatory).

### The idea

An English reader starts at the top left and moves right. An Arabic reader starts at the top right and moves left. So the thing to read first, such as a picture, a checkbox, or the first tab, moves from the left edge to the right edge. "Next" points left and "back" points right. Top and bottom do not change.

People call this mirroring, but only the **places** are mirrored. The things in those places are not. A logo moves to the other side and still looks the same.

Two kinds of text meet on one line:

- Arabic words run from right to left.
- Numbers and Latin names, such as `2027` or `old_name`, still run from left to right, even in the middle of an Arabic sentence.

The phone does most of this by itself. It gets confused by signs such as `@`, `+`, `.`, and `( )`, because they belong to no language. Without help, a sign at the edge of a name jumps to the wrong end:

| The name | Right in an Arabic sentence | Wrong |
| --- | --- | --- |
| `@old_name` | `@old_name` | `old_name@` |
| `Learn C++` | `Learn C++` | `++Learn C` |

A sentence that **starts** with a Latin name has a second trap. The phone may take the whole sentence for English, and then puts its parts in the wrong order and its full stop at the wrong end.

### Screens side by side

The wireframes use English words in both pictures, so you can compare them. In the real app, the right-hand picture is in Arabic. Look at where things are, not at the words. Words in round brackets are icons or pictures.

**Home**. The gear and the app icon change sides. The first card is on the right. A card that is alone in its row is also on the right. The small `(i)` button moves to the other top corner.

```text
Left to right (English)                    Right to left (Arabic)
+--------------------------------------+   +--------------------------------------+
| (Magpie)                      (gear) |   | (gear)                      (Magpie) |
+--------------------------------------+   +--------------------------------------+
| Automatic                            |   |                            Automatic |
| +---------------+  +---------------+ |   | +---------------+  +---------------+ |
| |            (i)|  |            (i)| |   | |(i)            |  |(i)            | |
| |    (logo)     |  |    (logo)     | |   | |    (logo)     |  |    (logo)     | |
| |    YouTube    |  |    GitHub     | |   | |    GitHub     |  |    YouTube    | |
| |(o) Continue: 5|  |               | |   | |               |  |Continue: 5 (o)| |
| +---------------+  +---------------+ |   | +---------------+  +---------------+ |
| +---------------+                    |   |                    +---------------+ |
| |            (i)|                    |   |                    |(i)            | |
| |    (logo)     |                    |   |                    |    (logo)     | |
| |    Bluesky    |                    |   |                    |    Bluesky    | |
| +---------------+                    |   |                    +---------------+ |
+--------------------------------------+   +--------------------------------------+
```

**From**. The tabs start from the right. The picture is on the right and the button on the left. In an unfinished move, the old name is still read first, so it is on the right, and the arrow points left to the new name.

```text
Left to right (English)                    Right to left (Arabic)
+--------------------------------------+   +--------------------------------------+
| (home)   [From]   Pick   To   (gear) |   | (gear)   To   Pick   [From]   (home) |
+--------------------------------------+   +--------------------------------------+
| (pic) Old account           [Switch] |   | [Switch]           Old account (pic) |
|       old_name                       |   |                       old_name       |
|                                      |   |                                      |
| Unfinished                           |   |                           Unfinished |
| (o) old_name -> new_name       (bin) |   | (bin)       new_name <- old_name (o) |
|     12 left                          |   |                          12 left     |
+--------------------------------------+   +--------------------------------------+
```

**Pick**. Each row starts at the right with its checkbox. The arrow of a closed section points left, and the arrow of an open one still points down. The arrow on the Move button points left. `Learn C++` keeps its `++` at the end.

```text
Left to right (English)                    Right to left (Arabic)
+--------------------------------------+   +--------------------------------------+
| (home)   From   [Pick]   To   (gear) |   | (gear)   To   [Pick]   From   (home) |
+--------------------------------------+   +--------------------------------------+
| [ (find) Search        ] [ Reload ]  |   |  [ Reload ] [        Search (find) ] |
| [x] All                2 of 3 picked |   | 2 of 3 picked                All [x] |
| v Channels 3                 All [ ] |   | [ ] All                 3 Channels v |
| [x] (pic) Cooking Fun     (ok) Moved |   | Moved (ok)     Cooking Fun (pic) [x] |
| [x] (pic) Learn C++                  |   |                  Learn C++ (pic) [x] |
| [ ] (pic) Music Now                  |   |                  Music Now (pic) [ ] |
| > Playlists 4                        |   |                        4 Playlists < |
+--------------------------------------+   +--------------------------------------+
| [        ->  Move 1 channel        ] |   | [        Move 1 channel  <-        ] |
+--------------------------------------+   +--------------------------------------+
```

**To**. The text in the box starts at the right. A Latin username typed there still runs from left to right.

```text
Left to right (English)                    Right to left (Arabic)
+--------------------------------------+   +--------------------------------------+
| (home)   From   Pick   [To]   (gear) |   | (gear)   [To]   Pick   From   (home) |
+--------------------------------------+   +--------------------------------------+
| New account                          |   |                          New account |
| Where your follows should go         |   |         Where your follows should go |
| [ Username or email (optional)     ] |   | [     Username or email (optional) ] |
| [        (in)  Sign in             ] |   | [             Sign in  (in)        ] |
+--------------------------------------+   +--------------------------------------+
```

**Settings**. The back arrow points right and is on the left side. The Light, Dark, and Auto buttons start from the right. In the open list, every language starts at the right, and each name is still written in its own language.

```text
Left to right (English)                    Right to left (Arabic)
+--------------------------------------+   +--------------------------------------+
| (Magpie)                   (back <-) |   | (-> back)                   (Magpie) |
+--------------------------------------+   +--------------------------------------+
| Settings                             |   |                             Settings |
| Look                                 |   |                                 Look |
| [ Light ]  [ Dark ]  [x Auto ]       |   |       [x Auto ]  [ Dark ]  [ Light ] |
| (language) Language                  |   |                  Language (language) |
| [ English                        v ] |   | [ v                        English ] |
|   [ ] Auto                           |   |                           Auto [ ]   |
|   [x] English                        |   |                        English [x]   |
|   [ ] (Arabic, in Arabic)            |   |            (Arabic, in Arabic) [ ]   |
| (bin) Delete all my data             |   |             Delete all my data (bin) |
| (shield) Privacy policy              |   |              Privacy policy (shield) |
+--------------------------------------+   +--------------------------------------+
```

**Two panes** (Expanded windows, 840 points and wider). The two panes swap sides, and so does the line between them.

```text
Left to right (English): accounts on the left, list on the right
+----------------------------------------------------------------+
| (home)      [From]       Pick       To                  (gear) |
+----------------------------------------------------------------+
| (pic) Old account [Switch]  |  [x] All           2 of 3 picked |
|       old_name              |  [x] (pic) Cooking Fun           |
|                             |  [x] (pic) Learn C++             |
| New account                 |  [ ] (pic) Music Now             |
| [ (in) Sign in ]            |                                  |
|                             |  [     ->  Move 2 channels     ] |
+----------------------------------------------------------------+

Right to left (Arabic): accounts on the right, list on the left
+----------------------------------------------------------------+
| (gear)                  To       Pick       [From]      (home) |
+----------------------------------------------------------------+
| 2 of 3 picked           All [x]  |  [Switch] Old account (pic) |
|           Cooking Fun (pic) [x]  |              old_name       |
|             Learn C++ (pic) [x]  |                             |
|             Music Now (pic) [ ]  |                 New account |
|                                  |            [ Sign in (in) ] |
| [     Move 2 channels  <-     ]  |                             |
+----------------------------------------------------------------+
```

### What mirrors and what does not

| Mirrors | Stays the same |
| --- | --- |
| The order of things in a row: checkbox, picture, name, state | The order from top to bottom |
| The order of tabs, cards, and the Look buttons | Centred things, such as the platform name on a card |
| The side where text starts, also inside a box | Latin names, usernames, email addresses, links, and sign-in codes: always left to right inside |
| The back arrow, the Move arrow, the arrow of a closed section, and the arrow between two accounts | Up and down arrows, and the two-way Switch arrows |
| Icons that show a direction of reading or of going in or out: list, sign in, sign out, open a page | All other icons: check mark, clock, gear, search, bin, reload, key, copy, pencil, home, and so on |
| The corner of the `(i)` button | Platform logos, the Magpie icon, and account and channel pictures |
| The two panes and the line between them | Numbers: 12 is written 12 |
| The question mark and comma, which have Arabic forms (`؟` and `،`), and the side of the full stop (left end) | Colours, sizes, and touch targets |

### Checking the layout without reading Arabic

Nobody on the project reads Arabic. These checks need no Arabic:

1. **Mirror**: put a screenshot of a screen in English next to the same screen in Arabic. Compare them with the wireframes and the table above. Everything in the "Mirrors" column has changed sides, and nothing in the other column has changed its look.
2. **Names**: compare each username, channel, and repository name with the English screen, sign by sign. They must be the same, including `@`, `+`, `.`, and brackets.
3. **Full stops**: in an Arabic sentence, the full stop is at the left end of the last line. A full stop at the right edge is a fault. Look hardest at sentences that start with a Latin name.
4. **Numbers**: each number matches the one on the English screen.
5. **Letters**: Arabic letters join up inside a word. Some letters never join the next one, so small gaps are normal. Copy a text into the phone's notes app: it must look the same there. Empty boxes, or gaps between all letters, are faults. So are dots or marks that are cut off at the top or bottom.
6. **Meaning**: turn the screen back into English with a translation app, and compare it with the English screen. This finds a text in the wrong place, not clumsy wording.

A test build may also show the English texts in the right-to-left layout, so the owner can read the mirrored screens. It is a testing aid and is never offered to users.

These checks prove the layout. They do not prove that the Arabic sounds natural (see [Assumptions](#assumptions)).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Use the app in Arabic (Priority: P1)

A person whose phone is in Arabic opens Magpie. Every screen is in Arabic and reads from right to left, like the other apps on the phone. They finish a whole move with nothing to set up.

**Why this priority**: This is the value of the feature. Arabic text in a left-to-right layout looks broken, so the language and the layout must come together.

**Independent Test**: Set the phone to Arabic, install the app, and complete a move on each ready platform. Compare each screen with the wireframes.

**Acceptance Scenarios**:

1. **Given** a fresh install on a phone set to Arabic from any country, **When** the user opens the app, **Then** the first screen drawn is in Arabic and right to left, with no flash of the other direction.
2. **Given** the app is in Arabic, **When** the user goes through Home, From, Pick, To, and Settings, **Then** each screen matches its right-to-left wireframe.
3. **Given** the app is in Arabic, **When** the user looks at a back arrow, the Move arrow, or a closed section, **Then** back points right, and Move and the closed section point left.
4. **Given** the app is in Arabic, **When** a count is 0, 1, 2, 3, 11, or 100, **Then** the sentence uses the right Arabic form for that count.
5. **Given** the app is in Arabic and a screen reader is on, **When** the user moves through a row, **Then** the items are read in the order they are seen, from the right, with Arabic labels.

---

### User Story 2 - Names stay readable in Arabic (Priority: P1)

An Arabic reader moves accounts and channels with Latin names, and channels with Arabic names. Every name looks exactly as it does on the platform.

**Why this priority**: A user picks an account by its name. `old_name@` instead of `@old_name` looks like a different account, and the user may stop or pick the wrong one.

**Independent Test**: Use a list with names such as `@old_name`, `Learn C++`, `name.bsky.social`, an Arabic name, and a name with both. Compare every place that shows a name with the English app.

**Acceptance Scenarios**:

1. **Given** the app is in Arabic, **When** a sentence contains a Latin name, at its start, middle, or end, **Then** the name is unchanged and the sentence around it is in the right order.
2. **Given** the app is in Arabic, **When** an unfinished move shows its old and new accounts, **Then** the old one is on the right, the new one on the left, and the arrow points from old to new.
3. **Given** the app is in Arabic and the username box is empty, **When** the user types `name.bsky.social`, **Then** it runs from left to right as they type, and sign-in works as in English.
4. **Given** the app is in English, **When** a channel has an Arabic name, **Then** the name reads correctly and its row keeps the left-to-right layout.
5. **Given** the app is in Arabic and a sign-in code is shown, **When** the user reads or copies it, **Then** it is the same code, in the same order, as in English.

---

### User Story 3 - Change to and from Arabic (Priority: P2)

A user picks العربية in Settings. The texts and the layout change together. Picking another language changes both back. A running move goes on.

**Why this priority**: 022 promises this for every language. Story 1 already works for a phone in Arabic, so this comes second.

**Independent Test**: Start a move, change to Arabic in Settings, go back to Pick, then change back to English. The move never stops, and texts and layout always match.

**Acceptance Scenarios**:

1. **Given** the app is in English, **When** the user picks العربية, **Then** every screen is in Arabic and right to left at once, with no restart.
2. **Given** the app is in Arabic, **When** the user picks any other language, **Then** every screen is left to right again at once.
3. **Given** a move is running, **When** the user changes to or from Arabic, **Then** the move is not paused, stopped, or repeated, and the step, picks, and typed text are the same.
4. **Given** the user picked Arabic by hand on an English phone, **When** the app is closed and opened again, **Then** the first screen drawn is in Arabic and right to left.
5. **Given** the app is in Arabic by mistake, **When** the user looks for their own language, **Then** they can find it by the gear, the language icon, and its name in its own language.

---

### User Story 4 - Phones in other right-to-left languages (Priority: P3)

A person whose phone is in Hebrew, Persian, or Urdu opens Magpie. The app does not support their language, so it shows the next supported one from their phone, or English. The layout fits the language that is shown.

**Why this priority**: These users get a working app today. The feature must not break it by mirroring English screens.

**Independent Test**: Set the phone to Hebrew only, and open the app. It is in English and left to right on every screen.

**Acceptance Scenarios**:

1. **Given** Auto and a phone set only to Hebrew, Persian, or Urdu, **When** the app opens, **Then** it is in UK English and left to right.
2. **Given** Auto and a phone with Hebrew first and Arabic second, **When** the app opens, **Then** it is in Arabic and right to left.
3. **Given** a phone set to Arabic and English picked by hand in Magpie, **When** the app opens, **Then** it is in English and left to right.

---

### Edge Cases

- **Regions**: Arabic from any country gives the same Arabic. Persian, Urdu, and other languages that use Arabic letters are not Arabic and do not give Arabic.
- **A text has no Arabic translation**: the UK English text shows inside the right-to-left layout, in the right word order, with its full stop at its own end.
- **A name with both Arabic and Latin parts**: it looks as it does on the platform, in both directions of the app.
- **A long name that does not fit**: its beginning stays visible and the end is cut with "…", whichever way the name reads.
- **First-letter circle** (an account or item with no picture): it shows the first letter of the name, also when the letter is Arabic.
- **Text pasted into the username box** can carry invisible direction signs from another app. They do not make a correct username fail.
- **Texts the app gives away** (a copied code, a username sent to a platform, a playlist name on the new account) never contain invisible direction signs that the app added.
- **Search**: Arabic and Latin text can both be typed. The matching rules do not change.
- **System dialogs** (such as "Save your progress?") show Arabic text in the right order. When the phone and the app use different languages, the buttons may stay on the side the phone uses.
- **Reminders**: the phone decides the layout of a notification. The Arabic sentence must still be in the right order on a phone set to English, also when it starts with a platform name.
- **Phone language changes to Arabic while the app is in Auto and in the background**: texts and layout both change by the time the user is back, and a running move goes on.
- **Fold, unfold, or rotate in Arabic**: the layout stays right to left, and the panes stay on their mirrored sides.
- **A mixed state** (Arabic text in a left-to-right layout, or the reverse) is never shown.
- **Screens the app does not own** (platform sign-in pages, web pages) choose their own language and direction.

## Requirements *(mandatory)*

### Functional Requirements

**Arabic as a language**

- **FR-001**: The app MUST offer Arabic, shown as العربية in every app language. All requirements of 022 apply to it, including the fallback to UK English and the automatic check for missing texts.
- **FR-002**: The app MUST use one Arabic for all countries: simple modern standard Arabic. In Auto, Arabic from any country MUST select it, and no other language may.
- **FR-003**: Every sentence with a count MUST use the right Arabic form for that count. Arabic has up to six forms, as below. The rule MUST be right for every whole number from 0 up.

| Form | Counts | Test with |
| --- | --- | --- |
| Zero | 0 | 0 |
| One | 1 | 1 |
| Two | 2 | 2 |
| Few | Numbers that end in 03 to 10 | 3, 10, 103, 110 |
| Many | Numbers that end in 11 to 99 | 11, 99, 111 |
| Other | The rest, such as whole hundreds and the 1 or 2 after them | 100, 101, 102 |

- **FR-004**: Numbers MUST use the digits 0 to 9 in Arabic, as in every other language.
- **FR-005**: Arabic text MUST use Arabic punctuation (`؟`, `،`, `؛`).
- **FR-006**: Arabic MUST be reviewed as 022 FR-004 asks, before the app offers it: by two independent AI agents from different providers that did not write the text. A finding they disagree on goes to the project owner. The reviewers MUST also check the count forms, the punctuation, and sentences that contain or start with a Latin name.

**Direction of the layout**

- **FR-007**: The direction of the layout MUST follow the language the app shows, never the phone's language, as below.

| App language | Phone language | Layout |
| --- | --- | --- |
| Arabic | Any | Right to left |
| Any other | Any, including Arabic, Hebrew, Persian, and Urdu | Left to right |

- **FR-008**: In Arabic, every screen the app owns MUST be mirrored as shown in [Screens side by side](#screens-side-by-side), including rows, tabs, cards, spacing, corner buttons, and lines between areas.
- **FR-009**: Arrows and icons that show a direction MUST mirror: the back arrow, the Move arrow, the arrow of a closed section, the arrow between the old and the new account, and the list, sign-in, sign-out, and open-a-page icons.
- **FR-010**: Logos, the Magpie icon, pictures, the check mark, numbers, and all other icons MUST NOT mirror. A platform's logo inside a sign-in button counts as a logo.
- **FR-011**: Text, including hints and typed text in the search box and the username box, MUST start at the right edge in Arabic and at the left edge in other languages. Centred text stays centred.
- **FR-012**: The left-to-right screens MUST look the same as before this feature.

**Names and mixed text**

- **FR-013**: Usernames, email addresses, links, sign-in codes, and names of channels, playlists, repositories, and people MUST show their characters in the same order as on the platform, wherever they stand in a sentence. This holds for Latin names in Arabic and for Arabic names in every other language.
- **FR-014**: An Arabic sentence MUST read from right to left even when it starts with a Latin name or a number. Its full stop MUST be at its left end.
- **FR-015**: The app MUST NOT add invisible direction signs to anything that leaves the screen: copied codes, usernames sent to a platform, and names created on the new account. It MUST ignore such signs in a typed or pasted username.

**Changing to and from Arabic**

- **FR-016**: Texts and layout MUST change together, on every screen, at once and with no restart (022 FR-016). The user MUST never see one without the other. See [Open risk](#open-risk-changing-direction-without-a-restart).
- **FR-017**: A change of direction MUST NOT lose or alter the user's step, picks, typed text, sign-ins, or saved progress, and MUST NOT pause, stop, start, or repeat a move (022 FR-017).
- **FR-018**: The first screen drawn after opening the app MUST have the right direction (022 FR-012).

**Reading and access**

- **FR-019**: Arabic text MUST be shown with the phone's own Arabic font, with joined letters and no added space between letters. Tops, bottoms, dots, and marks MUST NOT be cut off, also in list rows. Rows may be taller in Arabic.
- **FR-020**: A screen reader MUST read items in the order they are seen in Arabic, and use the Arabic labels. Names and codes MUST be spoken in their own order.
- **FR-021**: Every screen MUST meet the adaptive layout rules in Arabic, at a 320-point-wide window and at the largest system text size, as in [Behavior per size class](#behavior-per-size-class).

**Platforms and privacy**

- **FR-022**: The feature MUST behave the same on Android and iOS, apart from the differences under Platform notes.
- **FR-023**: Arabic MUST ship inside the app and work offline. The feature MUST NOT add a network call, a device permission, or any data collection.
- **FR-024**: After this feature, another right-to-left language MUST need only what 022 FR-009 asks, plus its direction.

### Behavior per size class

Portrait and landscape follow the same rules, because the window's width decides.

| Size class | Window width | In Arabic |
| --- | --- | --- |
| Compact | Below 600 | One column, full width, mirrored inside |
| Medium | 600 to 839 | The same centred column, mirrored inside. The column itself stays in the centre. |
| Expanded | 840 and above | Move flow: From and To in the right pane, Pick in the left pane, and the line between them. The top bar is mirrored and as wide as the panes. Home and Settings: the centred column, mirrored inside. |

### Platform notes

- **Android and iOS**: Arabic is added to the languages the user can set for Magpie in the phone's own settings, on recent versions.
- **Other right-to-left phones**: 022 plans to switch right-to-left support off for the whole app, which protects English on a Hebrew phone. When Arabic arrives, that switch alone is no longer enough, because the app must be right to left for Arabic and left to right for everything else on the same phone. FR-007 replaces it.
- **Android and iOS differ** in how they place text of the other direction, and in how a text box starts when it is empty. FR-011, FR-013, and FR-014 must be checked on both.
- **System dialogs and notifications** belong to the phone, so the side of their buttons and icons can follow the phone's language (see Edge Cases).

### Open risk: changing direction without a restart

The usual way for an app like this to change direction takes effect only after the app restarts. That conflicts with FR-016, and a restart during a move conflicts with FR-017. The plan must choose one of two ways. This part is for the plan's author.

| | A. Change the direction live | B. Restart the app |
| --- | --- | --- |
| How | The app sets the direction on its outermost view, and everything inside follows | The app saves the new direction and restarts itself |
| What the user sees | The screen flips at once, as FR-016 asks | A short restart. FR-016 is not met for changes to or from Arabic. |
| Running move | Not touched | Must not be cut off. The change waits until the move ends, for texts and layout together, and one short line says so. |
| Main risk | Not proven on a device. Fixed "left" and "right" positions do not flip by themselves here, although they do after a restart. Text boxes, system dialogs, and the screen reader order may not follow. | Loses typed text and the current screen unless they are saved first |

**Recommendation**: A. It is the only one that meets the requirements as written. The plan must begin with a small trial on a real Android device and an iOS device or simulator, on Pick (rows, search box, bottom bar), on the username box, and in two panes, with a move running. If the trial fails, use B with the rules in the table, which the project owner has agreed to (decision 3 below).

### Key Entities

- **Language** (from 022): gains a reading direction, right to left for Arabic and left to right for the others.
- **App language** (from 022): decides the texts and the direction of the layout together. The direction is not a separate setting and is not saved.

```mermaid
erDiagram
    LANGUAGE-CHOICE ||--|| APP-LANGUAGE : "decides"
    APP-LANGUAGE }o--|| LANGUAGE : "is one of"
    LANGUAGE }o--|| READING-DIRECTION : "has"
    READING-DIRECTION ||--o{ LAYOUT : "sets the side it starts from"
```

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Home, From, Pick, To, Settings, and the two-pane layout each match their right-to-left wireframe on Android and iOS, with 0 items on the wrong side.
- **SC-002**: In a list of at least 20 test names (Latin, Arabic, mixed, and with `@`, `+`, `.`, `_`, and brackets), 100% show the same characters in the same order in Arabic, in English, and on the platform.
- **SC-003**: 0 Arabic sentences have their parts or their full stop at the wrong end, in a full walk-through that includes errors, limits, and reminders.
- **SC-004**: A change to or from Arabic shows on the whole app within 1 second. During a move it loses 0 picks, stops 0 moves, and moves 0 items twice.
- **SC-005**: The first screen drawn has the right language and direction in 100% of opens, for every row of the table in FR-007.
- **SC-006**: 100% of sentences with a count use the right form for each test number in FR-003.
- **SC-007**: In Arabic, 0 controls or letters are cut off, overlapping, or out of reach at a 320-point width with the largest text size.
- **SC-008**: The left-to-right languages show 0 visible changes.
- **SC-009**: Arabic has 0 open review findings when the app first offers it, and the owner completes the checks in [Checking the layout without reading Arabic](#checking-the-layout-without-reading-arabic) with 0 faults.

## Assumptions

- 022 is implemented first. Arabic is offered only when its texts, its review, and the right-to-left layout are all done.
- **Known limit of the review**: AI review can miss unnatural wording, and nobody on the project reads Arabic. Unlike Vietnamese, no person confirms the text before release. The checks above cover the layout and wrong meanings only. Users' reports of wrong texts are fixed in the next release. A look by an Arabic reader is welcome at any time but is not required.
- Official document names, and button names on pages that are in English, stay in English inside Arabic sentences, as in 022.
- The search keeps its matching rules, so different spellings of the same Arabic letter do not match each other. This is a possible later improvement.
- The website, privacy policy, store listing, and platform terms are not translated or mirrored.
- Hebrew, Persian, Urdu, and other right-to-left languages are out of scope as app languages.

### Decisions

Decided on 2026-12-24. The project owner agreed to 3, and left 1 and 2 to research.

| # | Question | Decision | Why |
| --- | --- | --- | --- |
| 1 | Which digits does Arabic use: 0 to 9, or the Arabic-Indic digits (٠ to ٩)? | 0 to 9 | They are understood in every Arabic country, match the numbers on the platforms, and can be checked by someone who does not read Arabic. The Unicode locale data (CLDR 49) also uses 0 to 9 for Arabic with no country, the Emirates, and North Africa from Morocco to Libya. It uses the other digits for Egypt, Saudi Arabia, Iraq, and several others, so users' reports from there may reopen this. |
| 2 | One Arabic for everyone, or versions for countries? | One, in simple modern standard Arabic | It is the usual written form in apps and is understood everywhere. Spoken Arabic differs so much that one country's version can be hard to follow in another. Country versions also multiply the review work. |
| 3 | If the live change fails its device trial, may a change to or from Arabic restart the app, and wait while a move is running? | Yes, as a fallback only | The change is rare, and the move stays safe. The other way is to hold Arabic back until a live change works. |
