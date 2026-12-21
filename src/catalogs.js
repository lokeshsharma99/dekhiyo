'use strict';
const { shapeMeta, rankSearchResults } = require('./shape');
const { classifyDub } = require('./dub');

const today = () => new Date().toISOString().slice(0, 10);

class CatalogService {
  constructor(tmdb, cache) { this.tmdb = tmdb; this.cache = cache; }

  async cached(key, fn) {
    const hit = this.cache.get(key); if (hit !== undefined) return hit;
    const v = await fn(); this.cache.set(key, v); return v;
  }
  async detail(type, id) { return this.cached(`detail:${type}:${id}`, () => this.tmdb.details(type, id)); }
  async dubFor(type, item) {
    if (item.original_language === 'hi') return { isDubbed: false, score: 0, signals: [] };
    return this.cached(`dub:${type}:${item.id}`, async () => {
      try { const d = await this.detail(type, item.id); return classifyDub(d); }
      catch { return { isDubbed: false, score: 0, signals: [] }; }
    });
  }
  // Enrich list items with detail (for tt ids), bounded concurrency-ish via Promise.all on <= pageSize items.
  async enrich(type, items, { withDub = false } = {}) {
    const out = [];
    for (const raw of items) {
      let detail = null;
      try { detail = await this.detail(type, raw.id); } catch { /* keep raw shaping, tmdb: fallback id */ }
      let dub = { isDubbed: false };
      if (withDub) dub = await this.dubFor(type, raw);
      const meta = shapeMeta(raw, type, detail, { isDubbed: dub.isDubbed });
      if (meta) out.push({ meta, raw, isDubbed: dub.isDubbed, dubScore: dub.score });
    }
    return out;
  }

  async pool(def) {
    const type = def.type; const t = today();
    const disc = (params, page) => this.tmdb.discover(type, params, page);
    switch (def.kind) {
      case 'latest': return (await disc({ with_original_language: 'hi', sort_by: type === 'movie' ? 'primary_release_date.desc' : 'first_air_date.desc', 'vote_count.gte': 5, ...(type === 'movie' ? { 'primary_release_date.lte': t } : { 'first_air_date.lte': t }) })).results || [];
      case 'upcoming': return (await disc({ with_original_language: 'hi', sort_by: 'primary_release_date.asc', 'primary_release_date.gte': t })).results || [];
      case 'popular': return (await disc({ with_original_language: 'hi', sort_by: 'popularity.desc' })).results || [];
      case 'top': return (await disc({ with_original_language: 'hi', sort_by: 'vote_average.desc', 'vote_count.gte': 100 })).results || [];
      case 'classics': return (await disc({ with_original_language: 'hi', sort_by: 'vote_average.desc', 'vote_count.gte': 50, ...(type === 'movie' ? { 'primary_release_date.lte': '1999-12-31' } : { 'first_air_date.lte': '1999-12-31' }) })).results || [];
      case 'genre': return (await disc({ with_original_language: 'hi', with_genres: def.genreId, sort_by: 'popularity.desc' })).results || [];
      case 'kids': {
        const params = type === 'movie'
          ? { with_original_language: 'hi', certification_country: 'IN', 'certification.lte': 'U', sort_by: 'popularity.desc', include_adult: 'false' }
          : { with_original_language: 'hi', with_genres: 10751, sort_by: 'popularity.desc', include_adult: 'false' };
        const r = await disc(params); return (r.results || []).filter(x => !x.adult);
      }
      case 'trending': {
        const r = await this.tmdb.trending(type); return (r.results || []).filter(x => x.original_language === 'hi');
      }
      case 'dubbed': {
        // Bounded: trending + popular pools only (2 pages trending, discover popular non-Hindi).
        const [tr, pop] = await Promise.all([
          this.tmdb.trending(type).catch(() => ({ results: [] })),
          this.tmdb.discover(type, { sort_by: 'popularity.desc' }).catch(() => ({ results: [] })),
        ]);
        const seen = new Set(); const candidates = [];
        for (const x of [...(tr.results || []), ...(pop.results || [])]) {
          if (x.original_language === 'hi' || seen.has(x.id)) continue; seen.add(x.id); candidates.push(x);
        }
        const checked = [];
        for (const c of candidates.slice(0, 40)) { const d = await this.dubFor(type, c); if (d.isDubbed) checked.push(c); }
        return checked;
      }
      default: return [];
    }
  }

  async getCatalog(def, { search, skip = 0 } = {}) {
    const type = def.type;
    if (search) {
      const r = await this.tmdb.search(type, search);
      const items = r.results || [];
      // dub-check non-Hindi results (bounded to first 20)
      const annotated = [];
      for (const it of items.slice(0, 20)) {
        const d = it.original_language === 'hi' ? { isDubbed: false } : await this.dubFor(type, it);
        annotated.push({ ...it, isDubbed: d.isDubbed });
      }
      const ranked = rankSearchResults(annotated);
      const enriched = await this.enrich(type, ranked, {});
      return enriched.map(e => ({ ...e.meta, ...(e.raw.original_language !== 'hi' && annotated.find(a => a.id === e.raw.id)?.isDubbed ? { description: `[Hindi Dubbed] ${e.meta.description || ''}`.trim() } : {}) }));
    }
    const poolKey = `pool:${def.id}`;
    const rawPool = await this.cached(poolKey, () => this.pool(def));
    const page = rawPool.slice(skip, skip + 20);
    const enriched = await this.enrich(type, page, { withDub: def.kind === 'dubbed' });
    return enriched.map(e => e.meta);
  }

  async getMeta(type, id) {
    const tmdbType = type === 'series' ? 'tv' : 'movie';
    let tmdbId = null; let foundType = tmdbType;
    if (/^tt\d+$/.test(id)) { const f = await this.tmdb.findByImdb(id); if (!f) return null; tmdbId = f.item.id; foundType = f.type; }
    else if (id.startsWith('tmdb:')) tmdbId = id.slice(5);
    else if (/^\d+$/.test(id)) tmdbId = id;
    else return null;
    const detail = await this.tmdb.details(foundType, tmdbId);
    const hiOverview = await this.tmdb.hindiOverview(foundType, tmdbId).catch(() => '');
    const dub = detail.original_language === 'hi' ? { isDubbed: false, score: 0, signals: [] } : classifyDub(detail);
    const cast = (detail.credits?.cast || []).slice(0, 10).map(c => c.name);
    const trailerObj = (detail.videos?.results || []).find(v => v.site === 'YouTube' && v.type === 'Trailer') || (detail.videos?.results || []).find(v => v.site === 'YouTube');
    const rawLike = { id: detail.id, title: detail.title, name: detail.name, poster_path: detail.poster_path, backdrop_path: detail.backdrop_path, release_date: detail.release_date, first_air_date: detail.first_air_date, vote_average: detail.vote_average, overview: hiOverview || detail.overview, genre_ids: [] };
    const meta = shapeMeta(rawLike, foundType, detail, { isDubbed: dub.isDubbed });
    if (!meta) return null;
    meta.description = (dub.isDubbed ? `[Hindi Dubbed · dub score ${dub.score}: ${dub.signals.join(', ')}] ` : '') + (hiOverview || detail.overview || '');
    if (cast.length) meta.cast = cast;
    if (detail.runtime) meta.runtime = `${detail.runtime} min`;
    if (detail.number_of_seasons) meta.runtime = `${detail.number_of_seasons} season(s)`;
    const rd = detail.release_date || detail.first_air_date; if (rd) meta.released = new Date(rd).toISOString();
    if (trailerObj) meta.trailers = [{ source: trailerObj.key, type: 'Trailer' }];
    if (dub.isDubbed) meta.links = [{ name: 'Hindi Dubbed', category: 'Dekhiyo', url: `https://www.themoviedb.org/${foundType}/${detail.id}` }];
    return meta;
  }
}
module.exports = { CatalogService };
