'use strict';
// Catalog definitions + user config (choose / rename / reorder rows).
// Config travels as base64url JSON in the install URL path - no DB, no accounts.
const GENRES = [
  [28, 'Action'], [35, 'Comedy'], [18, 'Drama'], [10749, 'Romance'],
  [53, 'Thriller'], [10751, 'Family'], [80, 'Crime'], [27, 'Horror'],
];
const CATALOG_DEFS = [
  { id: 'hindi-latest',    name: 'Hindi Latest',    type: 'movie', kind: 'latest' },
  { id: 'hindi-latest-tv', name: 'Hindi Latest Series', type: 'tv', kind: 'latest' },
  { id: 'hindi-upcoming',  name: 'Hindi Upcoming',  type: 'movie', kind: 'upcoming' },
  { id: 'hindi-trending',  name: 'Hindi Trending',  type: 'movie', kind: 'trending' },
  { id: 'hindi-trending-tv', name: 'Hindi Trending Series', type: 'tv', kind: 'trending' },
  { id: 'hindi-popular',   name: 'Hindi Popular',   type: 'movie', kind: 'popular' },
  { id: 'hindi-popular-tv', name: 'Hindi Popular Series', type: 'tv', kind: 'popular' },
  { id: 'hindi-top',       name: 'Hindi Top Rated', type: 'movie', kind: 'top' },
  { id: 'hindi-top-tv',    name: 'Hindi Top Rated Series', type: 'tv', kind: 'top' },
  { id: 'hindi-classics',  name: 'Hindi Classics (pre-2000)', type: 'movie', kind: 'classics' },
  { id: 'hindi-dubbed',    name: 'Hindi Dubbed',    type: 'movie', kind: 'dubbed' },
  { id: 'hindi-dubbed-tv', name: 'Hindi Dubbed Series', type: 'tv', kind: 'dubbed' },
  { id: 'hindi-kids',      name: 'Hindi Kids',      type: 'movie', kind: 'kids' },
  { id: 'hindi-kids-tv',   name: 'Hindi Kids Series', type: 'tv', kind: 'kids' },
  ...GENRES.map(([gid, gname]) => ({
    id: `hindi-genre-${gname.toLowerCase()}`, name: `Hindi ${gname}`,
    type: 'movie', kind: 'genre', genreId: gid, genreName: gname,
  })),
];
const DEF_BY_ID = Object.fromEntries(CATALOG_DEFS.map(d => [d.id, d]));

function defaultConfig() {
  return { v: 1, rows: CATALOG_DEFS.map(d => ({ id: d.id, name: d.name, enabled: true })) };
}
function encodeConfig(cfg) {
  return Buffer.from(JSON.stringify(cfg), 'utf8').toString('base64url');
}
// Never throws: bad config falls back to defaults; unknown ids dropped,
// missing known rows appended (disabled state preserved by omission = enabled default rows only from input).
function decodeConfig(str) {
  if (!str) return defaultConfig();
  try {
    const parsed = JSON.parse(Buffer.from(String(str), 'base64url').toString('utf8'));
    if (!parsed || !Array.isArray(parsed.rows)) return defaultConfig();
    const rows = [];
    const seen = new Set();
    for (const r of parsed.rows) {
      if (!r || !DEF_BY_ID[r.id] || seen.has(r.id)) continue;
      seen.add(r.id);
      rows.push({ id: r.id, name: (typeof r.name === 'string' && r.name.trim()) ? r.name.trim().slice(0, 80) : DEF_BY_ID[r.id].name, enabled: r.enabled !== false });
    }
    if (!rows.length) return defaultConfig();
    return { v: 1, rows };
  } catch { return defaultConfig(); }
}
function catalogsFromConfig(cfg) {
  return cfg.rows.filter(r => r.enabled && DEF_BY_ID[r.id]).map(r => {
    const def = DEF_BY_ID[r.id];
    return {
      id: def.id, type: def.type === 'tv' ? 'series' : 'movie', name: r.name,
      extra: [{ name: 'search', isRequired: false }, { name: 'skip', isRequired: false }],
    };
  });
}
module.exports = { CATALOG_DEFS, DEF_BY_ID, GENRES, defaultConfig, encodeConfig, decodeConfig, catalogsFromConfig };
