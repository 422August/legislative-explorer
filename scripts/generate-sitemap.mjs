// scripts/generate-sitemap.mjs
/**
 * 立委圖鑑 (Taiwan Legislative Archive) - Sitemap Generator
 * Generates sitemap.xml with all static routes, term pages, committees, meetings,
 * and legislator detail pages (Term 1 from local JSON, Terms 2-11 from OpenFun v2 API).
 */

import fs from 'node:fs';
import path from 'node:path';

const SITE_ORIGIN = 'https://legislative.august0422.com';
const API_BASE_URL = 'https://v2.ly.govapi.tw/v2';
const MAX_TERM = 11;
const TODAY = new Date().toISOString().slice(0, 10);

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildUrlEntry({ loc, lastmod, changefreq, priority }) {
  const lines = [
    '  <url>',
    `    <loc>${escapeXml(loc)}</loc>`
  ];
  if (lastmod) lines.push(`    <lastmod>${lastmod}</lastmod>`);
  if (changefreq) lines.push(`    <changefreq>${changefreq}</changefreq>`);
  if (priority) lines.push(`    <priority>${priority}</priority>`);
  lines.push('  </url>');
  return lines.join('\n');
}

async function fetchTermLegislators(term) {
  if (term === 1) {
    const raw = JSON.parse(
      fs.readFileSync(path.resolve('static/data/term-01-legislators.json'), 'utf8')
    );
    return Array.isArray(raw) ? raw : (raw.legislators || []);
  }
  const url = `${API_BASE_URL}/legislators?%E5%B1%86=${term}&limit=300`;
  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status} for term ${term}`);
  }
  const data = await resp.json();
  return data.legislators || [];
}

async function main() {
  const entries = [];

  // Core pages
  entries.push(buildUrlEntry({ loc: `${SITE_ORIGIN}/`, lastmod: TODAY, changefreq: 'weekly', priority: '1.0' }));
  entries.push(buildUrlEntry({ loc: `${SITE_ORIGIN}/bills`, lastmod: TODAY, changefreq: 'daily', priority: '0.8' }));
  entries.push(buildUrlEntry({ loc: `${SITE_ORIGIN}/about`, changefreq: 'monthly', priority: '0.5' }));

  // Term, committee, and meeting index pages
  for (let t = MAX_TERM; t >= 1; t--) {
    entries.push(buildUrlEntry({
      loc: `${SITE_ORIGIN}/term/${t}`,
      lastmod: t === MAX_TERM ? TODAY : undefined,
      changefreq: t === MAX_TERM ? 'weekly' : (t === 1 ? 'yearly' : 'monthly'),
      priority: t === MAX_TERM ? '0.9' : '0.8'
    }));

    if (t >= 2) {
      entries.push(buildUrlEntry({
        loc: `${SITE_ORIGIN}/term/${t}/committees`,
        lastmod: t === MAX_TERM ? TODAY : undefined,
        changefreq: t === MAX_TERM ? 'weekly' : 'monthly',
        priority: '0.7'
      }));
      entries.push(buildUrlEntry({
        loc: `${SITE_ORIGIN}/term/${t}/meetings`,
        lastmod: t === MAX_TERM ? TODAY : undefined,
        changefreq: t === MAX_TERM ? 'weekly' : 'monthly',
        priority: t === MAX_TERM ? '0.7' : '0.6'
      }));
    }
  }

  // All legislator detail pages (Terms 1-11)
  let totalLegislators = 0;
  for (let t = MAX_TERM; t >= 1; t--) {
    try {
      const list = await fetchTermLegislators(t);
      const seenNames = new Set();
      for (const item of list) {
        const name = (item['委員姓名'] || item.name || '').trim();
        if (!name || seenNames.has(name)) continue;
        seenNames.add(name);
        totalLegislators++;
        entries.push(buildUrlEntry({
          loc: `${SITE_ORIGIN}/term/${t}/legislator/${encodeURIComponent(name)}`,
          changefreq: t === MAX_TERM ? 'weekly' : 'yearly',
          priority: t === MAX_TERM ? '0.8' : '0.6'
        }));
      }
      console.log(`Term ${t}: ${seenNames.size} legislators`);
    } catch (err) {
      console.warn(`Warning: failed to load term ${t} legislators (${err.message})`);
    }
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entries.join('\n'),
    '</urlset>',
    ''
  ].join('\n');

  const outPath = path.resolve('sitemap.xml');
  fs.writeFileSync(outPath, xml, 'utf8');
  console.log(`Generated ${outPath} with ${entries.length} URLs (${totalLegislators} legislators).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
