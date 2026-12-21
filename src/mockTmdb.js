'use strict';
// Deterministic fake TMDB client for smoke/unit tests. Same interface as TmdbClient.
const MOVIES = [
  { id: 101, title: 'Mock Hindi Film', original_language: 'hi', poster_path: '/a.jpg', backdrop_path: '/ab.jpg', release_date: '2024-05-01', vote_average: 8.1, overview: 'Ek mock kahani.', genre_ids: [28], popularity: 99 },
  { id: 102, title: 'Mock English Film', original_language: 'en', poster_path: '/b.jpg', backdrop_path: '/bb.jpg', release_date: '2023-03-02', vote_average: 7.4, overview: 'A mock story.', genre_ids: [18], popularity: 80 },
];
const DETAILS = {
  101: { external_ids: { imdb_id: 'tt1010101' }, genres: [{ id: 28, name: 'Action' }], spoken_languages: [{ iso_639_1: 'hi' }], translations: { translations: [{ iso_639_1: 'hi', data: { overview: 'Hindi overview' } }] }, alternative_titles: { titles: [] }, videos: { results: [{ site: 'YouTube', type: 'Trailer', key: 'abc123' }] }, credits: { cast: [{ name: 'Actor One' }] }, runtime: 120, original_language: 'hi' },
  102: { external_ids: { imdb_id: 'tt2020202' }, genres: [{ id: 18, name: 'Drama' }], spoken_languages: [{ iso_639_1: 'en' }], translations: { translations: [{ iso_639_1: 'hi', data: { overview: 'Hindi dubbed overview' } }] }, alternative_titles: { titles: [{ iso_3166_1: 'IN', title: 'Mock Hindi Naam' }] }, videos: { results: [] }, credits: { cast: [{ name: 'Actor Two' }] }, runtime: 110, original_language: 'en', release_dates: { results: [{ iso_3166_1: 'IN', release_dates: [{}] }] } },
};
class MockTmdb {
  get configured() { return true; }
  async discover() { return { results: MOVIES }; }
  async trending() { return { results: MOVIES }; }
  async search(type, query) { return { results: MOVIES.filter(m => (m.title + m.original_language).toLowerCase().includes(String(query).toLowerCase().slice(0, 2)) || true) }; }
  async details(type, id) { const base = MOVIES.find(m => m.id === Number(id)) || MOVIES[0]; return { ...base, ...(DETAILS[base.id] || {}) }; }
  async hindiOverview() { return ''; }
  async findByImdb(imdbId) { const id = imdbId === 'tt1010101' ? 101 : 102; const item = MOVIES.find(m => m.id === id); return { type: 'movie', item }; }
}
module.exports = { MockTmdb, MOVIES, DETAILS };
