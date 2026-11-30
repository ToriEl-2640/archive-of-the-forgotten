// Dashboard statistics derived from real records. Pure, no DOM.
import { CATEGORIES, RECORD_STATUSES, MYSTERY_STATUSES, CONFIDENCE_LEVELS } from './constants.js';

const zero = (keys) => Object.fromEntries(keys.map((k) => [k, 0]));

/**
 * Compute all dashboard statistics.
 * @param {{records?: object[], relations?: object[], mysteries?: object[], journal?: object[]}} data
 * @returns {object}
 */
export function computeStats(data) {
  const records = data.records ?? [];
  const mysteries = data.mysteries ?? [];
  const byStatus = zero(RECORD_STATUSES);
  const byCategory = zero(CATEGORIES);
  const byConfidence = zero(CONFIDENCE_LEVELS);
  const tagCounts = new Map();
  for (const r of records) {
    if (r.status in byStatus) byStatus[r.status] += 1;
    if (r.category in byCategory) byCategory[r.category] += 1;
    if (r.confidence in byConfidence) byConfidence[r.confidence] += 1;
    for (const t of r.tags ?? []) tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);
  }
  const mysteriesByStatus = zero(MYSTERY_STATUSES);
  for (const m of mysteries) if (m.status in mysteriesByStatus) mysteriesByStatus[m.status] += 1;
  const recent = [...records]
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)) || String(a.title).localeCompare(String(b.title), 'en'))
    .slice(0, 5);
  const openMysteries = mysteries.filter((m) => m.status !== 'Solved');
  const topTags = [...tagCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en')).slice(0, 10).map(([tag, count]) => ({ tag, count }));
  return {
    total: records.length,
    byStatus, byCategory, byConfidence, mysteriesByStatus,
    recent, openMysteries, topTags,
    relationCount: (data.relations ?? []).length,
    journalCount: (data.journal ?? []).length,
    mysteryCount: mysteries.length,
    favoriteCount: records.filter((r) => r.favorite === true).length,
    sampleCount: records.filter((r) => r.isSample === true).length,
    withoutSources: records.filter((r) => !(r.sources ?? []).length).length,
    isEmpty: records.length === 0,
  };
}
