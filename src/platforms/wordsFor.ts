import type { Driver, Words } from '@/platforms/driver';
import type { StoredItem } from '@/store/progressStore';

// The words of a platform. A kind with texts of its own (Words.withKind) replaces the default ones
// when the list has at least one item of that kind, picked or not.
export function wordsFor(driver: Driver, items: StoredItem[]): Words {
  const { withKind, ...base } = driver.words;
  const kinds = new Set(items.map((i) => i.kind));
  return driver.kinds
    .filter((k) => kinds.has(k.id))
    .reduce<Words>((words, k) => ({ ...words, ...withKind?.[k.id] }), { ...base, withKind });
}
