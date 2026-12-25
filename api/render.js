import fs from 'node:fs';
import path from 'node:path';

const SITE_ORIGIN = 'https://legislative.august0422.com';
const API_BASE = 'https://v2.ly.govapi.tw/v2';
const SITE_SHORT = '立委圖鑑';
const DEFAULT_TITLE = '立委圖鑑｜台灣立法院第 1–11 屆立法委員名單、政黨選區與提案查詢';
const DEFAULT_DESC = '查詢台灣立法院第 1 屆（1948 年）至第 11 屆（2024–2028）2,800+ 位歷屆立法委員名單、政黨席次、選區、學經歷、法律提案進度、委員會召委與質詢紀錄。';
const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/static/images/og-image.png?v=2`;
const DEFAULT_ROBOTS = 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1';
const CURRENT_TERM = 11;

const FALLBACK_TERM_DATES = [
  { term: 1, years: '1948–1993', seats: 1183, name: '第 1 屆', description: '行憲首屆「萬年國會」，含歷次增額選舉（至民國80年退職生效）。' },
  { term: 2, years: '1993–1996', seats: 165, name: '第 2 屆', description: '台灣全面改選後首屆國會，三年任期制，確立民主代議機制。' },
  { term: 3, years: '1996–1999', seats: 171, name: '第 3 屆', description: '第三屆立法委員，朝野三黨不過半政治生態初現。' },
  { term: 4, years: '1999–2002', seats: 228, name: '第 4 屆', description: '第四屆立法委員，精省後立院席次擴編至225席加上僑選增額。' },
  { term: 5, years: '2002–2005', seats: 231, name: '第 5 屆', description: '第五屆立法委員，首次政黨輪替後的國會議事運作。' },
  { term: 6, years: '2005–2008', seats: 238, name: '第 6 屆', description: '最後一屆三年任期及225席制，任內通過國會改革憲法修正案。' },
  { term: 7, years: '2008–2012', seats: 128, name: '第 7 屆', description: '國會減半新制首屆：單一選區兩票制、任期延長為四年、113席基準。' },
  { term: 8, years: '2012–2016', seats: 124, name: '第 8 屆', description: '第八屆立法委員，立法院開放資料與數位化議事系統初期。' },
  { term: 9, years: '2016–2020', seats: 128, name: '第 9 屆', description: '第九屆立法委員，民進黨首次取得國會過半席次與院長職務。' },
  { term: 10, years: '2020–2024', seats: 120, name: '第 10 屆', description: '第十屆立法委員，推動數位國會及議事直播（IVOD全面整合）。' },
  { term: 11, years: '2024–2028', seats: 123, name: '第 11 屆', description: '現任國會屆次，三黨不過半多元競爭格局，持續運作中。' }
];

const COMMITTEES_CURRENT = [
  { id: 15, name: '內政委員會', desc: '審查內政部、中選會、陸委會、原民會、客委會等主管法案與預算。' },
  { id: 35, name: '外交及國防委員會', desc: '審查外交部、國防部、僑委會、退輔會、國安局等主管法案與預算。' },
  { id: 19, name: '經濟委員會', desc: '審查經濟部、農業部、國發會、公平會等主管法案與預算。' },
  { id: 20, name: '財政委員會', desc: '審查財政部、央行、金管會、審計部、主計總處等主管法案與預算。' },
  { id: 22, name: '教育及文化委員會', desc: '審查教育部、文化部、國科會、中研院、故宮等主管法案與預算。' },
  { id: 23, name: '交通委員會', desc: '審查交通部、數位發展部、NCC等主管法案與預算。' },
  { id: 36, name: '司法及法制委員會', desc: '審查司法院、法務部、考試院相關機關與立法院組織規程。' },
  { id: 26, name: '社會福利及衛生環境委員會', desc: '審查衛福部、勞動部、環境部等主管法案與預算。' }
];

const COMMITTEES_SPECIAL = [
  { id: 27, name: '程序委員會', desc: '核定院會議事日程、排列法案審議順序及議程分配。' },
  { id: 28, name: '紀律委員會', desc: '審議院會移送之立法委員懲戒案件與議會自律事項。' },
  { id: 29, name: '修憲委員會', desc: '研擬與審查憲法修正案、領土變更案等憲政改革事宜。' },
  { id: 30, name: '經費稽核委員會', desc: '每月份按期稽核本院經費收支、各項採購與單據憑證。' }
];

const COMMITTEES_HISTORICAL = [
  { id: 16, name: '外交及僑務委員會', desc: '國會改革前外交及僑務政策審查委員會。' },
  { id: 17, name: '科技及資訊委員會', desc: '國會改革前科技、資訊及公共工程審查委員會。' },
  { id: 18, name: '國防委員會', desc: '國會改革前國防部及退輔會專責審查委員會。' },
  { id: 21, name: '預算及決算委員會', desc: '國會改革前中央政府總預算案與決算報告專責委員會。' },
  { id: 24, name: '司法委員會', desc: '國會改革前司法院與法務部專責審查委員會。' },
  { id: 25, name: '法制委員會', desc: '國會改革前考試院法制與行政院各部會組織法審查委員會。' }
];

const ALL_COMMITTEES = [...COMMITTEES_CURRENT, ...COMMITTEES_SPECIAL, ...COMMITTEES_HISTORICAL];

const HOME_JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      name: '立委圖鑑',
      alternateName: ['台灣立委圖鑑', 'Taiwan Legislative Archive', 'LYDB'],
      url: `${SITE_ORIGIN}/`,
      inLanguage: 'zh-TW',
      description: '立委圖鑑收錄中華民國台灣立法院第1屆至第11屆立法委員名錄、法律提案、委員會、議事會議與質詢紀錄檢索。',
      potentialAction: {
        '@type': 'SearchAction',
        target: `${SITE_ORIGIN}/bills?q={search_term_string}`,
        'query-input': 'required name=search_term_string'
      }
    },
    {
      '@type': 'Dataset',
      name: '立委圖鑑 — 中華民國立法院第1屆至第11屆委員與議事資料庫',
      description: '立委圖鑑收錄中華民國台灣立法院第1屆（1948年）至第11屆歷屆立法委員名錄、政黨與選區分佈、法律草案提案與連署、委員會分組、會議議事錄及質詢紀錄等國會公開資料。',
      url: `${SITE_ORIGIN}/`,
      creator: {
        '@type': 'Organization',
        name: '立委圖鑑（Taiwan Legislative Archive）',
        url: `${SITE_ORIGIN}/`
      },
      keywords: ['立委圖鑑', '立法院', '歷屆立法委員', '法律提案', '國會開放資料', 'Taiwan Legislative Yuan'],
      license: 'https://creativecommons.org/licenses/by/4.0/',
      inLanguage: 'zh-TW',
      temporalCoverage: '1948/..',
      spatialCoverage: 'Taiwan'
    }
  ]
};

let cachedHtml = null;
let cachedTermDates = null;
let cachedTerm1List = null;
let cachedTerm1Map = null;

function getIndexHtml() {
  if (!cachedHtml) {
    cachedHtml = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf-8');
  }
  return cachedHtml;
}

function getTermDates() {
  if (!cachedTermDates) {
    try {
      const raw = fs.readFileSync(path.join(process.cwd(), 'static/data/term-dates.json'), 'utf-8');
      const parsed = JSON.parse(raw);
      cachedTermDates = Array.isArray(parsed) && parsed.length > 0 ? parsed : FALLBACK_TERM_DATES;
    } catch {
      cachedTermDates = FALLBACK_TERM_DATES;
    }
  }
  return cachedTermDates;
}

function getTermMeta(term) {
  const t = parseInt(term, 10);
  const found = getTermDates().find((item) => item.term === t);
  if (found) return found;
  if (t >= 7) {
    const startYear = 2008 + (t - 7) * 4;
    const endYear = startYear + 4;
    return { term: t, name: `第 ${t} 屆`, years: `${startYear}–${endYear}`, seats: 113, description: '' };
  }
  return { term: t, name: `第 ${t} 屆`, years: '', seats: 0, description: '' };
}

function getTerm1List() {
  if (!cachedTerm1List) {
    try {
      const raw = fs.readFileSync(path.join(process.cwd(), 'static/data/term-01-legislators.json'), 'utf-8');
      const parsed = JSON.parse(raw);
      cachedTerm1List = Array.isArray(parsed) ? parsed : (parsed.legislators || []);
    } catch {
      cachedTerm1List = [];
    }
  }
  return cachedTerm1List;
}

function getTerm1Map() {
  if (!cachedTerm1Map) {
    const map = new Map();
    for (const item of getTerm1List()) {
      const name = String(item['委員姓名'] || item.name || '').trim();
      if (name && !map.has(name)) {
        map.set(name, item);
      }
    }
    cachedTerm1Map = map;
  }
  return cachedTerm1Map;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonLd(obj) {
  return JSON.stringify(obj).replace(/</g, '\\u003c');
}

function safeDecode(str) {
  try {
    return decodeURIComponent(str);
  } catch {
    return null;
  }
}

function encodeCanonicalPath(pathname) {
  const clean = (pathname || '/').split('?')[0].split('#')[0] || '/';
  const withLead = clean.startsWith('/') ? clean : `/${clean}`;
  const trimmed = withLead.length > 1 ? withLead.replace(/\/+$/, '') : '/';
  if (trimmed === '/') return '/';
  const segments = trimmed.split('/').slice(1).map((seg) => {
    const decoded = safeDecode(seg);
    return encodeURIComponent(decoded === null ? seg : decoded);
  });
  return `/${segments.join('/')}`;
}

function normalizeImageUrl(url) {
  if (!url || typeof url !== 'string') return DEFAULT_OG_IMAGE;
  const trimmed = url.trim();
  if (!/^https?:\/\//i.test(trimmed)) return DEFAULT_OG_IMAGE;
  return trimmed.replace(/^(https?:\/\/[^/]+)\/+/, '$1/');
}

function getShortPartyName(party) {
  const clean = String(party || '').trim();
  if (!clean || clean === '無' || clean === '無黨籍' || clean === '無黨籍/資料闕如') return '無黨籍';
  if (clean.includes('中國國民黨') || clean === '國民黨') return '國民黨';
  if (clean.includes('民主進步黨') || clean === '民進黨') return '民進黨';
  if (clean.includes('台灣民眾黨') || clean === '民眾黨') return '民眾黨';
  if (clean.includes('時代力量')) return '時力';
  if (clean.includes('台灣基進')) return '基進';
  const stripped = clean.replace(/^(中華民國|台灣|臺灣)/, '').trim() || clean;
  return stripped.length > 6 ? stripped.slice(0, 6) : stripped;
}

function getShortAreaName(area) {
  const clean = String(area || '').trim();
  if (!clean) return '不分區';
  if (clean.includes('全國不分區')) return '不分區';
  if (clean.includes('僑居國外')) return '僑選';
  return clean.replace(/選舉區$/, '').replace(/第(\d+)選區/, '第$1選區');
}

function extractUniqueCommittees(rawCommittees) {
  if (!Array.isArray(rawCommittees)) return [];
  const seen = new Set();
  const list = [];
  for (const raw of rawCommittees) {
    const cleaned = String(raw || '')
      .replace(/^第\d+屆第\d+會期[：:\s]*/, '')
      .replace(/[（(].*?[）)]/g, '')
      .trim();
    if (cleaned && !seen.has(cleaned)) {
      seen.add(cleaned);
      list.push(cleaned);
    }
  }
  return list;
}

function stripHtmlTags(str) {
  return String(str || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
}

function truncate(str, maxLen) {
  const s = stripHtmlTags(str);
  if (s.length <= maxLen) return s;
  return `${s.slice(0, maxLen - 1)}…`;
}

function toStringArray(val) {
  if (Array.isArray(val)) return val.map((x) => String(x || '').trim()).filter(Boolean);
  if (typeof val === 'string' && val.trim()) return [val.trim()];
  return [];
}

function buildBreadcrumbLd(items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url
    }))
  };
}

function summarizeParties(legislators, topN = 3) {
  const counts = new Map();
  for (const item of legislators) {
    const party = getShortPartyName(item['黨籍'] || item.party || '無黨籍');
    counts.set(party, (counts.get(party) || 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, topN)
    .map(([p, c]) => `${p} ${c} 席`)
    .join('、');
}

async function fetchJson(url, timeoutMs = 2800) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: { 'Accept': 'application/json' }
    });
    if (!resp.ok) {
      return { ok: false, status: resp.status, data: null };
    }
    const data = await resp.json();
    return { ok: true, status: resp.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally {
    clearTimeout(timer);
  }
}

function renderBreadcrumbHtml(items) {
  const links = items.map((item, idx) => {
    if (idx === items.length - 1) {
      return `<span>${escapeHtml(item.name)}</span>`;
    }
    return `<a href="${escapeHtml(item.path)}">${escapeHtml(item.name)}</a>`;
  });
  return `<nav class="breadcrumb" aria-label="檢索路徑">${links.join(' / ')}</nav>`;
}

function renderListSection(heading, items) {
  if (!items || items.length === 0) return '';
  return `<section><h2>${escapeHtml(heading)}</h2><ul>${items.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul></section>`;
}

function extractQueryParams(req) {
  const params = new URLSearchParams();
  if (req && req.url) {
    try {
      const parsed = new URL(String(req.url), SITE_ORIGIN);
      for (const [k, v] of parsed.searchParams.entries()) {
        if (k !== 'path') params.set(k, v);
      }
    } catch {
      // ignore malformed URL
    }
  }
  if (req && req.query && typeof req.query === 'object') {
    for (const [k, v] of Object.entries(req.query)) {
      if (k === 'path') continue;
      if (Array.isArray(v)) {
        if (v.length > 0 && v[0] !== undefined) params.set(k, String(v[0]));
      } else if (v !== undefined && v !== null) {
        params.set(k, String(v));
      }
    }
  }
  return params;
}

function buildNotFoundPage(message = '找不到指定頁面') {
  return {
    status: 404,
    robots: 'noindex, follow',
    title: `找不到頁面｜${SITE_SHORT}`,
    description: '您所查詢的立法院頁面不存在或已移除，請返回立委圖鑑首頁重新檢索。',
    canonicalUrl: `${SITE_ORIGIN}/`,
    ogImage: DEFAULT_OG_IMAGE,
    jsonLd: null,
    cacheControl: 'public, max-age=0, s-maxage=300',
    bodyHtml: `
      <section class="empty-state">
        <h1>${escapeHtml(message)}</h1>
        <p>您所查詢的頁面不存在或網址有誤，請返回首頁或前往第 ${CURRENT_TERM} 屆立法委員名冊。</p>
        <nav aria-label="返回連結">
          <ul>
            <li><a href="/">返回立委圖鑑首頁</a></li>
            <li><a href="/term/${CURRENT_TERM}">第 ${CURRENT_TERM} 屆立法委員名冊</a></li>
            <li><a href="/bills">法律議案查詢</a></li>
          </ul>
        </nav>
      </section>
    `
  };
}

export function resolveMeta(rawPath) {
  const cleanPath = (rawPath || '/').split('?')[0].split('#')[0] || '/';
  const normalized = encodeCanonicalPath(cleanPath);
  return {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESC,
    url: `${SITE_ORIGIN}${normalized}`
  };
}

async function resolveLegislatorPage(termStr, rawName) {
  const term = parseInt(termStr, 10);
  const name = safeDecode(rawName);
  if (!Number.isInteger(term) || term < 1 || !name || !name.trim()) {
    return buildNotFoundPage('查無該立法委員檔案');
  }
  const cleanName = name.trim();
  const termMeta = getTermMeta(term);
  const canonicalUrl = `${SITE_ORIGIN}/term/${term}/legislator/${encodeURIComponent(cleanName)}`;
  const cacheControl = term <= 10
    ? 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800'
    : 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400';

  const breadcrumbs = [
    { name: '首頁', path: '/', url: `${SITE_ORIGIN}/` },
    { name: `第 ${term} 屆立法委員`, path: `/term/${term}`, url: `${SITE_ORIGIN}/term/${term}` },
    { name: cleanName, path: `/term/${term}/legislator/${encodeURIComponent(cleanName)}`, url: canonicalUrl }
  ];

  let leg = null;
  let proposeTotal = null;
  let proposeBills = [];
  let cosignTotal = null;

  if (term === 1) {
    leg = getTerm1Map().get(cleanName) || null;
    if (!leg) {
      return buildNotFoundPage(`查無第 1 屆立法委員「${cleanName}」`);
    }
  } else {
    const legUrl = `${API_BASE}/legislators/${term}/${encodeURIComponent(cleanName)}`;
    const fetches = [fetchJson(legUrl)];
    if (term >= 5) {
      fetches.push(fetchJson(`${API_BASE}/legislators/${term}/${encodeURIComponent(cleanName)}/propose_bills?page=1&limit=5`));
      fetches.push(fetchJson(`${API_BASE}/legislators/${term}/${encodeURIComponent(cleanName)}/cosign_bills?page=1&limit=1`));
    }
    const [legRes, propRes, cosignRes] = await Promise.all(fetches);

    if (legRes.status === 404) {
      return buildNotFoundPage(`查無第 ${term} 屆立法委員「${cleanName}」`);
    }
    const candidate = legRes.ok && legRes.data ? (legRes.data.data || legRes.data) : null;
    if (candidate && candidate['委員姓名']) {
      leg = candidate;
    }
    if (propRes && propRes.ok && propRes.data) {
      if (typeof propRes.data.total === 'number') proposeTotal = propRes.data.total;
      if (Array.isArray(propRes.data.bills)) proposeBills = propRes.data.bills;
    }
    if (cosignRes && cosignRes.ok && cosignRes.data && typeof cosignRes.data.total === 'number') {
      cosignTotal = cosignRes.data.total;
    }
  }

  if (!leg) {
    const title = `${cleanName}｜第${term}屆立法委員 提案・學經歷・委員會檔案｜${SITE_SHORT}`;
    const description = truncate(
      `查詢中華民國立法院第${term}屆立法委員${cleanName}之政黨選區、學經歷、所屬委員會、法律提案、會議出席與質詢紀錄。`,
      140
    );
    return {
      status: 200,
      robots: DEFAULT_ROBOTS,
      title,
      description,
      canonicalUrl,
      ogImage: DEFAULT_OG_IMAGE,
      cacheControl: 'public, max-age=0, s-maxage=600, stale-while-revalidate=3600',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          buildBreadcrumbLd(breadcrumbs),
          {
            '@type': 'ProfilePage',
            name: title,
            url: canonicalUrl,
            mainEntity: {
              '@type': 'Person',
              name: cleanName,
              jobTitle: `中華民國立法院第 ${term} 屆立法委員`,
              description,
              url: canonicalUrl
            }
          }
        ]
      },
      bodyHtml: `
        <article>
          ${renderBreadcrumbHtml(breadcrumbs)}
          <h1>${escapeHtml(cleanName)} — 第 ${term} 屆立法委員</h1>
          <p>${escapeHtml(description)}</p>
          <p><a href="/term/${term}">返回第 ${term} 屆全體立法委員名單</a></p>
        </article>
      `
    };
  }

  const party = String(leg['黨籍'] || '無黨籍').trim();
  const shortParty = getShortPartyName(party);
  const area = String(leg['選區名稱'] || (term === 1 ? '第一屆代表' : '全國不分區及僑居國外國民')).trim();
  const shortArea = getShortAreaName(area);
  const ename = String(leg['委員英文姓名'] || '').trim();
  const degrees = toStringArray(leg['學歷']);
  const experiences = toStringArray(leg['經歷']);
  const rawCommittees = toStringArray(leg['委員會']);
  const uniqueCommittees = extractUniqueCommittees(rawCommittees);
  const topCommittees = uniqueCommittees.slice(0, 2).join('、');
  const hasLeft = leg['是否離職'] === '是';
  const onboardDate = String(leg['到職日'] || '').trim();
  const picUrl = normalizeImageUrl(leg['照片位址']);
  const bioHighlight = truncate([...degrees.slice(0, 1), ...experiences.slice(0, 1)].join('；'), 40);

  const title = term === 1
    ? `${cleanName}｜${shortParty}・${shortArea} 第1屆立法委員學經歷檔案｜${SITE_SHORT}`
    : `${cleanName}｜${shortParty}・${shortArea} 第${term}屆立委提案與學經歷｜${SITE_SHORT}`;

  const rawDesc = (term >= 5 && typeof proposeTotal === 'number')
    ? `${cleanName}（${party}，${area}）第${term}屆立法委員完整檔案：主提案 ${proposeTotal} 件${typeof cosignTotal === 'number' ? `、連署 ${cosignTotal} 件` : ''}${topCommittees ? `，曾任${topCommittees}` : ''}。查詢學經歷、法律提案原文、會議出席與質詢紀錄。`
    : `${cleanName}（${party}，${area}）第${term}屆立法委員檔案${topCommittees ? `，所屬${topCommittees}` : ''}${bioHighlight ? `。學經歷：${bioHighlight}` : ''}。查詢完整委員資料、委員會與問政紀錄。`;
  const description = truncate(rawDesc, 140);

  const personEntity = {
    '@type': 'Person',
    name: cleanName,
    ...(ename ? { alternateName: ename } : {}),
    jobTitle: `中華民國立法院第 ${term} 屆立法委員`,
    affiliation: { '@type': 'Organization', name: party },
    ...(picUrl !== DEFAULT_OG_IMAGE ? { image: picUrl } : {}),
    ...(degrees.length > 0 ? { alumniOf: degrees.slice(0, 3) } : {}),
    description,
    url: canonicalUrl
  };

  const billItemsHtml = proposeBills
    .filter((b) => b && (b['議案編號'] || b.billNo))
    .map((b) => {
      const bNo = String(b['議案編號'] || b.billNo);
      const bName = String(b['議案名稱'] || b.billName || `議案 ${bNo}`);
      return `<li><a href="/term/${term}/bill/${encodeURIComponent(bNo)}">${escapeHtml(bName)}</a></li>`;
    })
    .join('');

  return {
    status: 200,
    robots: DEFAULT_ROBOTS,
    title,
    description,
    canonicalUrl,
    ogImage: picUrl,
    cacheControl,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        buildBreadcrumbLd(breadcrumbs),
        {
          '@type': 'ProfilePage',
          name: title,
          url: canonicalUrl,
          mainEntity: personEntity
        }
      ]
    },
    bodyHtml: `
      <article>
        ${renderBreadcrumbHtml(breadcrumbs)}
        <h1>${escapeHtml(cleanName)} — 第 ${term} 屆立法委員（${escapeHtml(party)}）</h1>
        <p>${escapeHtml(description)}</p>
        <dl>
          <dt>政黨</dt><dd>${escapeHtml(party)}</dd>
          <dt>選區</dt><dd>${escapeHtml(area)}</dd>
          <dt>屆別與任期</dt><dd>第 ${term} 屆${termMeta.years ? `（${escapeHtml(termMeta.years)}）` : ''}</dd>
          <dt>在任狀態</dt><dd>${hasLeft ? '已離職' : '現任在職'}</dd>
          ${onboardDate ? `<dt>到職日期</dt><dd>${escapeHtml(onboardDate)}</dd>` : ''}
          ${typeof proposeTotal === 'number' ? `<dt>本屆主提案數</dt><dd>${proposeTotal} 件</dd>` : ''}
          ${typeof cosignTotal === 'number' ? `<dt>本屆連署案數</dt><dd>${cosignTotal} 件</dd>` : ''}
        </dl>
        ${renderListSection('所屬委員會', rawCommittees.slice(0, 12))}
        ${renderListSection('學歷背景', degrees.slice(0, 10))}
        ${renderListSection('經歷要目', experiences.slice(0, 12))}
        ${billItemsHtml ? `<section><h2>近期主提案</h2><ul>${billItemsHtml}</ul></section>` : ''}
        <p><a href="/term/${term}">瀏覽第 ${term} 屆全體立法委員名單</a></p>
      </article>
    `
  };
}

async function resolveTermListPage(termStr) {
  const term = parseInt(termStr, 10);
  if (!Number.isInteger(term) || term < 1) {
    return buildNotFoundPage('查無該屆立法委員名冊');
  }
  const termMeta = getTermMeta(term);
  const canonicalUrl = `${SITE_ORIGIN}/term/${term}`;
  const breadcrumbs = [
    { name: '首頁', path: '/', url: `${SITE_ORIGIN}/` },
    { name: `第 ${term} 屆立法委員名單`, path: `/term/${term}`, url: canonicalUrl }
  ];

  let legislators = [];
  if (term === 1) {
    legislators = getTerm1List();
  } else {
    const res = await fetchJson(`${API_BASE}/legislators?%E5%B1%86=${term}&limit=300`);
    if (res.ok && res.data && Array.isArray(res.data.legislators)) {
      legislators = res.data.legislators;
    }
  }

  const count = legislators.length || termMeta.seats || 0;
  const partySummary = legislators.length > 0 ? summarizeParties(legislators, 3) : '';
  const yearsLabel = termMeta.years ? `（${termMeta.years}）` : '';

  const title = `第${term}屆立法委員名單${yearsLabel}｜${count ? `${count}席` : ''}政黨選區與提案查詢｜${SITE_SHORT}`;
  const description = truncate(
    `完整收錄立法院第${term}屆${yearsLabel}${count ? `${count}位` : ''}立法委員名單${partySummary ? `（${partySummary}）` : ''}。依政黨、選區快速篩選，查閱每位委員學經歷、委員會與法律提案紀錄。`,
    145
  );

  const uniqueNames = [];
  const seen = new Set();
  for (const item of legislators) {
    const n = String(item['委員姓名'] || item.name || '').trim();
    if (!n || seen.has(n)) continue;
    seen.add(n);
    uniqueNames.push({
      name: n,
      party: getShortPartyName(item['黨籍'] || item.party || '無黨籍'),
      area: String(item['選區名稱'] || item.areaName || '').trim()
    });
  }

  const displayLimit = term === 1 ? 150 : 300;
  const displayed = uniqueNames.slice(0, displayLimit);
  const itemListElements = uniqueNames.slice(0, 50).map((item, idx) => ({
    '@type': 'ListItem',
    position: idx + 1,
    name: item.name,
    url: `${SITE_ORIGIN}/term/${term}/legislator/${encodeURIComponent(item.name)}`
  }));

  const cacheControl = term < CURRENT_TERM
    ? 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800'
    : 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400';

  return {
    status: 200,
    robots: DEFAULT_ROBOTS,
    title,
    description,
    canonicalUrl,
    ogImage: DEFAULT_OG_IMAGE,
    cacheControl,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        buildBreadcrumbLd(breadcrumbs),
        {
          '@type': 'CollectionPage',
          name: title,
          description,
          url: canonicalUrl,
          ...(uniqueNames.length > 0 ? {
            mainEntity: {
              '@type': 'ItemList',
              numberOfItems: uniqueNames.length,
              itemListElement: itemListElements
            }
          } : {})
        }
      ]
    },
    bodyHtml: `
      <section>
        ${renderBreadcrumbHtml(breadcrumbs)}
        <h1>第 ${term} 屆立法委員名單${escapeHtml(yearsLabel)}</h1>
        <p>${escapeHtml(description)}</p>
        <nav aria-label="本屆相關頁面">
          <ul>
            <li><a href="/term/${term}/committees">第 ${term} 屆委員會名單</a></li>
            <li><a href="/term/${term}/meetings">第 ${term} 屆會議議事錄</a></li>
            ${term >= 5 ? `<li><a href="/bills">法律議案查詢</a></li>` : ''}
          </ul>
        </nav>
        ${displayed.length > 0 ? `
          <section>
            <h2>立法委員名錄${term === 1 && uniqueNames.length > displayLimit ? `（前 ${displayLimit} 位，共 ${uniqueNames.length} 位）` : `（共 ${uniqueNames.length} 位）`}</h2>
            <ul>
              ${displayed.map((l) => `<li><a href="/term/${term}/legislator/${encodeURIComponent(l.name)}">${escapeHtml(l.name)}</a>（${escapeHtml(l.party)}${l.area ? `・${escapeHtml(l.area)}` : ''}）</li>`).join('')}
            </ul>
          </section>
        ` : ''}
      </section>
    `
  };
}

function resolveCommitteeListPage(termStr) {
  const term = parseInt(termStr, 10);
  if (!Number.isInteger(term) || term < 1) {
    return buildNotFoundPage('查無該屆委員會名單');
  }
  const canonicalUrl = `${SITE_ORIGIN}/term/${term}/committees`;
  const breadcrumbs = [
    { name: '首頁', path: '/', url: `${SITE_ORIGIN}/` },
    { name: `第 ${term} 屆立法委員`, path: `/term/${term}`, url: `${SITE_ORIGIN}/term/${term}` },
    { name: '委員會名單', path: `/term/${term}/committees`, url: canonicalUrl }
  ];
  const title = `第${term}屆立法院委員會名單｜常設與特種委員會召委與法案查詢｜${SITE_SHORT}`;
  const description = `查詢立法院第${term}屆8大常設委員會（內政、外交國防、經濟、財政、教育文化、交通、司法法制、社福衛環）與特種委員會成員名單、召集委員及審查議案。`;
  const list = term >= 7 ? COMMITTEES_CURRENT : COMMITTEES_HISTORICAL.concat(COMMITTEES_CURRENT.filter((c) => [15, 19, 20, 22, 23].includes(c.id)));

  return {
    status: 200,
    robots: DEFAULT_ROBOTS,
    title,
    description,
    canonicalUrl,
    ogImage: DEFAULT_OG_IMAGE,
    cacheControl: term < CURRENT_TERM
      ? 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800'
      : 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        buildBreadcrumbLd(breadcrumbs),
        {
          '@type': 'CollectionPage',
          name: title,
          description,
          url: canonicalUrl
        }
      ]
    },
    bodyHtml: `
      <section>
        ${renderBreadcrumbHtml(breadcrumbs)}
        <h1>第 ${term} 屆立法院委員會名單</h1>
        <p>${escapeHtml(description)}</p>
        <h2>常設委員會</h2>
        <ul>
          ${list.map((c) => `<li><a href="/term/${term}/committee/${encodeURIComponent(c.name)}">${escapeHtml(c.name)}</a> — ${escapeHtml(c.desc)}</li>`).join('')}
        </ul>
        ${term > 1 ? `
          <h2>特種委員會</h2>
          <ul>
            ${COMMITTEES_SPECIAL.map((c) => `<li><a href="/term/${term}/committee/${encodeURIComponent(c.name)}">${escapeHtml(c.name)}</a> — ${escapeHtml(c.desc)}</li>`).join('')}
          </ul>
        ` : ''}
        <p><a href="/term/${term}">返回第 ${term} 屆立法委員名單</a></p>
      </section>
    `
  };
}

function resolveCommitteeDetailPage(termStr, rawKey) {
  const term = parseInt(termStr, 10);
  const decoded = safeDecode(rawKey);
  if (!Number.isInteger(term) || term < 1 || !decoded || !decoded.trim()) {
    return buildNotFoundPage('查無該委員會資料');
  }
  const key = decoded.trim();
  const meta = ALL_COMMITTEES.find((c) => String(c.id) === key || c.name === key);
  const commName = meta ? meta.name : key;
  const commDesc = meta ? meta.desc : '';
  const canonicalUrl = `${SITE_ORIGIN}/term/${term}/committee/${encodeURIComponent(commName)}`;
  const breadcrumbs = [
    { name: '首頁', path: '/', url: `${SITE_ORIGIN}/` },
    { name: `第 ${term} 屆立法委員`, path: `/term/${term}`, url: `${SITE_ORIGIN}/term/${term}` },
    { name: '委員會名單', path: `/term/${term}/committees`, url: `${SITE_ORIGIN}/term/${term}/committees` },
    { name: commName, path: `/term/${term}/committee/${encodeURIComponent(commName)}`, url: canonicalUrl }
  ];
  const title = `${commName}（第${term}屆）｜委員名單、召集委員與審查法案｜${SITE_SHORT}`;
  const description = truncate(
    `查詢中華民國立法院第${term}屆${commName}歷會期成員名單、召集委員、交付審查法律提案與會議議程紀錄。${commDesc}`,
    145
  );

  return {
    status: 200,
    robots: DEFAULT_ROBOTS,
    title,
    description,
    canonicalUrl,
    ogImage: DEFAULT_OG_IMAGE,
    cacheControl: term < CURRENT_TERM
      ? 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800'
      : 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        buildBreadcrumbLd(breadcrumbs),
        {
          '@type': 'CollectionPage',
          name: title,
          description,
          url: canonicalUrl
        }
      ]
    },
    bodyHtml: `
      <section>
        ${renderBreadcrumbHtml(breadcrumbs)}
        <h1>${escapeHtml(commName)}（第 ${term} 屆）</h1>
        <p>${escapeHtml(description)}</p>
        <nav aria-label="返回連結">
          <ul>
            <li><a href="/term/${term}/committees">第 ${term} 屆委員會總覽</a></li>
            <li><a href="/term/${term}">第 ${term} 屆立法委員名單</a></li>
          </ul>
        </nav>
      </section>
    `
  };
}

async function resolveBillDetailPage(termStr, rawBillNo) {
  const term = parseInt(termStr, 10);
  const decoded = safeDecode(rawBillNo);
  if (!Number.isInteger(term) || term < 1 || !decoded || !decoded.trim()) {
    return buildNotFoundPage('查無該法律議案');
  }
  const billNo = decoded.trim();
  const canonicalUrl = `${SITE_ORIGIN}/term/${term}/bill/${encodeURIComponent(billNo)}`;
  const breadcrumbs = [
    { name: '首頁', path: '/', url: `${SITE_ORIGIN}/` },
    { name: '法律議案查詢', path: '/bills', url: `${SITE_ORIGIN}/bills` },
    { name: `議案 ${billNo}`, path: `/term/${term}/bill/${encodeURIComponent(billNo)}`, url: canonicalUrl }
  ];

  const billRes = await fetchJson(`${API_BASE}/bills/${encodeURIComponent(billNo)}`);
  if (billRes.status === 404) {
    return buildNotFoundPage(`查無議案「${billNo}」`);
  }
  const bill = billRes.ok && billRes.data ? (billRes.data.data || billRes.data) : null;

  if (!bill || !(bill['議案名稱'] || bill.billName)) {
    const title = `第${term}屆立法院議案 ${billNo} 提案與審議進度｜${SITE_SHORT}`;
    const description = `查詢中華民國立法院第${term}屆議案（編號 ${billNo}）之提案委員、連署人、審議進度與官方關係文書。`;
    return {
      status: 200,
      robots: DEFAULT_ROBOTS,
      title,
      description,
      canonicalUrl,
      ogImage: DEFAULT_OG_IMAGE,
      cacheControl: 'public, max-age=0, s-maxage=600, stale-while-revalidate=3600',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          buildBreadcrumbLd(breadcrumbs),
          {
            '@type': 'Legislation',
            name: title,
            legislationIdentifier: billNo,
            description,
            url: canonicalUrl
          }
        ]
      },
      bodyHtml: `
        <article>
          ${renderBreadcrumbHtml(breadcrumbs)}
          <h1>議案 ${escapeHtml(billNo)}（第 ${term} 屆）</h1>
          <p>${escapeHtml(description)}</p>
          <p><a href="/bills">返回法律議案查詢</a></p>
        </article>
      `
    };
  }

  const billName = String(bill['議案名稱'] || bill.billName).trim();
  const proposers = toStringArray(bill['提案人']);
  const billStatus = String(bill['議案狀態'] || bill['最新進度'] || '').trim();
  const latestDate = String(bill['最新進度日期'] || bill['提案日期'] || '').trim();
  const lawNames = toStringArray(bill['法律編號:str']);

  const title = `${truncate(billName, 36)}（第${term}屆議案 ${billNo}）｜${SITE_SHORT}`;
  const description = truncate(
    `立法院第${term}屆「${billName}」（議案編號 ${billNo}）${proposers.length > 0 ? `，提案人：${proposers.slice(0, 3).join('、')}` : ''}${billStatus ? `，目前進度：${billStatus}` : ''}${latestDate ? `（${latestDate}）` : ''}。查詢完整連署委員與關係文書。`,
    145
  );

  const proposerLinks = proposers.slice(0, 10).map((p) =>
    `<li><a href="/term/${term}/legislator/${encodeURIComponent(p)}">${escapeHtml(p)}</a></li>`
  ).join('');

  return {
    status: 200,
    robots: DEFAULT_ROBOTS,
    title,
    description,
    canonicalUrl,
    ogImage: DEFAULT_OG_IMAGE,
    cacheControl: term < CURRENT_TERM
      ? 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800'
      : 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        buildBreadcrumbLd(breadcrumbs),
        {
          '@type': 'Legislation',
          name: billName,
          legislationIdentifier: billNo,
          ...(latestDate ? { datePublished: latestDate } : {}),
          ...(proposers.length > 0 ? { author: proposers.slice(0, 5).map((p) => ({ '@type': 'Person', name: p })) } : {}),
          description,
          url: canonicalUrl
        }
      ]
    },
    bodyHtml: `
      <article>
        ${renderBreadcrumbHtml(breadcrumbs)}
        <h1>${escapeHtml(billName)}</h1>
        <p>${escapeHtml(description)}</p>
        <dl>
          <dt>議案編號</dt><dd>${escapeHtml(billNo)}</dd>
          <dt>所屬屆別</dt><dd>第 ${term} 屆</dd>
          ${billStatus ? `<dt>目前進度</dt><dd>${escapeHtml(billStatus)}</dd>` : ''}
          ${latestDate ? `<dt>最新進度日期</dt><dd>${escapeHtml(latestDate)}</dd>` : ''}
          ${lawNames.length > 0 ? `<dt>相關法律</dt><dd>${escapeHtml(lawNames.join('、'))}</dd>` : ''}
        </dl>
        ${proposerLinks ? `<section><h2>提案人</h2><ul>${proposerLinks}</ul></section>` : ''}
        <p><a href="/bills">返回法律議案查詢</a></p>
      </article>
    `
  };
}

function resolveBillsSearchPage(queryParams) {
  const q = (queryParams.get('q') || '').trim();
  const term = (queryParams.get('term') || queryParams.get('屆') || '').trim();
  const scope = (queryParams.get('scope') || '').trim();

  if (q) {
    const cleanParams = new URLSearchParams();
    cleanParams.set('q', q);
    if (term) cleanParams.set('term', term);
    if (scope && scope !== 'title_or_proposer') cleanParams.set('scope', scope);
    const canonicalUrl = `${SITE_ORIGIN}/bills?${cleanParams.toString()}`;
    const title = `「${truncate(q, 24)}」法律議案搜尋結果${term ? `（第${term}屆）` : ''}｜${SITE_SHORT}`;
    const description = `搜尋立法院${term ? `第${term}屆` : '第5–11屆'}「${truncate(q, 40)}」相關法律議案、提案人與審議進度。`;
    return {
      status: 200,
      robots: 'noindex, follow',
      title,
      description,
      canonicalUrl,
      ogImage: DEFAULT_OG_IMAGE,
      jsonLd: null,
      cacheControl: 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600',
      bodyHtml: `
        <section>
          <h1>${escapeHtml(title.replace(`｜${SITE_SHORT}`, ''))}</h1>
          <p>${escapeHtml(description)}</p>
          <p><a href="/bills">返回法律議案查詢</a></p>
        </section>
      `
    };
  }

  const canonicalUrl = `${SITE_ORIGIN}/bills`;
  const breadcrumbs = [
    { name: '首頁', path: '/', url: `${SITE_ORIGIN}/` },
    { name: '法律議案查詢', path: '/bills', url: canonicalUrl }
  ];
  const title = `立法院法律議案查詢｜第5–11屆法案進度、提案委員與關係文書｜${SITE_SHORT}`;
  const description = '免費檢索立法院第 5 屆至第 11 屆法律修正草案、提案委員、連署人、審議進度與官方關係文書（PDF/DOC）。';

  return {
    status: 200,
    robots: DEFAULT_ROBOTS,
    title,
    description,
    canonicalUrl,
    ogImage: DEFAULT_OG_IMAGE,
    cacheControl: 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        buildBreadcrumbLd(breadcrumbs),
        {
          '@type': 'WebPage',
          name: title,
          description,
          url: canonicalUrl
        }
      ]
    },
    bodyHtml: `
      <section>
        ${renderBreadcrumbHtml(breadcrumbs)}
        <h1>立法院法律議案查詢</h1>
        <p>${escapeHtml(description)}</p>
        <nav aria-label="熱門索引">
          <ul>
            <li><a href="/term/${CURRENT_TERM}">第 ${CURRENT_TERM} 屆立法委員名單</a></li>
            <li><a href="/term/${CURRENT_TERM - 1}">第 ${CURRENT_TERM - 1} 屆立法委員名單</a></li>
            <li><a href="/term/${CURRENT_TERM}/committees">第 ${CURRENT_TERM} 屆立法院委員會名單</a></li>
          </ul>
        </nav>
      </section>
    `
  };
}

function resolveMeetingsPage(termStr) {
  const term = parseInt(termStr, 10);
  if (!Number.isInteger(term) || term < 1) {
    return buildNotFoundPage('查無該屆會議議事錄');
  }
  const termMeta = getTermMeta(term);
  const yearsLabel = termMeta.years ? `（${termMeta.years}）` : '';
  const canonicalUrl = `${SITE_ORIGIN}/term/${term}/meetings`;
  const breadcrumbs = [
    { name: '首頁', path: '/', url: `${SITE_ORIGIN}/` },
    { name: `第 ${term} 屆立法委員`, path: `/term/${term}`, url: `${SITE_ORIGIN}/term/${term}` },
    { name: '會議議事錄', path: `/term/${term}/meetings`, url: canonicalUrl }
  ];
  const title = `第${term}屆立法院會議議事錄${yearsLabel}｜院會與委員會排程紀錄｜${SITE_SHORT}`;
  const description = `查詢中華民國立法院第${term}屆${yearsLabel}院會、常設委員會與聯席審查會議議程、時間地點與議事紀錄。`;

  return {
    status: 200,
    robots: DEFAULT_ROBOTS,
    title,
    description,
    canonicalUrl,
    ogImage: DEFAULT_OG_IMAGE,
    cacheControl: term < CURRENT_TERM
      ? 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800'
      : 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        buildBreadcrumbLd(breadcrumbs),
        {
          '@type': 'CollectionPage',
          name: title,
          description,
          url: canonicalUrl
        }
      ]
    },
    bodyHtml: `
      <section>
        ${renderBreadcrumbHtml(breadcrumbs)}
        <h1>第 ${term} 屆立法院會議議事錄${escapeHtml(yearsLabel)}</h1>
        <p>${escapeHtml(description)}</p>
        <nav aria-label="本屆相關連結">
          <ul>
            <li><a href="/term/${term}">第 ${term} 屆立法委員名單</a></li>
            <li><a href="/term/${term}/committees">第 ${term} 屆委員會名單</a></li>
          </ul>
        </nav>
      </section>
    `
  };
}

function resolveAboutPage() {
  const canonicalUrl = `${SITE_ORIGIN}/about`;
  const breadcrumbs = [
    { name: '首頁', path: '/', url: `${SITE_ORIGIN}/` },
    { name: '資料庫說明', path: '/about', url: canonicalUrl }
  ];
  const title = `關於立委圖鑑｜資料來源、OpenFun API 與開放資料授權說明｜${SITE_SHORT}`;
  const description = '說明立委圖鑑資料來源（立法院開放資料平台、OpenFun v2 API、國會圖書館第1屆典藏）、系統架構與 CC-BY-4.0 授權條款。';

  return {
    status: 200,
    robots: DEFAULT_ROBOTS,
    title,
    description,
    canonicalUrl,
    ogImage: DEFAULT_OG_IMAGE,
    cacheControl: 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        buildBreadcrumbLd(breadcrumbs),
        {
          '@type': 'AboutPage',
          name: title,
          description,
          url: canonicalUrl
        }
      ]
    },
    bodyHtml: `
      <article>
        ${renderBreadcrumbHtml(breadcrumbs)}
        <h1>關於立委圖鑑 — 資料來源與開放授權說明</h1>
        <p>${escapeHtml(description)}</p>
        <ul>
          <li>第 2–11 屆資料來自立法院開放資料平台與 OpenFun v2 API（v2.ly.govapi.tw）。</li>
          <li>第 1 屆（1948–1993）1,183 位代表資料典藏自國會圖書館（lis.ly.gov.tw）。</li>
          <li>依政府資料開放授權條款與 CC-BY-4.0 授權使用。</li>
        </ul>
        <nav aria-label="返回連結">
          <ul>
            <li><a href="/">返回立委圖鑑首頁</a></li>
            <li><a href="/term/${CURRENT_TERM}">第 ${CURRENT_TERM} 屆立法委員名單</a></li>
          </ul>
        </nav>
      </article>
    `
  };
}

async function resolvePage(rawPath, queryParams) {
  const cleanPath = (rawPath || '/').split('?')[0].split('#')[0] || '/';
  const normalized = cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`;
  const trimmed = normalized.length > 1 ? normalized.replace(/\/+$/, '') : '/';

  let m;
  if (trimmed === '/') {
    return {
      status: 200,
      robots: DEFAULT_ROBOTS,
      title: DEFAULT_TITLE,
      description: DEFAULT_DESC,
      canonicalUrl: `${SITE_ORIGIN}/`,
      ogImage: DEFAULT_OG_IMAGE,
      jsonLd: HOME_JSON_LD,
      bodyHtml: null,
      cacheControl: 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400'
    };
  }
  if ((m = trimmed.match(/^\/term\/(\d+)\/legislator\/(.+)$/))) {
    return resolveLegislatorPage(m[1], m[2]);
  }
  if ((m = trimmed.match(/^\/term\/(\d+)\/bill\/(.+)$/))) {
    return resolveBillDetailPage(m[1], m[2]);
  }
  if ((m = trimmed.match(/^\/bill\/(.+)$/))) {
    return resolveBillDetailPage(String(CURRENT_TERM), m[1]);
  }
  if ((m = trimmed.match(/^\/term\/(\d+)\/committee\/(.+)$/))) {
    return resolveCommitteeDetailPage(m[1], m[2]);
  }
  if ((m = trimmed.match(/^\/term\/(\d+)\/committees$/))) {
    return resolveCommitteeListPage(m[1]);
  }
  if (trimmed === '/committees') {
    return resolveCommitteeListPage(String(CURRENT_TERM));
  }
  if ((m = trimmed.match(/^\/term\/(\d+)\/meetings$/))) {
    return resolveMeetingsPage(m[1]);
  }
  if ((m = trimmed.match(/^\/term\/(\d+)$/))) {
    return resolveTermListPage(m[1]);
  }
  if (trimmed === '/current') {
    return resolveTermListPage(String(CURRENT_TERM));
  }
  if (trimmed === '/bills') {
    return resolveBillsSearchPage(queryParams);
  }
  if (trimmed === '/about') {
    return resolveAboutPage();
  }

  return buildNotFoundPage();
}

export default async function handler(req, res) {
  const rawPath = (req && req.query && req.query.path) ? String(req.query.path) : (req && req.url ? String(req.url) : '/');
  const queryParams = extractQueryParams(req);

  const page = await resolvePage(rawPath, queryParams);

  const safeTitle = escapeHtml(page.title);
  const safeDesc = escapeHtml(page.description);
  const safeRobots = escapeHtml(page.robots);
  const safeCanonical = escapeHtml(page.canonicalUrl);
  const safeOgImage = escapeHtml(page.ogImage || DEFAULT_OG_IMAGE);

  let html = getIndexHtml();
  html = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${safeTitle}</title>`);
  html = html.replace(/<meta name="description" content="[^"]*">/, () => `<meta name="description" content="${safeDesc}">`);
  html = html.replace(/<meta name="robots" content="[^"]*">/, () => `<meta name="robots" content="${safeRobots}">`);
  html = html.replace(/<link rel="canonical" href="[^"]*">/, () => `<link rel="canonical" href="${safeCanonical}">`);
  html = html.replace(/<meta property="og:title" content="[^"]*">/, () => `<meta property="og:title" content="${safeTitle}">`);
  html = html.replace(/<meta property="og:description" content="[^"]*">/, () => `<meta property="og:description" content="${safeDesc}">`);
  html = html.replace(/<meta property="og:url" content="[^"]*">/, () => `<meta property="og:url" content="${safeCanonical}">`);
  html = html.replace(/<meta property="og:image" content="[^"]*">/, () => `<meta property="og:image" content="${safeOgImage}">`);
  html = html.replace(/<meta name="twitter:title" content="[^"]*">/, () => `<meta name="twitter:title" content="${safeTitle}">`);
  html = html.replace(/<meta name="twitter:description" content="[^"]*">/, () => `<meta name="twitter:description" content="${safeDesc}">`);
  html = html.replace(/<meta name="twitter:image" content="[^"]*">/, () => `<meta name="twitter:image" content="${safeOgImage}">`);

  if (page.jsonLd) {
    html = html.replace(
      /<script type="application\/ld\+json" id="page-jsonld">[\s\S]*?<\/script>/,
      () => `<script type="application/ld+json" id="page-jsonld">\n  ${safeJsonLd(page.jsonLd)}\n  </script>`
    );
  } else {
    html = html.replace(
      /<script type="application\/ld\+json" id="page-jsonld">[\s\S]*?<\/script>/,
      () => ''
    );
  }

  if (page.bodyHtml) {
    html = html.replace(
      /<main id="app-root">[\s\S]*?<\/main>/,
      () => `<main id="app-root">${page.bodyHtml}</main>`
    );
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', page.cacheControl || 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400');
  res.status(page.status || 200).send(html);
}
