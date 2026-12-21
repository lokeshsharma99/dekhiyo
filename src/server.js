'use strict';
const express = require('express');
const path = require('path');
const { decodeConfig, catalogsFromConfig, defaultConfig, CATALOG_DEFS, DEF_BY_ID } = require('./config');
const { CatalogService } = require('./catalogs');
const { TtlCache } = require('./cache');
const { TmdbNotConfiguredError } = require('./tmdb');

function buildManifest(cfg) {
  return {
    id: 'community.dekhiyo', version: '1.0.0', name: 'Dekhiyo',
    description: 'Hindi-first catalogs from TMDB: Hindi originals, Hindi dubbed, classics, kids and genre rows. Catalog + meta only, no streams.',
    logo: 'https://placehold.co/256x256?text=Dekhiyo',
    resources: ['catalog', 'meta'], types: ['movie', 'series'],
    idPrefixes: ['tt', 'tmdb:'],
    catalogs: catalogsFromConfig(cfg),
    behaviorHints: { configurable: true, configurationRequired: false },
  };
}
function parseExtra(str) {
  const out = {};
  if (!str) return out;
  for (const part of String(str).split('&')) { const [k, ...v] = part.split('='); out[decodeURIComponent(k)] = decodeURIComponent(v.join('=')); }
  return out;
}
function createApp({ tmdb, cache } = {}) {
  const app = express();
  const svc = new CatalogService(tmdb, cache || new TtlCache(Number(process.env.CACHE_TTL_MS || 6 * 60 * 60 * 1000)));
  app.use((req, res, next) => { res.set('Access-Control-Allow-Origin', '*'); res.set('Cache-Control', 'max-age=3600'); next(); });

  const manifest = cfg => (req, res) => res.json(buildManifest(cfg));
  const catalog = cfg => async (req, res) => {
    const def = DEF_BY_ID[req.params.id];
    if (!def || (req.params.type !== def.type && !(def.type === 'tv' && req.params.type === 'series'))) return res.json({ metas: [] });
    const extra = parseExtra(req.params.extra || req.url.split('?')[1] || '');
    const search = req.query.search || extra.search; const skip = Number(req.query.skip || extra.skip || 0);
    try { res.json({ metas: await svc.getCatalog(def, { search, skip }) }); }
    catch (e) {
      if (e instanceof TmdbNotConfiguredError || e.code === 'TMDB_NOT_CONFIGURED') { console.error('[dekhiyo] catalog error: TMDB_API_KEY not configured'); return res.json({ metas: [] }); }
      console.error('[dekhiyo] catalog error:', e.message); return res.json({ metas: [] });
    }
  };
  const meta = async (req, res) => {
    try { const m = await svc.getMeta(req.params.type, req.params.id.replace(/\.json$/, '')); return m ? res.json({ meta: m }) : res.status(404).json({ meta: null }); }
    catch (e) { console.error('[dekhiyo] meta error:', e.message); return res.status(404).json({ meta: null }); }
  };
  const configure = (req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'configure.html'));

  app.get('/health', (req, res) => res.json({ ok: true, tmdbConfigured: !!tmdb.configured }));
  app.get('/defaults.json', (req, res) => res.json({ defs: CATALOG_DEFS, defaultConfig: defaultConfig() }));
  app.get('/manifest.json', manifest(defaultConfig()));
  app.get('/configure', configure);
  app.get('/:config/configure', configure);
  app.get('/:config/manifest.json', (req, res) => res.json(buildManifest(decodeConfig(req.params.config))));
  app.get('/catalog/:type/:id/:extra.json', catalog(defaultConfig()));
  app.get('/catalog/:type/:id.json', catalog(defaultConfig()));
  app.get('/:config/catalog/:type/:id/:extra.json', (req, res, next) => catalog(decodeConfig(req.params.config))(req, res, next));
  app.get('/:config/catalog/:type/:id.json', (req, res, next) => catalog(decodeConfig(req.params.config))(req, res, next));
  app.get('/meta/:type/:id.json', meta);
  app.get('/:config/meta/:type/:id.json', meta);
  return app;
}
module.exports = { createApp, buildManifest, parseExtra };
