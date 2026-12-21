'use strict';
const IMG = 'https://image.tmdb.org/t/p/';
const GENRE_NAMES = { 28:'Action',12:'Adventure',16:'Animation',35:'Comedy',80:'Crime',99:'Documentary',18:'Drama',10751:'Family',14:'Fantasy',36:'History',27:'Horror',10402:'Music',9648:'Mystery',10749:'Romance',878:'Sci-Fi',53:'Thriller',10752:'War',37:'Western',10759:'Action & Adventure',10765:'Sci-Fi & Fantasy',10768:'War & Politics',10762:'Kids' };

function yearOf(item) {
  const d = item.release_date || item.first_air_date || '';
  return d ? d.slice(0, 4) : undefined;
}
// raw: TMDB list item; detail (optional): TMDB detail payload carrying external_ids/genres etc.
function shapeMeta(raw, type, detail, opts = {}) {
  if (!raw) return null;
  const imdb = detail?.external_ids?.imdb_id || raw.imdb_id || null;
  const id = (imdb && /^tt\d+$/.test(imdb)) ? imdb : `tmdb:${raw.id}`;
  const genres = (detail?.genres ? detail.genres.map(g => g.name) : (raw.genre_ids || []).map(id => GENRE_NAMES[id]).filter(Boolean));
  let description = raw.overview || detail?.overview || '';
  if (opts.isDubbed) description = `[Hindi Dubbed] ${description}`.trim();
  const meta = {
    id, type: type === 'tv' ? 'series' : 'movie',
    name: raw.title || raw.name || detail?.title || detail?.name || 'Untitled',
    poster: raw.poster_path ? `${IMG}w500${raw.poster_path}` : undefined,
    background: raw.backdrop_path ? `${IMG}w1280${raw.backdrop_path}` : undefined,
    releaseInfo: yearOf(raw) || yearOf(detail || {}),
    imdbRating: raw.vote_average ? Number(raw.vote_average).toFixed(1) : undefined,
    genres, description,
  };
  return Object.fromEntries(Object.entries(meta).filter(([, v]) => v !== undefined && v !== ''));
}
// Ranking: Hindi originals first, then Hindi dubbed, then the rest. Stable within groups.
function rankSearchResults(items) {
  const rank = it => (it.original_language === 'hi' ? 0 : (it.isDubbed ? 1 : 2));
  return items.map((it, i) => ({ it, i })).sort((a, b) => (rank(a.it) - rank(b.it)) || (a.i - b.i)).map(x => x.it);
}
module.exports = { shapeMeta, rankSearchResults, GENRE_NAMES };
