import { act, fireEvent, screen } from '@testing-library/react-native';
import { LANGUAGES, setLanguage, type Texts } from '@/strings';
import { en } from '@/strings/en';
import { APP_NAME, PRIVACY_POLICY_NAME } from '@/strings/names';
import * as gh from './githubWorld';
import * as bsky from './blueskyWorld';

jest.mock('@atproto/oauth-client', () => ({
  ...jest.requireActual('@atproto/oauth-client'),
  OAuthClient: require('../mocks/oauthClient').OAuthClient,
}));

// A trial language: UK English with every Latin letter replaced. A Latin word that is still on screen in this language is typed straight
// into a screen, or was read before the change (spec 022, research R10, SC-007).
const hide = (text: string) => text.replace(/\{\w+\}|[A-Za-z]/g, (m) => (m.length > 1 ? m : 'ж'));
function trial<T>(value: T): T {
  if (typeof value === 'string') return hide(value) as T;
  if (typeof value === 'function') return ((...args: unknown[]) => hide(value(...args))) as T;
  return Object.fromEntries(Object.entries(value as object).map(([k, v]) => [k, trial(v)])) as T;
}

beforeAll(() => LANGUAGES.push({ code: 'trial', name: 'Trial', texts: trial<Texts>(en) }));
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
afterAll(() => {
  LANGUAGES.pop();
  setLanguage('en');
});

type Node = string | { props: Record<string, unknown>; children: Node[] | null };

// Everything a user can see or hear on the open screen.
function shownTexts(node: Node | Node[] | null): string[] {
  if (!node) return [];
  if (typeof node === 'string') return [node];
  if (Array.isArray(node)) return node.flatMap(shownTexts);
  const { accessibilityLabel, accessibilityHint, placeholder, accessibilityValue } = node.props;
  const spoken = [accessibilityLabel, accessibilityHint, placeholder, (accessibilityValue as { text?: string } | undefined)?.text];
  return [...spoken.filter((t): t is string => typeof t === 'string'), ...shownTexts(node.children)];
}

const NAMES = [APP_NAME, PRIVACY_POLICY_NAME, 'YouTube Terms of Service', 'YouTube', 'GitHub', 'Bluesky'];

// Changes the open screen to the trial language and back, and gives the texts that kept their Latin letters.
async function hardCoded(userNames: string[] = []): Promise<string[]> {
  await act(async () => setLanguage('trial'));
  const all = shownTexts(screen.toJSON() as Node);
  await act(async () => setLanguage('en'));
  expect(all.some((t) => t.includes('ж'))).toBe(true);
  const known = [...NAMES, ...userNames].sort((a, b) => b.length - a.length);
  return all.filter((t) => /[A-Za-z]/.test(known.reduce((rest, name) => rest.replaceAll(name, ''), t)));
}

const press = (label: string | RegExp) => fireEvent.press(screen.getByLabelText(label));
const tab = (name: string) => fireEvent.press(screen.getByRole('tab', { name }));

describe('no text is hard-coded', () => {
  it('on Home, Settings, and the steps before a sign-in', async () => {
    await gh.resetGithub();
    gh.githubWorld();
    await gh.renderGithub();
    for (const step of ['From', 'Pick', 'To']) {
      await tab(step);
      expect(await hardCoded()).toEqual([]);
    }
    await press('Settings');
    expect(await hardCoded()).toEqual([]);
    await press('Back');
    await press('Home');
    await screen.findByLabelText('YouTube');
    expect(await hardCoded()).toEqual([]);
    await press('YouTube');
    // The sentence with the links to the two documents.
    expect(screen.getByText('By signing in, you agree to the')).toBeTruthy();
    expect(await hardCoded()).toEqual([]);
  });

  it('while GitHub waits for its code, on Pick, and after a move with a failed row', async () => {
    await gh.resetGithub();
    const w = gh.githubWorld();
    const { data } = w;
    data.old.stars = [gh.repo(1)];
    data.old.people = [gh.person(7, 'bob')];
    data.old.lists = [gh.gqlList('L1', 'Work', [1, 2])];
    const names = ['old-me', 'new-me', 'o/r1', 'bob', 'Work', 'O', 'N', 'B', 'W'];
    await gh.renderGithub();
    await gh.signInBoth(w);
    await tab('Pick');
    expect(await hardCoded(names)).toEqual([]);
    w.gh.set('PUT https://api.github.com/user/following/bob', { status: 404, json: { message: 'Not Found' } });
    await press(/^Move \d/);
    await gh.eventually(/couldn't move/);
    // A saved reason changes language too (FR-018).
    expect(screen.getByText('Account was deleted.')).toBeTruthy();
    expect(screen.getByText('1 left out')).toBeTruthy();
    expect(await hardCoded(names)).toEqual([]);
  });

  it('on Bluesky, with the sections that need the old account', async () => {
    await bsky.resetBluesky();
    const { data } = bsky.blueskyWorld();
    data.old.follows = [1];
    await bsky.renderBluesky();
    expect(await hardCoded()).toEqual([]);
    await bsky.signInBoth();
    await tab('Pick');
    expect(screen.getByLabelText('Allow Mutes')).toBeTruthy();
    expect(await hardCoded(['Person 1', 'P'])).toEqual([]);
    await tab('To');
    expect(await hardCoded([bsky.NEW.handle, 'N'])).toEqual([]);
  });
});
