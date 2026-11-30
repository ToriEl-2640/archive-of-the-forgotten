// Plain-language description of what removing sample data will delete. No DOM access.

/**
 * Build the confirmation message for removing sample data.
 * @param {{records: number, relations: number, userRelations: number, mysteries: number, journal: number, collections: number, userLinks: number}} impact
 * @returns {string}
 */
export function describeSampleRemoval(impact) {
  const n = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
  const parts = [
    `This deletes ${n(impact.records, 'sample record')}, ${n(impact.mysteries, 'sample mystery').replace('mysterys', 'mysteries')}, ${n(impact.journal, 'sample journal entry').replace('entrys', 'entries')}, ${n(impact.collections, 'sample collection')}, and ${n(impact.relations, 'connection')} that touch sample records.`,
  ];
  if (impact.userRelations > 0) {
    parts.push(`${n(impact.userRelations, 'connection')} you created to sample records will be deleted too.`);
  }
  if (impact.userLinks > 0) {
    parts.push(`${n(impact.userLinks, 'link')} from your own mysteries, journal entries, or collections to sample records will be removed.`);
  }
  parts.push('Records and other items you created or edited are kept.');
  return parts.join(' ');
}
