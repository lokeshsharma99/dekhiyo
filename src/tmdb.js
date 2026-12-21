'use strict';
class TmdbNotConfiguredError extends Error {
  constructor() { super('TMDB_API_KEY is not configured'); this.code = 'TMDB_NOT_CONFIGURED'; }
}
class TmdbClient {
  constructor({ apiKey, fetchFn, baseUrl } = {}) {
    this.apiKey = apiKey || '';
    this.fetchFn = fetchFn || globalThis.fetch;
    // A custom baseUrl means bridge mode: a local proxy adds the credential,
    // so no api_key is sent from here and the client counts as configured.
    this.bridged = !!baseUrl;
    this.baseUrl = baseUrl || 'https://api.themoviedb.org/3';
  }
  get configured() { return !!this.apiKey || this.bridged; }
  async get(path, params = {}) {
    if (!this.configured) throw new TmdbNotConfiguredError();
    const url = new URL(this.baseUrl + path);
    if (this.apiKey) url.searchParams.set('api_key', this.apiKey);
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    const res = await this.fetchFn(url.toString());
    if (!res.ok) throw new Error(`TMDB ${res.status} for ${path}`);
    return res.json();
  }
  discover(type, params, page = 1) { return this.get(`/discover/${type}`, { page, ...params }); }
  trending(type, page = 1) { return this.get(`/trending/${type}/week`, { page }); }
  search(type, query, page = 1) { return this.get(`/search/${type}`, { query, page, include_adult: 'false' }); }
  // details with everything dub detection + meta need, in ONE call
  details(type, id, language) {
    const append = type === 'movie'
      ? 'external_ids,translations,alternative_titles,videos,credits,release_dates'
      : 'external_ids,translations,alternative_titles,videos,credits,content_ratings';
    return this.get(`/${type}/${id}`, { append_to_response: append, ...(language ? { language } : {}) });
  }
  async hindiOverview(type, id) {
    try { const d = await this.get(`/${type}/${id}`, { language: 'hi-IN' }); return d.overview || ''; }
    catch { return ''; }
  }
  async findByImdb(imdbId) {
    const r = await this.get(`/find/${imdbId}`, { external_source: 'imdb_id' });
    if (r.movie_results?.length) return { type: 'movie', item: r.movie_results[0] };
    if (r.tv_results?.length) return { type: 'tv', item: r.tv_results[0] };
    return null;
  }
}
module.exports = { TmdbClient, TmdbNotConfiguredError };
