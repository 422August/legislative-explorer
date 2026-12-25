// js/utils.js
import { PARTY_COLORS, TERM_DATES, registerNewTerm, getCurrentTerm } from './constants.js';

export function getTermMeta(term) {
  const t = parseInt(term, 10);
  const found = TERM_DATES.find(item => item.term === t);
  if (found) return found;

  // 動態推算未知屆次 (若超過已知最大屆次)
  if (t >= 7) {
    const startYear = 2008 + (t - 7) * 4;
    const endYear = startYear + 4;
    const isCurrent = t === getCurrentTerm();
    const newMeta = {
      term: t,
      name: `第 ${t} 屆`,
      start: `${startYear}-02-01`,
      end: `${endYear}-01-31`,
      years: `${startYear}–${endYear}`,
      seats: 113,
      description: `立法院第 ${t} 屆立法委員（單一選區兩票制四年任期）。`,
      current: isCurrent
    };
    registerNewTerm(t);
    return newMeta;
  }

  return {
    term: t,
    name: `第 ${t} 屆`,
    years: '',
    seats: 0,
    description: ''
  };
}

/**
 * 智慧萃取政黨精簡簡稱 (2–4 個字)
 */
function extractPartyAbbr(fullName = '') {
  let clean = String(fullName).trim();
  if (!clean) return '無黨籍';
  // 移除常見行政地域前綴
  clean = clean.replace(/^(中華民國|台灣|臺灣)/, '').trim();
  if (!clean) clean = fullName.trim();
  if (clean.length <= 4) return clean;
  // 針對特定複合名稱精簡
  if (clean.includes('歐巴桑')) return '歐巴桑';
  if (clean.includes('綠黨')) return '綠黨';
  if (clean.includes('基進')) return '基進';
  if (clean.includes('時代力量')) return '時力';
  return clean.slice(0, 4);
}

/**
 * 確定性色彩生成器 (依字串 Hash 動態生成和諧高對比之政黨色彩)
 */
function generatePartyTheme(partyName) {
  let hash = 5381;
  for (let i = 0; i < partyName.length; i++) {
    hash = ((hash << 5) + hash) + partyName.charCodeAt(i);
  }
  const hue = Math.abs(hash) % 360;

  // 使用 HSL 計算主色、淺色徽章背景與深色文字
  const color = `hsl(${hue}, 70%, 38%)`;
  const badgeBg = `hsl(${hue}, 50%, 94%)`;
  const text = `hsl(${hue}, 80%, 28%)`;
  const abbr = extractPartyAbbr(partyName);

  return {
    color,
    badgeBg,
    badgeColor: badgeBg,
    text,
    textColor: text,
    abbr
  };
}

export function getPartyInfo(partyName) {
  if (!partyName || partyName === '無' || partyName === '無黨籍' || partyName === '無黨籍/資料闕如') {
    return {
      color: '#78909c',
      badgeBg: '#eceff1',
      badgeColor: '#eceff1',
      text: '#455a64',
      textColor: '#455a64',
      abbr: '無黨籍'
    };
  }

  const clean = partyName.trim();
  if (PARTY_COLORS[clean]) {
    const info = PARTY_COLORS[clean];
    return {
      ...info,
      badgeColor: info.badgeColor || info.badgeBg,
      textColor: info.textColor || info.text,
      text: info.text || info.textColor,
      badgeBg: info.badgeBg || info.badgeColor
    };
  }

  // 自動動態生成新政黨視覺主題並快取
  const generated = generatePartyTheme(clean);
  PARTY_COLORS[clean] = generated;
  return generated;
}

export function normalizeLegislator(raw, termNum) {
  const term = parseInt(raw['屆'] || raw.term || termNum, 10);
  const name = String(raw['委員姓名'] || raw.name || '').trim();
  const ename = String(raw['委員英文姓名'] || raw.ename || '').trim();
  const sex = String(raw['性別'] || raw.sex || '').trim();
  const party = String(raw['黨籍'] || raw.party || '無黨籍').trim();
  const partyGroup = String(raw['黨團'] || raw.partyGroup || party).trim();
  const areaName = String(raw['選區名稱'] || raw.areaName || '').trim();
  const onboardDate = String(raw['到職日'] || raw.onboardDate || '').trim();

  // Education: array or string
  let degree = [];
  if (Array.isArray(raw['學歷'])) {
    degree = raw['學歷'].filter(Boolean).map(s => s.trim());
  } else if (raw['學歷'] || raw.degree) {
    degree = String(raw['學歷'] || raw.degree).split(/[\n;；]/).map(s => s.trim()).filter(Boolean);
  }

  // Experience: array or string
  let experience = [];
  if (Array.isArray(raw['經歷'])) {
    experience = raw['經歷'].filter(Boolean).map(s => s.trim());
  } else if (raw['經歷'] || raw.experience) {
    experience = String(raw['經歷'] || raw.experience).split(/[\n;；]/).map(s => s.trim()).filter(Boolean);
  }

  // Committees: array or string
  let committee = [];
  if (Array.isArray(raw['委員會'])) {
    committee = raw['委員會'].filter(Boolean).map(s => s.trim());
  } else if (raw['委員會'] || raw.committee) {
    committee = String(raw['委員會'] || raw.committee).split(/[\n;；]/).map(s => s.trim()).filter(Boolean);
  }

  // Photo URL
  let picUrl = String(raw['照片位址'] || raw.picUrl || raw.picPath || '').trim();
  if (picUrl) {
    if (picUrl.startsWith('//')) {
      picUrl = `https:${picUrl}`;
    } else if (picUrl.startsWith('/')) {
      picUrl = `https://www.ly.gov.tw${picUrl}`;
    } else if (picUrl.startsWith('http://')) {
      picUrl = picUrl.replace(/^http:\/\//, 'https://');
    }
    // Collapse accidental double slashes in URL path (e.g. ly.gov.tw//Images/...)
    picUrl = picUrl.replace(/^(https:\/\/[^/]+)\/+/, '$1/');
  }
  if (!picUrl) {
    picUrl = sex === '女' ? '/static/images/placeholder-female.svg' : '/static/images/placeholder-male.svg';
  }

  const hasLeft = raw['是否離職'] === '是' || raw.leaveFlag === '是' || raw.hasLeft === true;
  const leaveDate = raw['離職日期'] || raw.leaveDate || null;
  const leaveReason = raw['離職原因'] || raw.leaveReason || null;

  return {
    term,
    name,
    ename,
    sex,
    party,
    partyGroup,
    areaName,
    onboardDate,
    degree,
    experience,
    committee,
    picUrl,
    hasLeft,
    leaveDate,
    leaveReason,
    tel: raw['電話'] || raw.tel || '',
    fax: raw['傳真'] || raw.fax || '',
    addr: raw['通訊處'] || raw.addr || '',
    note: raw['備註'] || raw.note || ''
  };
}

export function debounce(fn, delay = 250) {
  let timer = null;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

export function formatDate(val) {
  if (!val) return '';
  const str = String(val).trim();
  // ROC calendar e.g. 1130409 or 113/04/09
  if (/^\d{3}\/?\d{2}\/?\d{2}$/.test(str)) {
    const clean = str.replace(/\//g, '');
    const roc = parseInt(clean.slice(0, 3), 10);
    const adYear = roc + 1911;
    return `${adYear}-${clean.slice(3, 5)}-${clean.slice(5, 7)}`;
  }
  return str.slice(0, 10);
}

export function normalizeAttachmentUrl(url) {
  if (!url) return '';
  let u = String(url).trim();
  if (u.startsWith('//')) {
    return 'https:' + u;
  }
  if (u.startsWith('http://')) {
    return u.replace(/^http:\/\//, 'https://');
  }
  if (u.startsWith('https://')) {
    return u;
  }
  // Relative paths from ppg.ly.gov.tw (e.g. /ppg/bills/... or ppg/bills/...)
  if (u.startsWith('/ppg/') || u.startsWith('ppg/')) {
    return 'https://ppg.ly.gov.tw/' + u.replace(/^\/+/, '');
  }
  if (u.startsWith('/')) {
    return 'https://ppg.ly.gov.tw' + u;
  }
  return 'https://ppg.ly.gov.tw/' + u;
}

export function getAttachmentInfo(att) {
  const rawUrl = att['網址'] || att.url || '';
  const url = normalizeAttachmentUrl(rawUrl);
  const name = String(att['名稱'] || att.name || '關係文書').trim();

  const lowerUrl = url.toLowerCase();
  const lowerName = name.toLowerCase();
  const isDoc = lowerUrl.endsWith('.pdf') || lowerUrl.endsWith('.doc') || lowerUrl.endsWith('.docx') ||
                lowerUrl.endsWith('.odt') || lowerName.includes('pdf') || lowerName.includes('doc');

  let label = '';
  if (isDoc) {
    label = name.startsWith('下載') ? name : `下載 ${name}`;
  } else {
    label = (name.startsWith('檢視') || name.startsWith('查看')) ? name : `檢視 ${name}`;
  }

  return { url, label, isDoc };
}

export function createElement(tag, attrs = {}, children = []) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'className') {
      el.className = v;
    } else if (k === 'dataset') {
      for (const [dk, dv] of Object.entries(v)) {
        el.dataset[dk] = dv;
      }
    } else if (k.startsWith('on') && typeof v === 'function') {
      el.addEventListener(k.substring(2).toLowerCase(), v);
    } else if (k === 'html') {
      el.innerHTML = v;
    } else if (k === 'text') {
      el.textContent = v;
    } else {
      el.setAttribute(k, v);
    }
  }

  if (Array.isArray(children)) {
    for (const child of children) {
      if (!child) continue;
      if (typeof child === 'string' || typeof child === 'number') {
        el.appendChild(document.createTextNode(String(child)));
      } else if (child instanceof Node) {
        el.appendChild(child);
      }
    }
  } else if (children instanceof Node) {
    el.appendChild(children);
  } else if (typeof children === 'string' || typeof children === 'number') {
    el.appendChild(document.createTextNode(String(children)));
  }

  return el;
}

export function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * 從整屆立法委員名單中，反向萃取特定委員會的成員與會期任期資訊
 * @param {Array} legislators 該屆全體委員名單
 * @param {string} committeeName 目標委員會名稱 (例如 "教育及文化委員會")
 * @param {number|null} sessionFilter 可選的會期篩選 (例如 1, 2)
 */
export function extractCommitteeMembers(legislators = [], committeeName = '', sessionFilter = null) {
  if (!committeeName) return [];
  const cleanTarget = committeeName.trim();
  const members = [];

  for (const leg of legislators) {
    if (!Array.isArray(leg.committee) || leg.committee.length === 0) continue;

    const matchedSessions = [];
    let isConvenor = false;

    for (const commStr of leg.committee) {
      if (!commStr || typeof commStr !== 'string') continue;

      // 檢查是否命中目標委員會
      if (commStr.includes(cleanTarget)) {
        // 解析會期數字：例如 "第11屆第2會期" 或 "第01屆第85會期"
        const sMatch = commStr.match(/第0?(\d+)會期/);
        const sessionNum = sMatch ? parseInt(sMatch[1], 10) : null;

        if (sessionNum !== null) {
          if (sessionFilter === null || sessionFilter === sessionNum) {
            matchedSessions.push(sessionNum);
          }
        } else {
          // 若無明確會期字樣，默認納入
          matchedSessions.push(1);
        }

        if (commStr.includes('召集委員') || commStr.includes('召委') || commStr.includes('召集人')) {
          isConvenor = true;
        }
      }
    }

    if (matchedSessions.length > 0) {
      const uniqueSessions = Array.from(new Set(matchedSessions)).sort((a, b) => a - b);
      members.push({
        legislator: leg,
        sessions: uniqueSessions,
        isConvenor
      });
    }
  }

  // 排序：召集委員優先置頂，其次按委員姓名排序
  return members.sort((a, b) => {
    if (a.isConvenor !== b.isConvenor) return a.isConvenor ? -1 : 1;
    return a.legislator.name.localeCompare(b.legislator.name, 'zh-Hant');
  });
}

const SITE_SHORT_NAME = '立委圖鑑';
const SITE_NAME = '立委圖鑑｜台灣立法院第 1–11 屆立法委員名單、政黨選區與提案查詢';
const DEFAULT_DESC = '查詢台灣立法院第 1 屆（1948 年）至第 11 屆（2024–2028）2,800+ 位歷屆立法委員名單、政黨席次、選區、學經歷、法律提案進度、委員會召委與質詢紀錄。';
const DEFAULT_ROBOTS = 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1';
const DEFAULT_OG_IMAGE_PATH = '/static/images/og-image.png?v=2';

export function getShortPartyName(partyName) {
  const clean = String(partyName || '').trim();
  if (!clean || clean === '無' || clean === '無黨籍' || clean === '無黨籍/資料闕如') return '無黨籍';
  if (clean.includes('中國國民黨') || clean === '國民黨') return '國民黨';
  if (clean.includes('民主進步黨') || clean === '民進黨') return '民進黨';
  if (clean.includes('台灣民眾黨') || clean === '民眾黨') return '民眾黨';
  if (clean.includes('時代力量')) return '時力';
  if (clean.includes('台灣基進')) return '基進';
  const stripped = clean.replace(/^(中華民國|台灣|臺灣)/, '').trim() || clean;
  return stripped.length > 6 ? stripped.slice(0, 6) : stripped;
}

export function normalizePhotoUrl(url) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!/^https?:\/\//i.test(trimmed)) return '';
  return trimmed.replace(/^(https?:\/\/[^/]+)\/+/, '$1/');
}

export function buildBreadcrumbJsonLd(items) {
  const origin = (typeof window !== 'undefined' && window.location && window.location.origin)
    ? window.location.origin
    : 'https://legislative.august0422.com';
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url || `${origin}${item.path || '/'}`
    }))
  };
}

function normalizeMetaPath(rawPath) {
  const raw = rawPath || (window.location.pathname + window.location.search);
  const [pathnamePart, searchPart] = String(raw).split('?');
  const withLead = (pathnamePart || '/').startsWith('/') ? (pathnamePart || '/') : `/${pathnamePart}`;
  const trimmed = withLead.length > 1 ? withLead.replace(/\/+$/, '') : '/';
  return searchPart ? `${trimmed}?${searchPart}` : trimmed;
}

function setMetaContent(selector, content) {
  const el = document.querySelector(selector);
  if (el && content) {
    el.setAttribute('content', content);
  }
}

export function updatePageMeta({ title, description, path, robots, image, jsonLd } = {}) {
  const fullTitle = title ? `${title}｜${SITE_SHORT_NAME}` : SITE_NAME;
  const desc = description || DEFAULT_DESC;
  const canonicalUrl = `${window.location.origin}${normalizeMetaPath(path)}`;
  const normalizedImg = normalizePhotoUrl(image) || `${window.location.origin}${DEFAULT_OG_IMAGE_PATH}`;

  document.title = fullTitle;
  setMetaContent('meta[name="description"]', desc);
  setMetaContent('meta[name="robots"]', robots || DEFAULT_ROBOTS);
  setMetaContent('meta[property="og:site_name"]', SITE_SHORT_NAME);
  setMetaContent('meta[property="og:title"]', fullTitle);
  setMetaContent('meta[property="og:description"]', desc);
  setMetaContent('meta[property="og:url"]', canonicalUrl);
  setMetaContent('meta[property="og:image"]', normalizedImg);
  setMetaContent('meta[name="twitter:title"]', fullTitle);
  setMetaContent('meta[name="twitter:description"]', desc);
  setMetaContent('meta[name="twitter:image"]', normalizedImg);

  const canonical = document.querySelector('link[rel="canonical"]');
  if (canonical) {
    canonical.setAttribute('href', canonicalUrl);
  }

  if (jsonLd) {
    let script = document.getElementById('page-jsonld');
    if (!script) {
      script = document.createElement('script');
      script.type = 'application/ld+json';
      script.id = 'page-jsonld';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(jsonLd);
  }
}

/**
 * Create share link & citation copy buttons for detail pages.
 */
export function createShareButtons({ citationLabel, showToast, onOpenShareCard }) {
  async function copyText(text, successMsg) {
    try {
      await navigator.clipboard.writeText(text);
      if (showToast) showToast(successMsg, 'success');
    } catch {
      if (showToast) showToast('瀏覽器不支援自動複製，請手動複製網址', 'error');
    }
  }

  const buttons = [];
  if (onOpenShareCard) {
    buttons.push(createElement('button', {
      type: 'button',
      className: 'btn-share-featured',
      html: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg><span>分享圖鑑字卡</span>',
      onclick: onOpenShareCard
    }));
  }

  buttons.push(
    createElement('button', {
      type: 'button',
      className: 'btn btn-sm',
      text: '複製分享連結',
      onclick: () => copyText(window.location.href, '已複製頁面連結')
    }),
    createElement('button', {
      type: 'button',
      className: 'btn btn-sm',
      text: '複製引用格式',
      onclick: () => copyText(`${citationLabel}，${SITE_SHORT_NAME}，${window.location.href}`, '已複製引用格式')
    })
  );

  return buttons;
}

/**
 * Return a CDN-resized WebP URL for external legislator portraits, or original for local assets.
 */
export function getOptimizedImageUrl(picUrl, width = 320) {
  if (!picUrl || picUrl.startsWith('/')) return picUrl;
  return `https://wsrv.nl/?url=${encodeURIComponent(picUrl)}&w=${width}&q=80&output=webp`;
}

/**
 * Create a lazy-loaded, async-decoded <img> with 2-step fallback:
 * CDN WebP -> original URL -> local SVG placeholder.
 */
export function createLegislatorImg({ picUrl, sex, alt, width = 320 }) {
  const fallbackImg = sex === '女'
    ? '/static/images/placeholder-female.svg'
    : '/static/images/placeholder-male.svg';
  const originalUrl = picUrl || fallbackImg;
  const primaryUrl = getOptimizedImageUrl(originalUrl, width) || fallbackImg;

  const isCdn = primaryUrl !== originalUrl && primaryUrl.startsWith('https://wsrv.nl/');
  const img = createElement('img', {
    src: primaryUrl,
    alt: alt || '立法委員肖像',
    loading: 'lazy',
    decoding: 'async',
    referrerpolicy: 'no-referrer',
    ...(isCdn ? { crossorigin: 'anonymous' } : {})
  });

  img.addEventListener('error', function () {
    const stage = this.dataset.fallbackStage || '0';
    if (stage === '0' && primaryUrl !== originalUrl && originalUrl !== fallbackImg) {
      this.dataset.fallbackStage = '1';
      this.removeAttribute('crossorigin');
      this.src = originalUrl;
    } else if (this.src !== fallbackImg && !this.src.endsWith(fallbackImg)) {
      this.dataset.fallbackStage = '2';
      this.removeAttribute('crossorigin');
      this.src = fallbackImg;
    }
  });

  return img;
}

