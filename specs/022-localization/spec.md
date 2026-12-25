# Feature Specification: App Languages

**Feature Branch**: `feature/localization`

**Created**: 2026-12-20

**Status**: In progress

**Input**: User description: "The feature is to add localization system. Initially, this app supports UK English and Vietnamese."

**Related**: [002 Theme and Settings](../002-theme-settings/spec.md) defines Settings, the Light, Dark, and Auto choice this feature copies, and what "Delete all my data" resets. [001 Subscription Migration](../001-subscription-migration/spec.md) defines saved progress, row states, and reminders. [010 Adaptive Layout](../010-adaptive-layout/spec.md) defines size classes and large text rules.

## Summary

Today every text in Magpie is in English. This feature lets the app speak more than one language, starting with UK English and Vietnamese, then Spanish, French, Brazilian Portuguese, Hindi, and Traditional Chinese. The app follows the phone's language by default, and the user can pick a language by hand in Settings. A change shows right away and never disturbs a running move. Adding another language later means adding its texts and its name to the list of languages, with no change to the screens.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Use the app in Vietnamese (Priority: P1)

A person whose phone is in Vietnamese opens Magpie. Every text the app shows is in Vietnamese, from Home through sign-in, picking, and moving, with nothing to set up.

**Why this priority**: This is the value of the feature. A Vietnamese reader can finish a whole move without knowing English.

**Independent Test**: Set the phone to Vietnamese, install the app, and complete a move on each ready platform. Every text the app owns is in Vietnamese.

**Acceptance Scenarios**:

1. **Given** a fresh install on a phone set to Vietnamese, **When** the user opens the app, **Then** the first screen drawn is in Vietnamese.
2. **Given** the app is in Vietnamese, **When** the user goes through From, Pick, and To, **Then** all titles, buttons, hints, counts, row states, dialogs, and errors are in Vietnamese.
3. **Given** the app is in Vietnamese and a screen reader is on, **When** the user moves over any control, **Then** its spoken label is the Vietnamese one.
4. **Given** a fresh install on a phone set to any kind of English, **When** the user opens the app, **Then** the app is in UK English.
5. **Given** a fresh install on a phone whose languages are all unsupported, **When** the user opens the app, **Then** the app is in UK English.

---

### User Story 2 - Pick a language by hand (Priority: P2)

A user wants Magpie in a different language from the phone. They open Settings, open the Language list, see Auto and every language, and tap one. The app changes at once and remembers the choice.

**Why this priority**: Many Vietnamese speakers keep their phone in English, and the reverse also happens. Story 1 already works without this, so it comes second.

**Independent Test**: On a phone in English, open Settings, open the Language list, and tap Tiếng Việt. The whole app changes. Close and reopen it, and it is still in Vietnamese.

**Acceptance Scenarios**:

1. **Given** the app is in English, **When** the user picks Tiếng Việt in the Language list, **Then** Settings and every other screen change to Vietnamese with no restart.
2. **Given** the user chose Tiếng Việt, **When** the app is closed and opened again, **Then** the first screen drawn is in Vietnamese.
3. **Given** the user chose a language by hand, **When** the phone's language changes, **Then** the app's language does not change.
4. **Given** the user chose a language by hand, **When** the user picks Auto, **Then** the app goes back to following the phone.
5. **Given** the app is in a language the user cannot read, **When** they open Settings, **Then** they can find the Language list by its icon, and their own language because each one is written in its own language.

---

### User Story 3 - Change language in the middle of a move (Priority: P2)

A user changes the language while a move is running or while a progress is saved for later. The move goes on, and saved rows and reminders use the new language.

**Why this priority**: A move can last for days. Mixed languages, or a lost move, would break trust in the app.

**Independent Test**: Start a move, change the language in Settings, and go back. The move is still running, the picks are the same, and all rows are in the new language.

**Acceptance Scenarios**:

1. **Given** a move is running, **When** the user changes the language, **Then** the move is not paused, stopped, or repeated, and its texts show in the new language.
2. **Given** a saved progress has rows with a reason, such as "Account was deleted.", **When** the user changes the language and opens it, **Then** the reasons show in the new language.
3. **Given** a reminder is waiting to be shown, **When** the user changes the language, **Then** the reminder arrives in the new language, once, at the same time as planned.

---

### Edge Cases

- **Several phone languages**: in Auto, the app uses the first language in the phone's ordered list that it supports. French first and Vietnamese second gives Vietnamese.
- **Regions**: any English (US, Australia, and others) gives UK English. The same rule holds for Vietnamese, Spanish, French, Portuguese, and Hindi. All Portuguese gives Brazilian Portuguese.
- **Chinese**: Chinese in the Traditional script, or from Taiwan, Hong Kong, or Macau with no script named, gives Traditional Chinese. Simplified Chinese is not supported, so the app goes on to the next language in the phone's list.
- **Phone language changes while the app is in Auto**: the app uses the new language when the user returns to it. A reminder that was already planned keeps its old language until the app is next opened.
- **The saved choice cannot be read**: the app uses Auto and shows no error.
- **A text has no translation**: the app shows the UK English text, never an empty space or an internal name.
- **Names from the user's account** (channels, playlists, repositories, people, usernames) are never translated or changed, even when they match a word the app translates.
- **Copies made on the new account**, such as a playlist, keep the same name in every language.
- **A message on screen at the moment of the change** (a notice or a reload result) shows in the new language or is cleared. It does not stay in the old language.
- **Text typed into a box**, such as a username or a search, stays as typed.
- **Rows saved before the update that brings this feature**: their reasons may stay in English, because only the finished English sentence was saved.
- **Longer text**: labels that are longer than the English ones wrap and do not push controls off the screen.
- **Screens the app does not own** (platform sign-in pages, the phone's permission box, linked web pages) use the language chosen by the phone or the website.

## Requirements *(mandatory)*

### Functional Requirements

**Languages**

- **FR-001**: The app MUST support the languages below. UK English and Vietnamese come first. Each of the others is offered as soon as its review is done (FR-004), and none waits for another.

| Language | Name shown in the app |
| --- | --- |
| UK English | English |
| Vietnamese | Tiếng Việt |
| Spanish | Español |
| French | Français |
| Brazilian Portuguese | Português (Brasil) |
| Hindi | हिन्दी |
| Traditional Chinese | 繁體中文 |

- **FR-002**: Every text the app owns MUST exist in every offered language: titles, buttons, hints, placeholders, counts, row states, reasons, notices, errors, dialogs, reminders, platform notices, and accessibility labels and hints.
- **FR-003**: English text MUST use UK spelling and wording.
- **FR-004**: Text in every language MUST use simple, everyday words and short sentences, as the constitution asks. Text MUST be natural and use the full writing of the language, such as Vietnamese tone marks. Each language MUST be reviewed before the app offers it. The project owner reviews Vietnamese. Each other language is reviewed by two independent AI agents from different providers that did not write it. A finding they disagree on goes to the project owner.
- **FR-005**: The names Magpie, YouTube, GitHub, Bluesky, and Google, official document names, and names that come from the user's account MUST NOT be translated.
- **FR-006**: A sentence that contains a name or a number MUST be written as a whole for each language, so its word order and its singular and plural forms are right. For example, "1 channel" and "2 channels" in English are "1 kênh" and "2 kênh" in Vietnamese. In French, zero takes the singular form.
- **FR-007**: If a text is missing in the chosen language, the app MUST show the UK English text.
- **FR-008**: A missing translation MUST be found by the project's automatic checks before a release, not by users.
- **FR-009**: Adding a language MUST need only its texts and one new entry in the list of languages, with no change to any screen or to the move logic.

**Choosing the language**

- **FR-010**: Settings MUST show the current choice in one row. Tapping the row MUST open the list in place, with Auto first and then every offered language, and the current choice clearly marked. Picking one MUST close the list. Each language MUST be written in its own language in every app language. Only Auto is translated.
- **FR-011**: Auto MUST be the default. The language shown MUST follow the table below.

| Choice | Phone's ordered languages | App language |
| --- | --- | --- |
| English | Any | UK English |
| Any other language | Any | That language |
| Auto | At least one supported language | The first supported one in the list |
| Auto | No supported language | UK English |

- **FR-012**: The app MUST remember the choice on the device and use it before the first screen is drawn, so the user does not see a flash of the other language.
- **FR-013**: In Auto, the app MUST use a changed phone language by the time the user is back in the app.
- **FR-014**: "Delete all my data" MUST also remove the language choice, so the app goes back to Auto.
- **FR-015**: The language section MUST have an icon that suggests language. Flags MUST NOT be used, because a flag stands for a country and not a language. Every choice MUST have an accessibility label and say if it is chosen.

**Changing the language**

- **FR-016**: A change MUST show on every screen right away, with no restart.
- **FR-017**: A change MUST NOT lose or alter the user's step, picks, typed text, sign-ins, or saved progress, and MUST NOT pause, stop, start, or repeat a move.
- **FR-018**: Row states and reasons in saved progress MUST show in the current language, whichever language was in use when they were saved. Rows saved before this feature are the only exception (see Edge Cases).
- **FR-019**: When the app's language changes, reminders that are already planned MUST change to the new language and keep their time. No reminder may be lost or doubled.

**Layout, platforms, and privacy**

- **FR-020**: Every screen MUST meet the adaptive layout rules in every offered language, including a 320-point-wide window and the largest system text size. The open list shows one language per row and scrolls with Settings. The default centred column applies in every size class and orientation.
- **FR-021**: The feature MUST behave the same on Android and iOS, apart from the differences listed under Platform notes.
- **FR-022**: All languages MUST ship inside the app and work offline. The feature MUST NOT add a network call, a device permission, or any data collection.
- **FR-023**: On a fresh installation, show the language picker after the splash screen and before Home. Offer Auto and each language by its native name without flags. A tap saves the choice and opens Home. Repeat the prompt only if the app closed before a choice was made. Existing installations skip this step.

### Settings layout

The new block sits directly below Look. It is a list that opens in place, because there are more than 5 choices. Closed, it is one row.

```text
+------------------------------------------+
|                                        < |
+------------------------------------------+
| Settings                                 |
|------------------------------------------|
| Look                                     |
| [ Light ]     [ Dark ]     [x Auto ]     |
|------------------------------------------|
| (language icon) Language                 |
| [ Auto                               v ] |
|   [x] Auto                               |
|   [ ] English                            |
|   [ ] Tiếng Việt                         |
|   [ ] Español                            |
|   [ ] Français                           |
|   [ ] Português (Brasil)                 |
|   [ ] हिन्दी                               |
|   [ ] 繁體中文                           |
|------------------------------------------|
| Delete all my data                       |
| Privacy policy                           |
+------------------------------------------+
```

### Platform notes

- **Android and iOS**: both let the user set a language for one app in the phone's own settings on recent versions. In Auto, the app follows the language the phone reports for Magpie. A choice made by hand inside Magpie wins over it.
- **Android**: the phone's language can change while the app stays open in the background. FR-013 applies when the user returns.
- **iOS**: the phone usually closes apps when its language changes. FR-013 then applies at the next open.

### Key Entities

- **Language**: a language the app can show. It has a name written in that language and a full set of texts. UK English is also the fallback.
- **Language choice**: the user's pick: Auto or one language. There is one per device, stored only on the device. The default is Auto.
- **App language**: the language on screen. It comes from the language choice, and from the phone's languages when the choice is Auto.

```mermaid
erDiagram
    LANGUAGE-CHOICE ||--|| APP-LANGUAGE : "decides"
    PHONE-LANGUAGES ||--o{ APP-LANGUAGE : "used when Auto"
    APP-LANGUAGE }o--|| LANGUAGE : "is one of"
```

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of the texts the app owns are available in every offered language, with 0 English sentences seen in a full Vietnamese walk-through of every ready platform, including errors and limits.
- **SC-002**: A user can change the language in 3 taps from any screen with the Settings icon, and the whole app changes within 1 second.
- **SC-003**: The first screen drawn is in the right language in 100% of opens.
- **SC-004**: Changing the language during a move loses 0 picks, stops 0 moves, and moves 0 items twice.
- **SC-005**: In every offered language, 0 controls are cut off, overlapping, or out of reach at a 320-point width with the largest text size.
- **SC-006**: Each language has 0 open review findings when the app first offers it, and the project owner completes a move in Vietnamese and finds 0 texts wrong or confusing.
- **SC-007**: A trial extra language can be added without changing any screen.

## Assumptions

- The user's request names the languages but not how to choose one. Auto plus a choice in Settings is used because the theme already works that way.
- The label is "English", not "English (UK)", because it is the only English the app has.
- Counts stay as plain digits, as today. The app shows no dates, times, or prices, so their formats are not part of this feature.
- Pick's search keeps its current matching rules. Finding "nhạc" by typing "nhac" is a possible later improvement.
- The website, privacy policy, limit pages, store listing, and platform terms stay in their current language. Links open the same pages in every language.
- All these languages read left to right. Arabic is among the most spoken languages, but right-to-left languages need their own spec for layout, so it is left out for now.
- Traditional Chinese uses Taiwan wording. Simplified Chinese is left out by the project owner's choice.
- Platforms added later must bring their texts in every supported language.
- Someone fluent in Vietnamese, such as the project owner, is available to review the text before release. The project owner chose AI review for the other languages, because the texts are short and simple. Its known limit is that it can miss unnatural wording that a fluent speaker would notice, so users' reports of wrong texts are fixed in the next release.
- The constitution says user-facing text lives in one named file. The plan must decide where each language's texts live and, if that rule no longer fits, propose a change to the constitution.
