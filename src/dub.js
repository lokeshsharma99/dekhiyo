'use strict';
/**
 * Hindi dub detection - heuristic scoring over TMDB signals.
 * Threshold (default 50, env DUB_THRESHOLD) documented in README.
 *  +40  Hindi translation present (translations[] has iso_639_1 'hi')
 *  +25  Hindi alternative title (alternative title for IN, or a title in Devanagari)
 *  +20  Hindi overview present (translation data.overview or hi-IN detail overview)
 *  +10  Hindi in spoken_languages (details)
 *  +5   India (IN) release info present (release_dates / release_info for IN)
 * A title with ONLY an IN release (+5) or ONLY spoken Hindi (+10) is NOT dubbed.
 * Hindi translation + Hindi overview = 60 -> dubbed. Translation + alt title = 65 -> dubbed.
 */
const DUB_THRESHOLD = Number(process.env.DUB_THRESHOLD || 50);
const DEVANAGARI = /[\u0900-\u097F]/;

function extractDubSignals(payload) {
  if (!payload || typeof payload !== 'object') return {};
  const translations = payload.translations?.translations || payload.translations || [];
  const hiTr = Array.isArray(translations) ? translations.find(t => t.iso_639_1 === 'hi') : null;
  const altRaw = payload.alternative_titles?.titles || payload.alternative_titles?.results || payload.alternative_titles || [];
  const altTitles = Array.isArray(altRaw) ? altRaw : [];
  const hasHindiAltTitle = altTitles.some(t => (t.iso_3166_1 === 'IN') || (t.title && DEVANAGARI.test(t.title)));
  const spoken = payload.spoken_languages || [];
  const hasHindiSpoken = Array.isArray(spoken) && spoken.some(l => (l.iso_639_1 || l.iso) === 'hi');
  const relRaw = payload.release_dates?.results || payload.release_info?.results || [];
  const hasINRelease = Array.isArray(relRaw) && relRaw.some(r => r.iso_3166_1 === 'IN');
  return {
    hasHindiTranslation: !!hiTr,
    hindiOverview: !!(hiTr && hiTr.data && (hiTr.data.overview || hiTr.data.synopsis)) || !!payload.hindiOverview,
    hasHindiAltTitle,
    hasHindiSpoken,
    hasINRelease,
  };
}
function computeDubScore(signals) {
  let score = 0; const found = [];
  if (signals.hasHindiTranslation) { score += 40; found.push('hindi-translation'); }
  if (signals.hasHindiAltTitle) { score += 25; found.push('hindi-alt-title'); }
  if (signals.hindiOverview) { score += 20; found.push('hindi-overview'); }
  if (signals.hasHindiSpoken) { score += 10; found.push('hindi-spoken'); }
  if (signals.hasINRelease) { score += 5; found.push('in-release'); }
  return { score, signals: found };
}
function classifyDub(payload, threshold = DUB_THRESHOLD) {
  const signals = extractDubSignals(payload);
  const { score, signals: found } = computeDubScore(signals);
  return { score, isDubbed: score >= threshold, threshold, signals: found };
}
module.exports = { DUB_THRESHOLD, extractDubSignals, computeDubScore, classifyDub };
