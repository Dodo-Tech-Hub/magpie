# Feature Specification: Pinterest Platform

**Feature Branch**: `feature/pinterest-platform`

**Created**: 2026-12-01

**Status**: Draft

**Input**: User description: "Pinterest platform. What can be moved? Limits? Reference to old spec to research what's needed."

**Related**: [004 Platform Picker](../004-multi-platform-picker/spec.md) defines the Automatic and Guided sections of Home. [005 Guided Migration](../005-guided-migration/spec.md) defines the Guided flow this spec reuses. [008 GitHub Platform](../008-github-platform/spec.md) and [013 Bluesky Platform](../013-bluesky-platform/spec.md) are the pattern for an Automatic platform. [011 Reddit Platform](../011-reddit-platform/spec.md) is the pattern for a platform that cannot be Automatic and falls back to Guided. [007 Spotify Platform](../007-spotify-platform/spec.md) was cancelled for access limits; this spec checks Pinterest against the same risks.

## Summary

Pinterest users follow people and boards, and keep their own boards full of saved Pins. This spec answers what Magpie can move from an old Pinterest account to a new one, under which limits, and in which flow.

Pinterest's API can follow people, create boards, and save public Pins to a board for the user, so an Automatic Pinterest is possible in principle. But Pinterest's sign-in needs the app's client secret to finish, with no secret-free option for phone apps (see Feasibility). The constitution forbids a secret in the app and forbids an own server (Principle III, rules 4 and 5). So, under the current constitution, Pinterest ships as a **Guided** platform: the user requests their data from Pinterest on the old account, picks the export file in the app, and works through a checklist of the people and boards they follow. Each row opens the profile or board in the Pinterest app or the browser, where the user taps Follow on the new account. The app never signs in to Pinterest and never calls Pinterest's API.

The project owner decides whether Guided is enough, or whether Pinterest is worth a constitution amendment for an Automatic flow (Clarifications).

## Clarifications

### Session 2026-12-01

- Q: Pinterest's sign-in needs a client secret, which the constitution does not allow in the app or on an own server. Which flow should Pinterest use? → A: [NEEDS CLARIFICATION: Guided now (no amendment, follows only, by hand), Automatic with a constitution amendment for a small token-exchange server (moves follows, boards, and Pins, after Pinterest's app review), or cancel?]

## Feasibility

Checked on 2026-12-01 against Pinterest's official OpenAPI description for API v5 (version 5.32.0, [pinterest/api-description](https://github.com/pinterest/api-description)), Pinterest's developer docs on [access tiers](https://developers.pinterest.com/docs/key-concepts/access-tiers/), [rate limits](https://developers.pinterest.com/docs/reference/rate-limits/), and [authentication](https://developers.pinterest.com/docs/getting-started/set-up-authentication-and-authorization/), and Pinterest's help page [Download your Pinterest data](https://help.pinterest.com/en/article/download-your-pinterest-data). The developer docs site could not be opened from the research environment, so rows marked "unverified" come from search summaries and third-party guides. The plan MUST check each row again with a real developer app and real test accounts.

| Question | Answer | Blocks Automatic? | Blocks Guided? |
| --- | --- | --- | --- |
| Can a phone app sign in without a secret? | No. The token call needs HTTP Basic auth with the client ID and client secret. The API description has no `code_verifier` and no public-client option (no PKCE, no device code). | Yes, under the current constitution (Principle III, rules 4 and 5). A small server that holds the secret and swaps the code for a token would solve it, but needs an amendment. | No. Guided needs no sign-in. |
| Can anyone sign in, or only test users? | New apps start on Trial access. Standard access needs Pinterest's review of a demo video that shows the full sign-in and a live Pinterest call. Community reports say reviews take weeks and are often refused with no clear reason. | Risk. Public release waits on Pinterest's review. | No |
| What can Trial access do? | 1,000 calls per day for the whole app, shared by all users (official rate-limits page, from search summary). Pins and boards created on Trial are visible only to their creator (unverified). | Yes for public release: 1,000 calls a day serves only a few users. | No |
| Does the API cost money? | No. | No | No |
| Can the app read the old account's follows? | Yes, with a sign-in to the old account: people it follows (`user_accounts:read`) and boards it follows. | No | No. Guided reads the export file. |
| Can the app follow a person for the user? | Yes: "Follow user" (`user_accounts:write`). | No | No. The user taps Follow. |
| Can the app follow a board for the user? | No. API v5 has no call to follow a board. | Boards followed stay manual even in Automatic. | No. The user taps Follow on the board. |
| Can the app follow a topic (interest) for the user? | No. API v5 can list followed interests, not follow one. | Topics stay manual. | No |
| Can the app copy the old account's own boards and Pins? | Yes: read the old account's boards and their Pins, create boards on the new account, and save each public Pin to the new board by its ID. Secret boards need extra secret scopes. | No | Not practical by hand. Out of scope for Guided. |
| Can the app block people for the user? | No. API v5 has no block call. | Blocks stay out of scope. | Out of scope |
| Can the user get their own list without the API? | Yes. Settings, Privacy and data, Request your data. Pinterest emails a download link. Third-party guides say the file lists following and followers, boards, and Pins (unverified). | n/a | No, if the plan confirms the file lists people and boards followed. |
| Does the app need the user's password? | No. | No | No |

**Verdict**: Automatic Pinterest is not feasible under the current constitution, and needs Pinterest's app review for public release even with an amendment. Guided Pinterest is feasible and needs no Pinterest developer app, review, or sign-in, if the export lists people and boards followed.

## What can be moved

| Item | In the export? | Guided (this spec) | Automatic (needs amendment) | Verdict for Guided |
| --- | --- | --- | --- | --- |
| People the old account follows | Expected (unverified) | Yes, user taps Follow on the profile | Yes, the app follows | In scope |
| Boards the old account follows (other people's boards) | Expected (unverified) | Yes, user taps Follow on the board | No API. User taps Follow. | In scope, if the export lists them |
| Topics (interests) followed | Not checked | Topic pages have no stable link to give | No API | Out of scope |
| The old account's own boards (names, descriptions, sections) | Expected | User rebuilds each board by hand | Yes, the app creates them | Out of scope. Too much manual work per board. |
| Pins saved on the old account's boards | Expected, as metadata and image links | User saves each Pin again by hand | Yes, public Pins only, by Pin ID | Out of scope. Hundreds of Pins by hand give too little value. |
| Pins the user uploaded (their own content) | Expected | No | Saved by ID while the old account keeps them public; they stay owned by the old account | Out of scope |
| Secret boards and their Pins | Expected | No | Only with secret scopes | Out of scope |
| Blocked people | Not checked | User blocks by hand | No API | Out of scope. Not a follow. |
| Followers (people who follow the old account) | Expected | No. Only they can follow the new account. | No | Not possible |
| Comments, messages, search history, likes | Expected | No | No | Not possible, not a follow |

A Pinterest feature the user can use without Magpie: the old account can invite the new account to each of its boards as a collaborator. The new account then sees the board and its Pins, but the board stays owned by the old account. The guide MAY mention this as a tip for the old account's own boards.

## Limits

| Limit | Value | Applies to | Effect |
| --- | --- | --- | --- |
| Export delivery time | Not fixed. Pinterest emails a link when the file is ready. | Guided | The user requests the data, comes back later, and picks the file. |
| Follows done fast by hand | Pinterest may pause a new account that follows many accounts quickly, as spam protection. No public number (unverified). | Guided and Automatic | The guide tells the user to follow in sittings. Spec 005 saves progress, so the user can stop and continue later. |
| Checklist size | No app limit. Long lists take many sittings. | Guided | Search and saved progress from spec 005. |
| Trial access | 1,000 calls per day for the whole app (all users together). Content created on Trial is visible only to its creator (unverified). | Automatic only | Not usable for a public release. |
| Standard access | 100 calls per second per user per app overall; write calls about 100 per minute per user per app (unverified). | Automatic only | A 1,000-item move would take at least 10 minutes. |
| App review | Demo video of the full sign-in and live Pinterest calls; weeks, often refused. | Automatic only | Blocks public release until approved. |

## How the screens connect

Pinterest uses the shared Guided flow from spec 005 with no new screens.

```mermaid
flowchart TD
    Home["Home"] -->|Tap the Pinterest card in Guided| Intro["1. Intro"]
    Home -->|Pinterest card with Continue note| Check
    Intro --> Data["2. Get your data<br/>Request your data on the old account"]
    Data -->|Wait for Pinterest's email, download the file| PickFile["Pick file"]
    PickFile -->|Right file| Check["3. Checklist<br/>People and boards"]
    PickFile -->|Wrong or empty file| Data
    Check -->|Tap a name| Other["Profile or board<br/>in the Pinterest app or browser"]
    Other -->|User taps Follow, comes back| Check
    Check -->|Every row ticked or skipped| Done["Finished: totals"]
```

## How a Pinterest move works, from start to end

```mermaid
sequenceDiagram
    actor User
    participant App as Magpie
    participant Pinterest as Pinterest app or browser

    Note over User,Pinterest: 1. Get the data (old account)
    User->>Pinterest: Settings, Privacy and data, Request your data
    Pinterest-->>User: Email with a download link, later
    User->>App: Pick file
    App->>App: Read the file on the phone, list people and boards followed
    App->>User: Checklist

    Note over User,Pinterest: 2. Follow on the new account
    User->>Pinterest: Switch to the new account
    loop For each row
        User->>App: Tap the name
        App->>Pinterest: Open the profile or board link
        User->>Pinterest: Tap Follow
        User->>App: Come back, tick the row
    end
    App->>User: Finished: totals
```

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Get my Pinterest list into the app (Priority: P1)

A user wants to move what they follow from an old Pinterest account to a new one. They tap the Pinterest card in the Guided section. The intro says what will happen and that the app never signs in to Pinterest or taps Follow for them. The get-your-data screen shows numbered steps with pictures to request their data on the old account. When Pinterest's email arrives, the user downloads the file, taps Pick file, and the checklist opens with every person and board the old account follows.

**Why this priority**: Without the list, there is nothing to move.

**Independent Test**: With a real export from a test account that follows 10 people and 4 boards, pick the file and confirm the checklist shows 14 rows with the right names and kinds. Pick an unrelated file and confirm the app says in plain words that this is not a Pinterest export.

**Acceptance Scenarios**:

1. **Given** the Pinterest card is ready, **When** Home shows, **Then** it is in the Guided section and not in Automatic.
2. **Given** the user opens the Pinterest card, **When** the intro shows, **Then** it says the app never asks for the Pinterest password, never signs in to Pinterest, and never taps Follow.
3. **Given** the user is on get-your-data, **When** they read the steps, **Then** the steps match Pinterest's current wording, each with a picture and a text alternative, and they say the file can take some time to arrive by email.
4. **Given** the user picks the Pinterest export, **When** the app reads it, **Then** the checklist lists each followed person and each followed board once, with no duplicates.
5. **Given** the user picks a file that is not a Pinterest export or lists nothing followed, **When** the app reads it, **Then** the app says so in plain words and the user stays on get-your-data.

---

### User Story 2 - Follow people and boards on the new account (Priority: P1)

The user works through the checklist. Tapping a person opens their profile, and tapping a board opens the board, in the Pinterest app, or in the browser when the app is not installed. The user checks that the new account is the one signed in, taps Follow, comes back, and ticks the row.

**Why this priority**: This is the move itself.

**Independent Test**: With the Pinterest app installed and signed in to the new account, tap 3 person rows and 2 board rows, follow each, tick them, and confirm the new account now follows them. Uninstall the Pinterest app and confirm a row opens in the browser.

**Acceptance Scenarios**:

1. **Given** the checklist shows, **When** the user taps a person's name, **Then** the profile opens in the Pinterest app, or the browser when the app is not installed.
2. **Given** the checklist shows, **When** the user taps a board's name, **Then** the board opens in the same way.
3. **Given** the checklist shows, **When** the user reads its note, **Then** it reminds them to switch to the new account in the Pinterest app before following, and to follow in sittings rather than all at once.
4. **Given** the user ticks or skips rows, **When** they look at the progress bar, **Then** it shows the count of ticked and skipped rows against the total.
5. **Given** a move ran, **When** the user checks the old account, **Then** nothing on it has changed.

---

### User Story 3 - Stop and continue later (Priority: P2)

A user who follows hundreds of people and boards stops halfway, closes the app, and comes back days later. The Pinterest card shows a Continue note with the count left, and tapping it opens the checklist where they left it.

**Why this priority**: Long lists take more than one sitting, and Pinterest may pause fast follows. Spec 005 already provides this, so Pinterest only needs to use it.

**Independent Test**: Tick 5 of 20 rows, close the app, open it, and confirm the Pinterest card shows 15 left and the 5 ticks are kept.

**Acceptance Scenarios**:

1. **Given** the user ticked some rows, **When** they close and open the app, **Then** every tick and skip is still there.
2. **Given** Pinterest has an unfinished checklist, **When** Home shows, **Then** the Pinterest card shows a Continue note with the count of open rows.

---

### Edge Cases

- A followed person deleted or deactivated their account, or a followed board was deleted or made secret after the export: the link opens Pinterest's own page for it. The user taps Skip. The app does not check this, because it does not call Pinterest.
- A followed person changed their username after the export: the old link may not open the profile. The row keeps the display name from the export so the user can search for it in Pinterest, and the user taps Skip if it is not found.
- The old account follows a person and also some of that person's boards: the checklist shows the person and each board as separate rows, because Pinterest treats them as separate follows.
- The export counts board follows as implied person follows: the app lists only follows the export marks as made by the user, where the export tells them apart.
- The old account follows nothing: the app says the file lists no people or boards followed, and the user stays on get-your-data.
- The user picks the export of the new account by mistake: the app cannot tell which account a file came from. The checklist shows what that file lists. The guide tells the user to request data on the old account.
- The Pinterest app is signed in to the old account: the user may follow on the wrong account. The app cannot check this and only reminds the user (spec 005, FR-014).
- Pinterest pauses the new account for following too fast: the user stops, and continues later from the saved progress. The note in User Story 2 aims to prevent this.
- The old account is a business account: the export path is the same, and business and personal accounts each need their own request (Pinterest help page).
- The export is a zip: the app reads it as spec 005 says for zip exports, or the guide tells the user how to unzip it.
- Pinterest changes its export layout: the app says the file is not the expected export, and the owner updates the reader. The guide can be updated without an app release (spec 005, FR-021).
- The owner later amends the constitution for an Automatic flow: Pinterest moves to the Automatic section by changing its section in the list of platforms (spec 004), and a new spec covers the Automatic flow, using the research in this spec.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-PI-001**: The Pinterest card MUST appear in the Guided section of Home through the one list of platforms (spec 004, FR-001), only once its guide and file reader are ready and checked against a real export (spec 005, FR-001). It MUST NOT appear in the Automatic section.
- **FR-PI-002**: Tapping the Pinterest card MUST open the shared Guided flow (spec 005, FR-002) with Pinterest's guide text, pictures, file reader, and link rules. Pinterest MUST NOT get Pinterest-only screens.
- **FR-PI-003**: The get-your-data screen MUST show numbered steps to request data on the old account from Pinterest's "Request your data" page, MUST say that Pinterest sends the file by email after some time, and MUST offer Pick file.
- **FR-PI-004**: The file reader MUST read the people and the boards the old account follows. It MUST list each once, MUST tell people apart from boards, and MUST ignore every other part of the export (Pins, own boards, followers, comments, messages, search history).
- **FR-PI-005**: Each person row MUST link to that person's profile, and each board row MUST link to that board's page, as normal web links on Pinterest's site, so the phone opens the Pinterest app when it is installed and the browser when it is not (spec 005, FR-010).
- **FR-PI-006**: Person rows and board rows MUST look different by an icon and a word, not by color alone. A board row MUST show the board name and its owner's name.
- **FR-PI-007**: The checklist note MUST remind the user to switch to the new account in the Pinterest app before tapping Follow, and to follow in sittings because Pinterest may pause accounts that follow too fast.
- **FR-PI-008**: The app MUST NOT sign in to Pinterest, call Pinterest's API, ask for or keep the Pinterest password, or tap Follow for the user (spec 005, FR-012 and FR-013).
- **FR-PI-009**: The export MUST be read on the phone only and MUST NOT be uploaded (spec 005, FR-006). The app MUST keep only the names and links of the listed people and boards and their tick state, and MUST NOT keep other parts of the export.
- **FR-PI-010**: Settings MUST say that Magpie is not made by or linked with Pinterest. The Pinterest logo MUST be the official mark, unmodified, used only to name the platform.
- **FR-PI-011**: The feature MUST work the same way on Android and iOS, following spec 005's Platform differences table.
- **FR-PI-012**: Pinterest MUST have a limits page (spec 009) that says the export takes time to arrive, that Pinterest may pause fast follows, and that boards, Pins, topics, and blocks cannot be moved and why.

### Key Entities *(include if feature involves data)*

Pinterest adds no new entity. It uses spec 005's entities.

- **Platform**: Pinterest is a new entry in the list of platforms, in the Guided section.
- **Follow Item**: One followed person or followed board from the export, with its name, its kind (person or board), its link, and for a board its owner's name.

## Pinterest section *(platform-specific)*

- **Data request page**: Pinterest's Settings, Privacy and data, Request your data, Start request. The user must be signed in to the old account. Personal and business accounts are separate and each needs its own request. The guide gives the exact steps and current wording.
- **Delivery**: Pinterest emails a download link when the file is ready. The time is not fixed; the guide says to come back when the email arrives.
- **Format**: not confirmed. Third-party guides describe a download with JSON or HTML files, including a following list. The plan MUST name the files the reader uses after checking a real export, and MUST confirm that followed boards are listed. If the export does not list followed boards, board rows are dropped from scope and the spec is updated.
- **Links**: people at `https://www.pinterest.com/<username>/`, boards at `https://www.pinterest.com/<username>/<board-slug>/`. The plan MUST check that these open the Pinterest app on Android and iOS.
- **No network use**: Pinterest adds no host to the app's network use. Only the guide fetch from spec 005 (FR-021) applies.

### Automatic Pinterest, for the record *(not built by this spec)*

Kept so a later spec does not repeat the research. API v5, checked 2026-12-01.

| Job | Call | Scope | Rate-limit group |
| --- | --- | --- | --- |
| Read people followed (old) | `GET /v5/user_account/following` (`explicit_following=true` leaves out people implied by board follows) | `user_accounts:read` | `org_read` |
| Read boards followed (old) | `GET /v5/user_account/following/boards` | `user_accounts:read` | `org_read` |
| Read own boards and Pins (old) | `GET /v5/boards`, `GET /v5/boards/{id}/pins` | `boards:read`, `pins:read` (plus `*_secret` for secret boards) | `org_read` |
| Follow a person (new) | `POST /v5/user_account/following/{username}` | `user_accounts:write` | `org_write` |
| Create a board (new) | `POST /v5/boards` | `boards:read`, `boards:write` | `org_write` |
| Save a public Pin to a board (new) | `POST /v5/pins/{pin_id}/save` | `boards:read`, `boards:write`, `pins:read`, `pins:write` | `org_write` |
| Follow a board, follow a topic, block | None | n/a | n/a |

- **Sign-in**: OAuth 2.0 Authorization Code at `https://www.pinterest.com/oauth/`, token at `https://api.pinterest.com/v5/oauth/token` with HTTP Basic auth (client ID and secret). No PKCE. Refresh tokens last 60 days and renew.
- **Scopes are coarse**: `user_accounts:write` is described as "Update your user accounts and followers", wider than "follow people". The access list on Pinterest's page will be broader than Principle III, rule 1 prefers.
- **Hosts**: `www.pinterest.com` (sign-in page), `api.pinterest.com`, and Pinterest's image CDN `i.pinimg.com`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A user who follows 50 people and boards can go from picking the export file to a full checklist in under 10 seconds.
- **SC-002**: The checklist lists 100% of the people and boards followed in a real test export, each once, with the right kind.
- **SC-003**: 10 out of 10 sampled rows open the right profile or board in the Pinterest app when it is installed, and in the browser when it is not, on both Android and iOS.
- **SC-004**: A user can follow 50 people and boards on the new account from the checklist in under 15 minutes.
- **SC-005**: Adding Pinterest needs no change to Home beyond the new entry in the list of platforms (spec 004, SC-003), and no new screen.
- **SC-006**: The app sends no request to any Pinterest host while the Pinterest flow runs.

## Assumptions

- Pinterest reuses the Guided flow from spec 005. Spec 005 is still a Draft, so Pinterest ships only after the Guided flow is built.
- Pinterest's export lists the people and boards the old account follows. This is unverified and is the plan's first check; if followed boards are missing, board rows leave scope.
- Profile and board web links open the Pinterest app when it is installed.
- Boards, Pins, topics, and blocks stay out of scope for Guided, because moving them by hand gives too little value.
- Followers cannot be moved. The finished screen does not promise it.
- Pinterest is free and needs no developer app for the Guided flow.

## What the project owner needs to do

1. **Answer the flow question** in Clarifications: Guided now, Automatic with a constitution amendment, or cancel.
2. **Test accounts**: have an old Pinterest account that follows at least 10 people and 4 boards, and a new one.
3. **Export sample**: request the data on the old test account and share the downloaded file with the developer (not committed), so the plan can confirm its layout.
4. **Only if Automatic is chosen**: create a Pinterest developer app (needs a Pinterest business account), amend the constitution for a token-exchange server, and record a demo video for Standard access review. Never commit the client secret.
