/**
 * The flat tag list (GET /tags, sorted by path) as select options: hidden tags
 * dropped, children indented under their parent. Pure; tested in tagOptions.test.js.
 */
export function tagOptions(tags = [], { includeHidden = false } = {}) {
  return tags
    .filter((tag) => includeHidden || !tag.hidden)
    .slice()
    .sort((a, b) => String(a.path).localeCompare(String(b.path)))
    .map((tag) => ({
      value: tag.path,
      tagId: tag._id,
      label: `${'  '.repeat(Math.max(0, (tag.depth || 1) - 1))}${tag.label}`,
      plainLabel: tag.label,
      depth: tag.depth || 1,
    }));
}

/** The `TagRef` the API takes for a chosen path. */
export function tagRefFor(tags = [], path) {
  if (!path) return null;
  const tag = tags.find((t) => t.path === path);
  return tag ? { tagId: tag._id, path: tag.path } : { path };
}
