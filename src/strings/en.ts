import type { WordTexts } from '@/platforms/driver';

// Every text of the app in UK English. This file defines which texts a language has (Texts in index.ts).
// Simple words, like talking to a kid. A sentence with a name or a number is one function, so each language has its own word order and plurals.
// Rules: specs/022-localization/contracts/texts.md

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

const youtube: WordTexts = {
  accessButton: 'Manage YouTube access in Google Account',
  signIn: 'Sign in with Google',
  oldHint: 'Where your channels are now',
  newHint: 'Where your channels should go',
  searchPlaceholder: 'Search channels',
  noItems: "This account doesn't follow any channels yet",
  needPick: 'Pick at least 1 channel',
  later: 'Tomorrow',
  limitReached: "YouTube lets Magpie move only some channels each day. Today's limit is reached.",
  reminderBody: 'You can move the rest of your channels now.',
  moveButton: (_n, byKind) => {
    const parts = [
      byKind.channel ? plural(byKind.channel, 'channel') : '',
      byKind.playlist ? plural(byKind.playlist, 'playlist') : '',
    ].filter(Boolean);
    return `Move ${parts.length ? parts.join(' and ') : plural(0, 'channel')}`;
  },
  notAffiliated: 'Magpie is not made by or linked with YouTube or Google. YouTube is a trademark of Google LLC.',
  // Used when the list has at least one playlist (spec 019, FR-PL-004, FR-PL-007, FR-PL-021).
  withKind: {
    playlist: {
      searchPlaceholder: 'Search channels and playlists',
      needPick: 'Pick at least 1 channel or playlist',
      limitReached: "YouTube lets Magpie move only some channels and videos each day. Today's limit is reached.",
      reminderBody: 'You can move the rest of your channels and playlists now.',
    },
  },
};

const github: WordTexts = {
  signIn: 'Sign in with GitHub',
  oldHint: 'Where your stars and follows are now',
  newHint: 'Where your stars and follows should go',
  searchPlaceholder: 'Search',
  noItems: "This account doesn't follow anything yet",
  needPick: 'Pick at least 1 item',
  later: 'Later',
  limitReached: 'GitHub lets Magpie move only some items each hour. Magpie must wait a little.',
  reminderBody: 'You can move the rest now.',
  moveButton: (n) => `Move ${n} item${n === 1 ? '' : 's'}`,
  notAffiliated: 'Magpie is not made by or linked with GitHub. GitHub is a trademark of GitHub, Inc.',
  accessNote: "Magpie's access ends on its own within 8 hours. To end it now, open GitHub settings.",
  accessButton: 'Manage Magpie access on GitHub',
};

const bluesky: WordTexts = {
  signIn: 'Sign in with Bluesky',
  oldHint: 'Where your follows are now',
  newHint: 'Where your follows should go',
  searchPlaceholder: 'Search',
  noItems: "This account doesn't follow anything yet",
  needPick: 'Pick at least 1 item',
  later: 'Later',
  limitReached: 'Bluesky lets Magpie move only some items each hour and each day. Magpie must wait a little.',
  reminderBody: 'You can move the rest now.',
  moveButton: (n) => `Move ${n} item${n === 1 ? '' : 's'}`,
  notAffiliated: 'Magpie is not made by or linked with Bluesky. Bluesky and the butterfly logo belong to Bluesky Social PBC.',
  accessNote: "Magpie's access ends on its own within an hour.",
  handleLabel: 'Bluesky username',
  handlePlaceholder: 'name.bsky.social',
  newHandleLabel: 'Username or email',
  newHandlePlaceholder: 'Username or email (optional)',
  changeOld: 'Change',
};

export const en = {
  stepFrom: 'From',
  stepPick: 'Pick',
  stepTo: 'To',
  oldTitle: 'Old account',
  newTitle: 'New account',
  switchAccount: 'Switch',
  signOut: 'Sign out',
  allow: 'Allow',
  allowOtherAccount: 'Use your new account here too.',
  loading: 'Loading your list…',
  loadPartial: "Some items couldn't load. The rest can still move.",
  reload: 'Reload',
  reloading: 'Reloading…',
  reloadHint: 'Reads the list from your old account again.',
  reloadWaitHint: 'Wait until the move ends.',
  reloadPartial: "Some items couldn't load. The rest were reloaded.",
  notYourOld: 'This is not your old account. Sign in to it to reload.',
  reloadSignsOutNew: "You'll need to sign in to your new account again after this.",
  goOn: 'Go on',
  allowAgainHint: 'Signs in to your old account to read these again.',
  copyCode: 'Copy code',
  browserCountdown: (n: number) => `Browser opens in ${n} s`,
  waitingForYou: 'Waiting for you to allow it in the browser…',
  signInFailed: "Sign-in didn't finish. Try again.",
  needsOldLine: 'Sign in to your old account to move these.',
  allowOldOther: 'Use your old account here.',
  notFound: "We can't find that account. Check the name.",
  notEmail: 'Type your username, not your email.',
  notSupported: 'Magpie works only with accounts hosted by Bluesky for now.',
  unavailable: "This account can't be read right now.",
  sameAsOld: 'This is your old account. Pick a different one.',
  sameAsNew: 'This is your new account. Pick a different one.',
  pickLocked: 'Sign in to your old account first',
  all: 'All',
  needNewAccount: 'Sign in to your new account first',
  signingIn: 'Signing in…',
  moving: 'Moving…',
  moved: 'Moved',
  couldntMove: "Couldn't move",
  alreadyThere: 'Already there',
  offline: "No internet. Try again when you're online.",
  signInAgain: 'Your sign-in ran out. Sign in again to keep going.',
  continueMove: 'Continue',
  unfinished: 'Unfinished',
  deleteProgress: 'Delete',
  deleteAll: 'Delete Magpie data on this device',
  privacyPolicy: 'Privacy policy',
  deleteAllAsk: 'This removes everything the app saved on this phone. It cannot be undone.',
  cancel: 'Cancel',
  save: 'Save',
  saveProgressTitle: (platform: string) => `Save your ${platform} progress?`,
  reminderAsk: 'Can we remind you when you can move the rest?',
  yes: 'Yes',
  no: 'No',
  settings: 'Settings',
  back: 'Back',
  home: 'Home',
  sectionAutomatic: 'Automatic',
  sectionGuided: 'Guided',
  chooseLanguage: 'Choose your language',
  changeLanguageLater: 'You can change this later in Settings.',
  followPhone: 'Follow phone language',
  language: 'Language',
  look: 'Look',
  light: 'Light',
  dark: 'Dark',
  auto: 'Auto',
  learnMore: 'Learn more',
  couldntOpenPage: "Couldn't open the page.",
  moveExpired: 'A move older than 30 days was deleted. Start it again. Items already moved show as already there.',

  // {terms} and {privacy} are links to the two documents.
  agree: "By signing in, you agree to the {terms} and Magpie's {privacy}",
  dontSave: "Don't save",
  noChannel: 'Create a YouTube channel on the new account, then tap Continue.',
  githubPaused: "GitHub paused your account's activity. Try again later.",
  blueskyPaused: "Bluesky paused your account's activity. Try again later.",

  // What a screen reader says after the name of a step.
  stepStates: { current: 'current', done: 'done', locked: 'locked', notStarted: 'not started' },

  // Section headings on Pick, by kind ID.
  kinds: {
    channel: 'Channels',
    playlist: 'Playlists',
    repo: 'Stars',
    list: 'Lists',
    blueskyList: 'Lists',
    gist: 'Gists',
    person: 'People',
    block: 'Blocked',
    mute: 'Mutes',
    feed: 'Feeds',
  },

  // Why an item did not move, or what was left out. Saved as codes, see reason.ts.
  reasons: {
    accountDeleted: 'Account was deleted.',
    deletedOrPrivate: 'It was deleted or is private.',
    githubRefused: "GitHub didn't allow this one.",
    githubListFailed: "GitHub couldn't make this list.",
    blueskyRefused: "Bluesky didn't allow this one.",
    blueskyNoAccess: "Magpie doesn't have access for this.",
    youtubePlaylistRefused: "YouTube didn't allow this playlist.",
    leftOut: (n: number) => `${n} left out`,
    videosSkipped: (n: number) => `${plural(n, 'video')} couldn't be added`,
    movedAs: (name: string) => `Moved as ${name}`,
  },

  // Spoken labels of buttons that need to say what they act on.
  accountAction: (action: string, title: string) => `${action} ${title}`,
  signInFor: (signIn: string, title: string) => `${signIn}: ${title}`,
  allowKind: (heading: string) => `Allow ${heading}`,
  allOfKind: (heading: string) => `All ${heading}`,
  deleteNamed: (label: string) => `Delete ${label}`,

  continueLeft: (n: number) => `Continue: ${n} left`,
  continueLabel: (name: string, n: number) => `Continue ${name}, ${n} left`,
  aboutLimits: (name: string) => `About ${name} limits`,
  learnMoreLabel: (name: string) => `Learn more about ${name} limits`,
  // The line after a reload (spec 020, FR-RL-027). A zero part is left out.
  reloaded: (added: number, removed: number) => {
    const parts = [added > 0 && `${added} new`, removed > 0 && `${removed} gone`].filter(Boolean);
    return parts.length > 0 ? `Reloaded. ${parts.join(', ')}.` : 'Reloaded. Nothing changed.';
  },
  signInTo: (handle: string) => `Sign in to ${handle} to keep going.`,
  wrongAccount: (handle: string) => `This one needs ${handle}. Pick that account.`,
  // How long the picked adds take at the pace of the platform (FR-GH-011).
  // perHour: the most adds a platform allows in an hour. More than that takes more than one session.
  timeLeftText: (seconds: number, adds: number, perHour: number) => {
    if (adds > perHour) return 'More than one session';
    return seconds < 60 ? 'Less than a minute' : `About ${plural(Math.ceil(seconds / 60), 'minute')}`;
  },
  needAccess: (heading: string) => `Magpie needs extra access to move ${heading.toLowerCase()}.`,
  pickedCounter: (picked: number, total: number) => `${picked} of ${total} picked`,
  // newName: null while the new account is not chosen.
  itemsLeft: (oldName: string, newName: string | null, left: number) => `${oldName} → ${newName ?? 'New account not chosen yet'} · ${left} left`,
  summary: (s: { moved: number; alreadyThere: number; couldntMove: number; waiting: number }) => {
    const parts = [`${s.moved} moved`];
    if (s.alreadyThere) parts.push(`${s.alreadyThere} already there`);
    if (s.couldntMove) parts.push(`${s.couldntMove} couldn't move`);
    if (s.waiting) parts.push(`${s.waiting} waiting`);
    return parts.join(' · ');
  },
  // Row texts of a YouTube playlist (spec 019, FR-PL-003, FR-PL-010).
  videoCount: (n: number) => plural(n, 'video'),
  videosDone: (done: number, total: number) => `${done} of ${plural(total, 'video')}`,
  // The sign-in code panel. The hint is for the second sign-in, when the browser may remember the first account.
  signInCodeHint: (role: 'old' | 'new'): string =>
    role === 'new'
      ? "GitHub may show your old account. Tap your picture, then 'Switch account', to use your new one."
      : "GitHub may show your new account. Tap your picture, then 'Switch account', to use your old one.",
  codeLabel: (code: string) => `Code ${code.split('').map((c) => (c === '-' ? 'dash' : c)).join(' ')}`,

  youtube,
  github,
  bluesky,
};
