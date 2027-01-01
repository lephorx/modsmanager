import { reactive, watch } from "vue";
import { api, type ModStats, type ModView } from "./api";
import { errorText, toast } from "./toast";

export type Sort = "name" | "updated" | "downloads" | "added" | "size";

export const WITHIN = [
  { days: 0, label: "Updated any time" },
  { days: 7, label: "Updated this week" },
  { days: 30, label: "Updated this month" },
  { days: 90, label: "Updated in 3 months" },
  { days: 365, label: "Updated this year" },
];

/** How the mod list is sorted and filtered. The sort is remembered; a filter that hides mods isn't. */
export const view = reactive({
  sort: (["updated", "downloads", "added", "size"].find((s) => s === localStorage.getItem("sort")) ?? "name") as Sort,
  /** only mods updated in the last n days; 0: all */
  within: 0,
  loading: false,
});
watch(
  () => view.sort,
  (s) => localStorage.setItem("sort", s),
);

const FRESH_MS = 30 * 60_000;
/** by mod id (unique across games) */
const stats = reactive<Record<string, ModStats>>({});
/** when a mod was last asked about, answered or not: links and removed mods never get an answer */
const asked = new Map<number, number>();

export const modStats = (m: ModView): ModStats | undefined => stats[m.id];

/** Downloads and update dates from the mods' sources, at most every half hour unless the list grew. */
export async function loadStats(game: number, mods: ModView[]) {
  const now = Date.now();
  if (mods.every((m) => now - (asked.get(m.id) ?? 0) < FRESH_MS)) return;
  for (const m of mods) asked.set(m.id, now);
  view.loading = true;
  try {
    const got = await api.stats(game);
    Object.assign(stats, got.mods);
    if (got.error) toast.error(`Some downloads and update dates are missing: ${got.error}`);
  } catch (e) {
    for (const m of mods) asked.delete(m.id);
    toast.error(errorText(e));
  } finally {
    view.loading = false;
  }
}

/** Sorted copy; mods without a known value go last. The backend's order (by name) breaks ties. */
export function sortMods(mods: ModView[]): ModView[] {
  const value: Record<Exclude<Sort, "name">, (m: ModView) => number> = {
    updated: (m) => modStats(m)?.updated ?? -1,
    downloads: (m) => modStats(m)?.downloads ?? -1,
    added: (m) => new Date(m.addedAt).getTime(),
    size: (m) => m.fileSize,
  };
  if (view.sort === "name") return mods;
  const of = value[view.sort];
  return [...mods].sort((a, b) => of(b) - of(a));
}
