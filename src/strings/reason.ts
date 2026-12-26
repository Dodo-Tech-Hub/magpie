import type { Texts } from '@/strings';
import { nameInLtr } from '@/strings/direction';

// Why an item did not move, or what was left out. Saved as codes, so a saved row can change language (spec 022, FR-018).
// The saved form: specs/022-localization/data-model.md
type NumberKey = 'leftOut' | 'videosSkipped';
type PlainKey = Exclude<keyof Texts['reasons'], NumberKey | 'movedAs'>;
export type Reason = { key: PlainKey } | { key: NumberKey; n: number } | { key: 'movedAs'; name: string };

export const saveReasons = (reasons: Reason[] | undefined): string | undefined => (reasons?.length ? JSON.stringify(reasons) : undefined);

function textOf(t: Texts, v: unknown): string | null {
  if (typeof v !== 'object' || v === null) return null;
  const { key, n, name } = v as Record<string, unknown>;
  if (key === 'movedAs') return typeof name === 'string' ? t.reasons.movedAs(nameInLtr(name)) : null;
  if (key === 'leftOut' || key === 'videosSkipped') return typeof n === 'number' ? t.reasons[key](n) : null;
  if (typeof key !== 'string' || !Object.hasOwn(t.reasons, key)) return null;
  return t.reasons[key as PlainKey];
}

// Rows saved before spec 022 hold a finished English sentence. It is shown as it is.
export function reasonText(t: Texts, saved: string | null): string | null {
  if (!saved) return null;
  let list: unknown;
  try {
    list = JSON.parse(saved);
  } catch {
    return saved;
  }
  if (!Array.isArray(list)) return saved;
  return list.map((v) => textOf(t, v)).filter(Boolean).join(' · ') || null;
}
