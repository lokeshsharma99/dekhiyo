'use strict';
// Vercel serverless entry: exports the Express app built by src/server.js.
// TMDB_API_KEY comes from the Vercel project's environment variables.
const { createApp } = require('../src/server');
const { TmdbClient } = require('../src/tmdb');
const { MockTmdb } = require('../src/mockTmdb');

const tmdb = process.env.TMDB_MOCK === '1'
  ? new MockTmdb()
  : new TmdbClient({ apiKey: process.env.TMDB_API_KEY || '', baseUrl: process.env.TMDB_BASE_URL || undefined });

module.exports = createApp({ tmdb });
