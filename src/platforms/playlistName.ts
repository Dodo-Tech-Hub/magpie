// The name of a copy on the new account (spec 019, FR-PL-020, research R7).
// A free name stays. A taken name gets the lowest free number: "Music (2)", "Music (3)".
// A name that is too long with its number is cut with … so the number still fits.
export function pickName(name: string, taken: ReadonlySet<string>, max = 150): string {
  if (!taken.has(name)) return name;
  for (let n = 2; ; n += 1) {
    const suffix = ` (${n})`;
    const base = name.length + suffix.length <= max ? name : `${name.slice(0, max - suffix.length - 1)}…`;
    if (!taken.has(base + suffix)) return base + suffix;
  }
}
