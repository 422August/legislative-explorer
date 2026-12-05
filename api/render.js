import fs from 'node:fs';
import path from 'node:path';

const SITE_ORIGIN = 'https://legislative.august0422.com';
const SITE_SHORT = '立委圖鑑';
const DEFAULT_TITLE = '立委圖鑑｜立法院第 1–11 屆歷屆立委名錄與問政紀錄檢索';
const DEFAULT_DESC = '立委圖鑑收錄中華民國台灣立法院第1屆（1948年）至第11屆歷屆立法委員名錄、政黨選區、法律提案、委員會、議事會議與質詢紀錄檢索。';
const CURRENT_TERM = 11;

let cachedHtml = null;
function getIndexHtml() {
  if (!cachedHtml) {
    cachedHtml = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf-8');
  }
  return cachedHtml;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function resolveMeta(rawPath) {
  const cleanPath = (rawPath || '/').split('?')[0].split('#')[0] || '/';
  const normalized = cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`;

  let title = DEFAULT_TITLE;
  let description = DEFAULT_DESC;

  let m;
  if ((m = normalized.match(/^\/term\/(\d+)\/legislator\/(.+)$/))) {
    const term = m[1];
    const name = decodeURIComponent(m[2]);
    title = `${name} - 第 ${term} 屆立法委員｜${SITE_SHORT}`;
    description = `中華民國立法院第 ${term} 屆立法委員 ${name} 檔案、學經歷、所屬委員會、法律提案、會議出席與質詢紀錄。`;
  } else if ((m = normalized.match(/^\/term\/(\d+)\/bill\/(.+)$/))) {
    const term = m[1];
    const billNo = decodeURIComponent(m[2]);
    title = `議案 ${billNo}（第 ${term} 屆）｜${SITE_SHORT}`;
    description = `中華民國立法院第 ${term} 屆法律議案（${billNo}）提案明細、連署委員與關係文書。`;
  } else if ((m = normalized.match(/^\/bill\/(.+)$/))) {
    const billNo = decodeURIComponent(m[1]);
    title = `議案 ${billNo}（第 ${CURRENT_TERM} 屆）｜${SITE_SHORT}`;
    description = `中華民國立法院第 ${CURRENT_TERM} 屆法律議案（${billNo}）提案明細、連署委員與關係文書。`;
  } else if ((m = normalized.match(/^\/term\/(\d+)\/committee\/(.+)$/))) {
    const term = m[1];
    const committee = decodeURIComponent(m[2]);
    title = `${committee}（第 ${term} 屆）｜${SITE_SHORT}`;
    description = `中華民國立法院第 ${term} 屆${committee}委員名錄、召集委員與審查議案。`;
  } else if ((m = normalized.match(/^\/term\/(\d+)\/committees\/?$/))) {
    const term = m[1];
    title = `第 ${term} 屆委員會名冊｜${SITE_SHORT}`;
    description = `中華民國立法院第 ${term} 屆常設委員會與特種委員會名冊、召集委員及審查議案。`;
  } else if (/^\/committees\/?$/.test(normalized)) {
    title = `第 ${CURRENT_TERM} 屆委員會名冊｜${SITE_SHORT}`;
    description = `中華民國立法院第 ${CURRENT_TERM} 屆常設委員會與特種委員會名冊、召集委員及審查議案。`;
  } else if ((m = normalized.match(/^\/term\/(\d+)\/meetings\/?$/))) {
    const term = m[1];
    title = `第 ${term} 屆會議議事錄｜${SITE_SHORT}`;
    description = `中華民國立法院第 ${term} 屆院會、常設委員會與聯席審查會議議程與紀錄。`;
  } else if ((m = normalized.match(/^\/term\/(\d+)\/?$/))) {
    const term = m[1];
    title = `第 ${term} 屆立法委員名冊｜${SITE_SHORT}`;
    description = `中華民國立法院第 ${term} 屆立法委員名冊、政黨席次、選區分佈與問政紀錄檢索。`;
  } else if (/^\/current\/?$/.test(normalized)) {
    title = `第 ${CURRENT_TERM} 屆立法委員名冊｜${SITE_SHORT}`;
    description = `中華民國立法院第 ${CURRENT_TERM} 屆立法委員名冊、政黨席次、選區分佈與問政紀錄檢索。`;
  } else if (/^\/bills\/?$/.test(normalized)) {
    title = `法律議案檢索｜${SITE_SHORT}`;
    description = `${SITE_SHORT}提供立法院法律議案、草案、修正條文與提案委員檢索。`;
  } else if (/^\/about\/?$/.test(normalized)) {
    title = `資料庫與授權說明｜${SITE_SHORT}`;
    description = `${SITE_SHORT}（Taiwan Legislative Archive）資料來源、OpenFun v2 API、國會圖書館第1屆典藏與開放資料授權說明。`;
  }

  return {
    title,
    description,
    url: `${SITE_ORIGIN}${normalized}`
  };
}

export default function handler(req, res) {
  const rawPath = (req.query && req.query.path) ? String(req.query.path) : req.url;
  const meta = resolveMeta(rawPath);

  const safeTitle = escapeHtml(meta.title);
  const safeDesc = escapeHtml(meta.description);
  const safeUrl = escapeHtml(meta.url);

  let html = getIndexHtml();
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${safeTitle}</title>`);
  html = html.replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${safeDesc}">`);
  html = html.replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${safeUrl}">`);
  html = html.replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${safeTitle}">`);
  html = html.replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${safeDesc}">`);
  html = html.replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${safeUrl}">`);
  html = html.replace(/<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${safeTitle}">`);
  html = html.replace(/<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${safeDesc}">`);

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.status(200).send(html);
}
