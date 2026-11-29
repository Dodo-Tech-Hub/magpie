# Feature Specification: YouTube Playlists

**Feature Branch**: `feature/youtube-playlists`

**Created**: 2026-11-29

**Status**: Implemented

**Input**: User description: "YouTube playlist migration: let the user copy their playlists from the source account to the target account, in addition to channel subscriptions. Spec 001 (subscription-migration) left playlists out of scope as a candidate for a later feature."

**Related**: [001 Subscription Migration](../001-subscription-migration/spec.md) defines the YouTube flow, the daily limit, saved progress, and the reminder, and left playlists out of scope. [008 GitHub Platform](../008-github-platform/spec.md) defines Pick sections per kind (FR-GH-003, FR-GH-023, FR-GH-024), which this feature reuses. [009 Limit Reasons](../009-limit-reasons/spec.md) defines the reason sentence shown when a move stops at a limit. [020 Pick Reload](../020-pick-reload/spec.md) (branch `feature/pick-reload`) adds a Reload button on Pick; a reload MUST NOT change the saved video list of a playlist whose copying has started (FR-PL-017).

## Summary

Today the YouTube flow moves only channel subscriptions. This feature adds a second kind of item to the same flow: the playlists the user made on the old account. On Pick, YouTube shows two sections, "Channels" and "Playlists". Playlists start unpicked; the user ticks the ones they want. When the user taps Move, the app makes a copy of each picked playlist on the new account, with the same name (plus a number if that name is already taken there), description, privacy, and videos in the same order.

No new screen and no new sign-in access is added. The old account keeps read-only access, and the new account keeps the access it already has.

Playlists are much heavier on the daily limit than channels: each playlist and each video in it costs as much as one channel. So a move with playlists often runs over several days. The existing daily limit, saved progress, reminder, and Continue handle this. A playlist that is only partly copied when the limit is reached is finished on Continue, in the same copy, with no duplicates.

## Clarifications

### Session 2026-11-29

- Q: The new account already has a playlist with the same name as an old one. What does the app do? → A: It always makes a new copy, and adds a number to the copy's name so the two are easy to tell apart, for example "Music (2)". The playlist that was already there is not touched (FR-PL-020).
- Q: Are playlists picked by default, like channels? → A: No. Playlists start unpicked, because each video uses the daily limit that all users share. The user ticks the ones they want, or uses the All box of the Playlists section (FR-PL-005).
- Q: On Continue, does the app read the half copy on the new account to find where to go on, or trust its saved count of added videos? → A: It trusts the saved count only, to save quota. If the app stops after YouTube added a video but before the app saved the count, that one video can appear twice in the copy. This is rare and accepted (FR-PL-018, SC-003).
- Q: After copying of a playlist starts, which video list does Continue use if the old playlist changes later and Pick reloads? → A: The video list saved when copying started stays fixed. A reload refreshes only playlists that have not started (FR-PL-017).
- Q: If the user unpicks a playlist that is half copied, what happens to the half copy on the new account? → A: The half copy stays as it is. Continue skips that playlist. If the user picks it again later, Continue goes on with the same copy (FR-PL-027).
- Q: May the app load playlist pictures from a new host? → A: Yes. `i.ytimg.com` (playlist pictures) and `yt3.ggpht.com` (channel pictures, used before but never listed) are listed as picture-only hosts (FR-PL-022).

## Feasibility

| Question | Answer | Blocks the feature? |
| --- | --- | --- |
| Can the app read the old account's playlists? | Yes, with the read-only access the old account already gives. This includes private and unlisted playlists the user made. | No |
| Can the app make a playlist and add videos on the new account? | Yes, with the access the new account already gives. | No |
| Does it need new access? | No. | No |
| Can the app read or copy playlists the user saved from other channels? | No. YouTube offers apps no way to list or save them. | Not offered. See Assumptions. |
| Can the app read Watch Later? | No. YouTube returns it empty to apps. | Not offered. See Assumptions. |
| Is the daily limit a problem? | Yes, the main risk. Making a playlist and adding one video each cost the same as following one channel (about 200 per day for all users together). A 100-video playlist uses about half of one day. | No, but large moves take several days. The existing pause and Continue handle it. |
| Can the copy keep the video order? | Yes, if videos are added one by one in the old order. | No |

## How the screens connect

Nothing new on Home, From, or To. Pick gains a "Playlists" section.

```mermaid
flowchart TD
    From["From: sign in to old account"] --> Pick
    To["To: sign in to new account"] --> Pick
    Pick["Pick: section Channels, section Playlists<br/>search, All, counter"] -->|"Move 12 channels and 3 playlists"| Moving["Rows update in place:<br/>channels first, then playlists"]
    Moving -->|All done| Summary["Summary on Pick"]
    Moving -->|Daily limit reached| Paused["Rows show Tomorrow.<br/>A half-copied playlist shows how far it got."]
    Paused -->|Reminder, then Continue| Moving
```

## How a playlist is copied

```mermaid
sequenceDiagram
    actor User
    participant App
    participant API as Platform API
    User->>App: Tap Move
    loop Each picked channel
        App->>API: Follow channel
    end
    loop Each picked playlist
        App->>API: Make playlist on new account (name, description, privacy)
        API-->>App: New playlist
        Note over App: Remember the new playlist for this progress
        loop Each video, in old order
            App->>API: Add video to the new playlist
            API-->>App: Added, or cannot add (deleted or private)
        end
    end
    alt Daily limit reached
        API-->>App: Limit reached
        App->>User: Rows show Tomorrow. Reminder later.
        User->>App: Continue
        Note over App: Go on with the next video of the same new playlist
    end
    App->>User: Summary
```

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Copy my playlists to the new account (Priority: P1)

A user has playlists on the old account. After sign-in to the old account, Pick shows their channels and, in a second section, their playlists, each with a picture, name, and number of videos. The user picks playlists, signs in to the new account, and taps Move. Each picked playlist row shows its progress in place, and when done the new account has a copy of each picked playlist with the same name, description, privacy, and videos in the same order.

**Why this priority**: This is the feature. Without it nothing else in this spec has value.

**Independent Test**: Use an old account with 2 playlists of 5 videos each and a new account with no playlists. Pick both, tap Move, and check that the new account has 2 playlists with the same names, privacy, and videos in the same order.

**Acceptance Scenarios**:

1. **Given** the old account has channels and playlists, **When** Pick opens, **Then** it shows a "Channels" section and a "Playlists" section, each with its item count, and each playlist row shows a picture, name, and number of videos, for example "24 videos".
2. **Given** Pick opens for the first time for this account pair, **When** the user looks at the rows, **Then** all channels are picked and no playlist is picked.
3. **Given** the old account has playlists but follows no channels, **When** Pick opens, **Then** it shows only the playlists, as a plain list with no heading.
4. **Given** 12 channels and 3 playlists are picked and both accounts are signed in, **When** the user looks at the Move button, **Then** it reads "Move 12 channels and 3 playlists".
5. **Given** a move with playlists is running, **When** a playlist is being copied, **Then** its row shows "Moving… 8 of 24 videos" and the count goes up as videos are added.
6. **Given** a playlist was copied, **When** the user opens it on the new account, **Then** it has the same name (or the name with a number, see User Story 5), description, and privacy (public, unlisted, or private) as the old one, and the same videos in the same order.
7. **Given** a move has channels and playlists, **When** it runs, **Then** all picked channels are moved first, then the playlists in the order shown on Pick.

---

### User Story 2 - Finish a big playlist over several days (Priority: P1)

A user picks a playlist with 300 videos. The daily limit is reached part way. The row shows how far it got, the user gets the reminder when the limit resets, taps Continue, and the app goes on adding videos to the same copy on the new account, from where it stopped.

**Why this priority**: Playlists use the daily limit fast, so many users hit it. Without a clean resume they would get half playlists or duplicate copies, which is worse than nothing.

**Independent Test**: Simulate the daily limit after 10 videos of a 30-video playlist. Check the row, simulate the reset, tap Continue, and check the new account has one playlist with all 30 videos in order and no video twice.

**Acceptance Scenarios**:

1. **Given** a playlist is being copied, **When** the daily limit is reached, **Then** its row shows "Tomorrow · 10 of 30 videos" and the other waiting rows show "Tomorrow".
2. **Given** a playlist stopped part way, **When** the user taps Continue, **Then** the app adds the remaining videos to the same copy on the new account, and does not make a second copy.
3. **Given** a playlist stopped part way, **When** the user closes and reopens the app, **Then** the row still shows how many videos were added, and Continue goes on from there.
4. **Given** the user deleted the half-made copy on the new account before Continue, **When** Continue reaches that playlist, **Then** the app makes a new copy and starts that playlist again from the first video.
5. **Given** a playlist was fully copied, **When** the user taps Continue on the same progress, **Then** that playlist is not touched again.

---

### User Story 3 - Videos that cannot be added (Priority: P2)

Some videos in an old playlist are deleted, private, or blocked. The app skips them, keeps going, and tells the user how many could not be added, on the playlist row.

**Why this priority**: Long-lived playlists almost always contain a few dead videos. Without this, one dead video would make the whole playlist look failed.

**Independent Test**: Use a playlist with 10 videos where 2 are deleted. Move it and check the copy has 8 videos in order and the row says 2 could not be added.

**Acceptance Scenarios**:

1. **Given** a playlist has deleted or private videos, **When** it is copied, **Then** those videos are skipped and the rest are added in order.
2. **Given** some videos were skipped, **When** the playlist is done, **Then** its row shows "Moved" with a note such as "2 videos couldn't be added".
3. **Given** the playlist itself cannot be made on the new account, **When** the move reaches it, **Then** its row shows "Couldn't move" and the move goes on with the next item.

---

### User Story 4 - Pick playlists fast (Priority: P2)

Search, the All checkbox, the counter, and each section's own All checkbox work across channels and playlists, as they do for sections on other platforms.

**Why this priority**: Users with many playlists need it, but a short list works without it.

**Independent Test**: With 50 channels and 10 playlists, search for a word that matches one channel and one playlist, use the Playlists section's All, and check the counter.

**Acceptance Scenarios**:

1. **Given** Pick has both sections, **When** the user types in the search box, **Then** channels and playlists whose names match are shown, each in its section.
2. **Given** both sections are shown, **When** the user taps the All checkbox of the Playlists section, **Then** all shown playlists that can be picked become picked, and channels do not change.
3. **Given** any picks change, **When** the user looks at the counter, **Then** it counts channels and playlists together, for example "15 of 360 picked".
4. **Given** both sections are shown, **When** the user taps a section heading, **Then** that section collapses or opens, as on other platforms.

---

### User Story 5 - Keep names apart on the new account (Priority: P3)

The new account may already have a playlist with the same name as an old one, for example "Music". The app still makes a new copy, and gives it the name with a number, for example "Music (2)", so the user can tell the two apart. The playlist that was already there is not touched.

**Why this priority**: It avoids mixing videos into a playlist the user already has, and avoids two playlists with the same name, but the move works without it.

**Independent Test**: Use a new account that already has playlists named "Music" and "Music (2)". Copy an old playlist named "Music" and check the copy is named "Music (3)" and the other two are unchanged.

**Acceptance Scenarios**:

1. **Given** the new account already has a playlist named "Music", **When** the old "Music" playlist is copied, **Then** the copy is named "Music (2)" and the playlist already there is not changed.
2. **Given** the new account already has "Music" and "Music (2)", **When** the old "Music" playlist is copied, **Then** the copy is named "Music (3)".
3. **Given** a copy got a number in its name, **When** it is done, **Then** its row shows "Moved as Music (2)".
4. **Given** a playlist was copied by this progress, **When** the user signs in to the same accounts again, **Then** that playlist shows "Moved" and is not copied again.

---

### Edge Cases

- The old account has no playlists: the Playlists section is not shown, and the flow is exactly as today.
- The videos of one playlist cannot be read at sign-in, but the rest can: that playlist is left out, Pick shows "Some items couldn't load. The rest can still move.", and the other channels and playlists can move.
- A playlist has no picture, or its picture cannot be loaded: the row shows the first letter of the name, as channel rows do.
- The app stops after YouTube made the copy but before the app saved it: on Continue the app finds the copy on the new account by the name it was about to use, and goes on in that copy. It does not make a second copy.
- The old playlist is deleted on the old account while its copy is half done, and the old account signs in again: that playlist leaves the list and its saved progress is dropped. The half copy stays on the new account, unchanged.
- An old playlist gains videos after it was fully copied: it stays "Moved" and the new videos are not added.
- The old playlist's privacy is a value other than public, unlisted, or private: the copy is private.
- The old account has a playlist with no videos: it is copied as an empty playlist with the same name, description, and privacy.
- A video appears twice in the same old playlist: the copy also has it twice, in the same places.
- A playlist has more videos than the new account's playlist can hold: the app adds as many as allowed, then counts the rest as couldn't be added on the row without trying to add them, so no daily limit is used for them.
- The user changes the old playlist after Pick loaded it: the app copies the videos it read when Pick loaded. Reloading Pick reads the playlist again, but only for playlists whose copying has not started. A playlist that is half copied or done keeps the video list saved when its copying started.
- The internet drops while a playlist is being copied: the move pauses, the row keeps how many videos were added, and Continue goes on from the next video after the saved count.
- The app stops (closed by the system, battery dies, or the internet drops) after YouTube added a video but before the app saved the new count: Continue adds that video again, so it appears twice in the copy. This is rare and accepted. Changes the user made to the half copy on the new account are not detected either.
- The user unpicks a half-copied playlist: the half copy stays on the new account, unchanged, and Continue skips it. The row keeps its count, for example "10 of 30 videos". Picking it again later makes Continue go on with the same copy.
- The new account's sign-in runs out mid-playlist: the move stops, the row keeps its count, and after a new sign-in Continue goes on from the next video.
- The user switches the new account while a progress has a half-copied playlist: the half copy stays on the earlier new account; the new pair is a different progress (as in spec 001), and picking the playlist there makes a new copy on that account.
- An old playlist name is very long: the row shortens it with an ellipsis and keeps the video count visible.
- An old playlist name is already as long as the new account allows and the copy needs a number: the app shortens the name so the number still fits, for example "A very long na… (2)".
- Two picked old playlists have the same name: each copy gets its own name, for example "Music" and "Music (2)", in the order shown on Pick.
- The daily limit is reached right after the copy is made but before any video is added: the row shows "Tomorrow · 0 of 30 videos", and Continue adds videos to that copy.

## Requirements *(mandatory)*

### Functional Requirements

**Pick**

- **FR-PL-001**: The YouTube flow MUST move two kinds of items: channels (as today) and playlists the user made on the old account.
- **FR-PL-002**: When the old account has both kinds, Pick MUST show two sections, "Channels" then "Playlists", following the section rules of spec 008 (FR-GH-003 headings and counts, FR-GH-023 collapse, FR-GH-024 section All). With only one kind, Pick MUST show a plain list with no heading.
- **FR-PL-003**: Each playlist row MUST show the playlist's picture, name, and number of videos, and a checkbox. Playlists are listed by name, A to Z, ignoring case, as channels are. Count texts MUST use the singular for 1, for example "1 video".
- **FR-PL-004**: Search, the list's All checkbox, and the counter MUST work across both kinds. The counter counts the same rows as for channels (spec 001), for both kinds. When the list has playlists, the search box reads "Search channels and playlists".
- **FR-PL-005**: Playlists MUST start unpicked when they first appear in a progress, including a progress saved before this feature. Channels stay picked by default (spec 001, FR-017). The user picks playlists one by one or with the All box of the Playlists section.
- **FR-PL-006**: The app MUST NOT list or offer playlists the user only saved from other channels, Watch Later, Liked videos, or other lists YouTube makes on its own.

**Moving**

- **FR-PL-007**: The Move button MUST name the counts of both kinds that will be moved, for example "Move 12 channels and 3 playlists". With only one kind picked, it MUST name only that kind, for example "Move 3 playlists". With nothing picked and playlists in the list, tapping Move shows "Pick at least 1 channel or playlist".
- **FR-PL-008**: A move MUST move all picked channels first, then picked playlists in the order shown on Pick.
- **FR-PL-009**: For each picked playlist, the app MUST make one new playlist on the new account with the same name, description, and privacy as the old one, then add its videos one by one in the old order.
- **FR-PL-010**: While a playlist is being copied, its row MUST show "Moving…" with the count of videos done out of the total, for example "Moving… 8 of 24 videos". A video is done when it was added or skipped. Every video count in this spec means videos done.
- **FR-PL-011**: A video that cannot be added (deleted, private, blocked, or over the playlist size limit) MUST be skipped without stopping the playlist. When the playlist is done, its row MUST show "Moved" with the number of skipped videos, for example "2 videos couldn't be added". A playlist with skipped videos counts as moved in the summary. When the copy is full, the remaining videos are counted as skipped without trying to add them.
- **FR-PL-012**: If YouTube refuses to make the playlist on the new account (any refusal other than the daily limit, no internet, a sign-in that ran out, or a missing channel, see FR-PL-029), its row MUST show "Couldn't move" with the reason "YouTube didn't allow this playlist.", and the move MUST go on with the next item. "Couldn't move" is final for that progress, as for channels.
- **FR-PL-029**: If the new account cannot own playlists because it has no channel, the move MUST stop and show "Create a YouTube channel on the new account, then tap Continue." The playlist and every item not yet moved MUST stay waiting, and none is marked "Couldn't move".
- **FR-PL-013**: The app MUST NOT change or remove anything on the old account, and MUST NOT change or remove any playlist on the new account that this app did not make.
- **FR-PL-014**: The move summary MUST count playlists together with channels in the existing counts (moved, already there, waiting, couldn't move).

**Daily limit and resume**

- **FR-PL-015**: Making a playlist and adding each video MUST count against the same daily limit as following a channel.
- **FR-PL-016**: When the daily limit is reached while a playlist is being copied, its row MUST show "Tomorrow" with the count of videos added so far, for example "Tomorrow · 10 of 30 videos".
- **FR-PL-017**: The app MUST save each playlist's video list when Pick first reads it. Only a reload (spec 020) may replace it, and only before copying of that playlist starts. The saved progress MUST remember, for each playlist, the copy it made on the new account, the video list read when its copying started, and how many videos were added, so it survives closing the app. Once copying of a playlist starts, its saved video list MUST NOT change, even if Pick reloads.
- **FR-PL-018**: Continue MUST add the remaining videos of a half-copied playlist to the same copy, from the next video after the saved count. It MUST NOT make a second copy. It MUST NOT read the copy back to check its contents; the saved count is the only source of where to go on.
- **FR-PL-019**: If the half-made copy no longer exists on the new account when Continue reaches it, the app MUST make a new copy and start that playlist again from the first video.
- **FR-PL-020**: When the new account already has a playlist with the same name as an old playlist, the app MUST still make a new copy and MUST name it with the lowest free number added, for example "Music (2)", then "Music (3)". The check MUST also count copies made earlier in the same move. When a copy also skipped videos, the row shows both, for example "Moved as Music (2) · 2 videos couldn't be added". If the name with the number is longer than the new account allows, the app MUST shorten the name and keep the number. Playlists are never marked "Already there".
- **FR-PL-027**: When the user unpicks a half-copied playlist, the app MUST leave its copy on the new account unchanged, MUST skip it on Continue, and MUST keep its saved progress. If the user picks it again, Continue MUST go on with the same copy, as in FR-PL-018.
- **FR-PL-026**: When a copy got a number in its name, its row MUST show the new name when done, for example "Moved as Music (2)".
- **FR-PL-021**: The reason sentence of spec 009 for the YouTube daily limit, and the reminder text, MUST name playlists as well as channels when the list has at least one playlist, in simple words, for example "YouTube lets Magpie move only some channels and videos each day. Today's limit is reached."

**Access, data, and look**

- **FR-PL-022**: The feature MUST NOT ask for any access beyond what the YouTube flow already asks for, and MUST NOT call any API host beyond the ones the YouTube flow already uses. Pictures load only from the picture hosts listed in the YouTube section, and the app sends them no user data.
- **FR-PL-023**: The app MUST keep on the device only what the move needs: playlist names, descriptions, privacy, picture addresses, the list of video IDs and their order, the number of videos left out, and progress (the copy's name and ID, videos done, videos skipped). Deleting all app data MUST remove them. None of this MUST ever be written to logs.
- **FR-PL-024**: All new text MUST use simple, everyday words and live with the other app text. Every new control MUST have an accessibility label. A row's accessibility label MUST include its video count text.
- **FR-PL-028**: While the old account's channels and playlists are read, Pick MUST show the existing loading text until all are read.
- **FR-PL-025**: The feature MUST behave the same on Android and iOS. Pick keeps the default single column in every size class and orientation (constitution Principle VI); no new layout is added.

### Key Entities *(include if feature involves data)*

- **Playlist**: A playlist the user made on the old account. Has a name, description, privacy, picture, and an ordered list of videos.
- **Playlist video**: One entry in a playlist, in its place in the order. Points to a video, which may no longer be available.
- **Playlist copy**: The playlist this app made on the new account for one old playlist, within one progress.
- **Playlist progress**: For one playlist in one progress: its status (as for channels), the copy it made, how many videos were added, and how many were skipped.

```mermaid
erDiagram
    PROGRESS ||--o{ CHANNEL : moves
    PROGRESS ||--o{ PLAYLIST : moves
    PLAYLIST ||--o{ PLAYLIST_VIDEO : "holds, in order"
    PLAYLIST ||--o| PLAYLIST_COPY : "copied to"
    PLAYLIST_COPY ||--o{ PLAYLIST_VIDEO : "has added"
```

### Playlist row states

The states are the same as for channels (spec 001), with a video count added while a playlist is in progress. On screen, the state word (for example "Moving…") is the row's status tag, and the video count is the row's second line, under the name. The texts below join them with " · " only for reading.

```mermaid
stateDiagram-v2
    [*] --> Waiting
    Waiting --> Moving: Move or Continue reaches it
    Moving --> Moving: video added or skipped
    Moving --> Tomorrow: daily limit reached
    Tomorrow --> Moving: Continue
    Moving --> Waiting: no internet or sign-in ran out
    Moving --> Moved: last video done
    Moving --> CouldntMove: copy cannot be made
    Moved --> [*]
    CouldntMove --> [*]
```

| State | Row text (example) |
| --- | --- |
| Waiting, not started | "24 videos" |
| Waiting, part done (no internet, sign-in ran out, or unpicked) | "10 of 30 videos" |
| Moving | "Moving… 8 of 24 videos" |
| Tomorrow, part done | "Tomorrow · 10 of 30 videos" |
| Tomorrow, not started | "Tomorrow" |
| Moved, all videos | "Moved" |
| Moved, some skipped | "Moved · 2 videos couldn't be added" |
| Moved, name taken | "Moved as Music (2)" |
| Moved, name taken and some skipped | "Moved as Music (2) · 2 videos couldn't be added" |
| Couldn't move | "Couldn't move · YouTube didn't allow this playlist." |

## YouTube section *(platform-specific)*

| Item | Detail |
| --- | --- |
| Access, old account | `https://www.googleapis.com/auth/youtube.readonly` (unchanged). Reads the user's own playlists, including private and unlisted, and their videos. |
| Access, new account | `https://www.googleapis.com/auth/youtube` (unchanged). Makes playlists and adds videos. |
| Hosts | API: `www.googleapis.com` (unchanged). Pictures only: `yt3.ggpht.com` (channel pictures, already used but not listed before) and `i.ytimg.com` (playlist pictures). The app only loads images from them and sends no user data. |
| Read cost | Listing playlists and listing videos cost 1 unit per page of up to 50. |
| Write cost | Making a playlist costs 50 units. Adding one video costs 50 units. Same as following a channel. |
| Daily quota | 10,000 units per day per Google Cloud project, shared by all users. About 200 writes per day in total (channels, playlists, and videos together). |
| Not available to apps | Playlists saved from other channels, Watch Later, and watch history. |
| Playlist size limit | YouTube caps a playlist at 5,000 videos. |
| Name length | YouTube caps a playlist name at 150 characters. A name plus its number (FR-PL-020) must fit. |
| Description length | YouTube caps a description at 5,000 characters. Copied as it is. |
| Dead videos | Deleted and private videos are shown to apps with a private or unspecified privacy value. The app may skip them without trying. YouTube does not promise this value, so a video that fails when added is also skipped (FR-PL-011). |
| Not copied | Custom playlist pictures, per-video notes, collaborators, and podcast settings. |

Example cost: a playlist of 100 videos needs 1 + 100 = 101 writes, about half of one day's quota for the whole app.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A first-time user can copy 3 playlists of up to 20 videos each in under 3 minutes, sign-ins included, measured from tapping YouTube on Home to the summary, on a test day when the daily limit is not reached.
- **SC-002**: After a finished move, each copied playlist has 100% of the old playlist's available videos, in the same order, with the same description and privacy, and the same name or the name with a number when it was taken.
- **SC-003**: Across any number of pauses, closes, and Continues, no playlist is copied twice. No entry of the old playlist is added twice to the copy, except at most one entry for each time the app stops between YouTube adding a video and the app saving its count. A video listed twice in the old playlist is two entries and is added twice.
- **SC-004**: After closing and reopening the app, 100% of playlist rows show the right state and video count.
- **SC-005**: Users who see a playlist row with skipped videos understand that the rest moved (at least 4 of 5 test users). Test: show a row "Moved · 2 videos couldn't be added" and ask "Did this playlist move?". A correct answer says it moved without those 2 videos.
- **SC-006**: Moves that contain only channels behave exactly as before this feature.

## Assumptions

- Only playlists the user made on the old account are in scope. Playlists saved from other channels cannot be listed or saved by apps, and Watch Later is not readable, so they are not offered. Liked videos are not a playlist the user made and are out of scope; copying likes could be a later feature.
- The user picks whole playlists. Picking single videos inside a playlist is out of scope.
- Videos keep their order by being added one by one in the old order.
- The daily limit is shared by all users of the app. Large playlists can use a big share of it; the existing pause, reminder, and Continue are enough for this release. A per-user share or a warning before a very large move can be added later if users report that the daily limit stops their moves. The app has no analytics, so user reports are the signal.
- Names are compared exactly as written. Playlists on the new account are never changed or merged.
- Spec 001's rule of at most one saved progress per old and new account pair stays. Playlists belong to the same progress as the channels.
- Android ships first, but this spec applies to both Android and iOS. There is no platform-specific behavior.
