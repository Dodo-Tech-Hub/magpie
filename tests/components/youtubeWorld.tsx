import { fireEvent, screen } from '@testing-library/react-native';
import { addVideo, listMyPlaylists, listPlaylistVideos, makePlaylist } from '@/api/youtubePlaylists';
import { ch, listMock, nextSignIn, renderApp, resetWorld, subMock } from './helpers';

// A small fake YouTube for the playlist tests: the old account's channels and playlists, what the new
// account has, and what the move made there. It replaces the API modules, not fetch.
export type OldVideo = string | { id: string; privacy: string };
export type OldPlaylist = { id: string; title: string; videos: OldVideo[]; description?: string; privacy?: string | null };
export type Made = { id: string; title: string; description: string; privacy: string; videos: string[] };

export const vids = (n: number, prefix = 'v') => Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`);

export function youtubeWorld() {
  const w = {
    oldChannels: [] as ReturnType<typeof ch>[],
    oldPlaylists: [] as OldPlaylist[],
    // Names the new account already had before the move.
    newNames: [] as string[],
    made: [] as Made[],
    // Every write in the order it happened: "channel:a", "make:Music", "add:Music:v1".
    order: [] as string[],
    // Writes that end the daily limit: after this many successful video adds, every write says tomorrow.
    limitAfterAdds: Infinity,
    adds: 0,
    // Called for each video add before the default answer. Return an answer to replace it.
    onAdd: undefined as undefined | ((playlistId: string, videoId: string, nth: number) => Promise<{ kind: string } | undefined> | { kind: string } | undefined),
    refuseMake: false,
    // Playlists deleted by the user on the new account while the move was stopped.
    deleted: new Set<string>(),
    readAs: (_who: 'old' | 'new') => {},
  };
  const info = (p: OldPlaylist) => ({
    id: p.id,
    title: p.title,
    description: p.description ?? `About ${p.title}`,
    privacy: p.privacy === undefined ? 'private' : p.privacy,
    thumbnailUrl: null,
  });
  const madeInfo = (m: Made) => ({ id: m.id, title: m.title, description: m.description, privacy: m.privacy, thumbnailUrl: null });

  (listMyPlaylists as jest.Mock).mockReset();
  const asOld = async () => w.oldPlaylists.map(info);
  const asNew = async () => [
    ...w.newNames.map((t, i) => ({ id: `E${i}`, title: t, description: '', privacy: 'private', thumbnailUrl: null })),
    ...w.made.filter((m) => !w.deleted.has(m.id)).map(madeInfo),
  ];
  // The first read is the old account's. Every later read is the new account's names (before a copy is made).
  (listMyPlaylists as jest.Mock).mockImplementationOnce(asOld).mockImplementation(asNew);
  // A reload reads the old account again, so a test says whose playlists the next reads give (spec 020).
  w.readAs = (who) => (listMyPlaylists as jest.Mock).mockReset().mockImplementation(who === 'old' ? asOld : asNew);
  (listPlaylistVideos as jest.Mock).mockReset().mockImplementation(async (_t: string, id: string) => {
    const p = w.oldPlaylists.find((x) => x.id === id)!;
    const dead = p.videos.filter((v) => typeof v !== 'string').length;
    return { videoIds: p.videos.filter((v) => typeof v === 'string') as string[], dead };
  });
  (makePlaylist as jest.Mock).mockReset().mockImplementation(async (_t: string, input: { title: string; description: string; privacy: string }) => {
    if (w.refuseMake) return { kind: 'refused' };
    if (w.adds >= w.limitAfterAdds) return { kind: 'tomorrow' };
    const m = { id: `NEW${w.made.length + 1}`, title: input.title, description: input.description, privacy: input.privacy, videos: [] };
    w.made.push(m);
    w.order.push(`make:${input.title}`);
    return { kind: 'ok', id: m.id };
  });
  (addVideo as jest.Mock).mockReset().mockImplementation(async (_t: string, playlistId: string, videoId: string) => {
    const custom = await w.onAdd?.(playlistId, videoId, w.adds + 1);
    if (custom) return custom;
    if (w.adds >= w.limitAfterAdds) return { kind: 'tomorrow' };
    const m = w.made.find((x) => x.id === playlistId);
    if (!m || w.deleted.has(playlistId)) return { kind: 'not_found' };
    m.videos.push(videoId);
    w.adds += 1;
    w.order.push(`add:${m.title}:${videoId}`);
    return { kind: 'ok' };
  });
  return w;
}

export async function resetYoutube() {
  await resetWorld();
}

// Channels: the old account's list, then what the new account follows.
export function channels(w: ReturnType<typeof youtubeWorld>, newFollows: ReturnType<typeof ch>[] = []) {
  // Read when the app asks, so a test can still change w.oldChannels after this call.
  listMock.mockImplementationOnce(async () => w.oldChannels).mockResolvedValueOnce(newFollows);
  subMock.mockImplementation(async (_t: string, id: string) => {
    if (w.adds >= w.limitAfterAdds) return { kind: 'tomorrow' };
    w.order.push(`channel:${id}`);
    return { kind: 'moved' };
  });
}

export async function signInOld() {
  await renderApp();
  nextSignIn('old');
  await fireEvent.press(screen.getByLabelText('Sign in with Google: Old account'));
  await screen.findByText(/ of \d+ picked/);
}

export async function signInNew() {
  await fireEvent.press(screen.getByRole('tab', { name: 'To' }));
  nextSignIn('new');
  await fireEvent.press(screen.getByLabelText('Sign in with Google: New account'));
  await screen.findByRole('button', { name: /^(Move|Pick)/ });
}

// A row is a checkbox named after the item, with the note after a comma ("Music, 24 videos").
export const row = (title: string) => screen.getByRole('checkbox', { name: new RegExp(`^${title}(,|$)`) });
export const isPicked = (title: string) => row(title).props.accessibilityState.checked as boolean;
export const headings = () =>
  screen
    .getAllByRole('button')
    .filter((b) => b.props.accessibilityState?.expanded !== undefined)
    .map((b) => b.props.accessibilityLabel);
