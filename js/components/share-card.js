// js/components/share-card.js
import { createElement } from '../utils.js';
import { showToast } from './toast.js';

const SITE_DOMAIN = 'legislative.august0422.com';
const SITE_URL = `https://${SITE_DOMAIN}`;
const CARD_WIDTH = 1200;
const CARD_HEIGHT = 720;
const FONT_SANS = '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, -apple-system, sans-serif';
const FONT_MONO = '"JetBrains Mono", "SFMono-Regular", Consolas, monospace';

const TYPE_THEMES = {
  legislator: { label: '立法委員檔案', accent: '#d69e2e', bgTop: '#162d4e', bgBottom: '#0b192e' },
  bill: { label: '法律議案紀錄', accent: '#38bdf8', bgTop: '#142b47', bgBottom: '#0a1728' },
  committee: { label: '立法院委員會', accent: '#34d399', bgTop: '#122e3d', bgBottom: '#091b25' }
};

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth, maxLines) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const lines = [];
  let current = '';

  for (const ch of clean) {
    const next = current + ch;
    if (ctx.measureText(next).width > maxWidth && current) {
      lines.push(current);
      current = ch;
      if (lines.length === maxLines) {
        const last = lines[maxLines - 1];
        lines[maxLines - 1] = last.slice(0, Math.max(1, last.length - 1)) + '…';
        return lines;
      }
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function loadImage(src, useCors) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    if (useCors) img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(null), 3500);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

async function tryLoadPortrait(url) {
  if (!url) return null;
  if (url.startsWith('/')) {
    return loadImage(url, false);
  }
  // Use same-origin CORS proxy on Vercel first so canvas remains untainted for PNG export
  const proxied = `/api/image-proxy?url=${encodeURIComponent(url)}`;
  const viaProxy = await loadImage(proxied, true);
  if (viaProxy) return viaProxy;

  // Fallback for local dev without /api/
  return loadImage(url, true);
}

function drawParliamentEmblem(ctx, cx, cy, size, accent) {
  const half = size / 2;
  drawRoundedRect(ctx, cx - half, cy - half, size, size, 18);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const s = size / 144;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 42 * s);
  ctx.lineTo(cx + 46 * s, cy - 14 * s);
  ctx.lineTo(cx - 46 * s, cy - 14 * s);
  ctx.closePath();
  ctx.fillStyle = '#e2e8f0';
  ctx.fill();

  ctx.fillStyle = accent;
  ctx.fillRect(cx - 34 * s, cy - 23 * s, 68 * s, 4 * s);

  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(cx - 46 * s, cy - 10 * s, 92 * s, 7 * s);

  ctx.fillStyle = '#f8fafc';
  for (const dx of [-34, -6, 22]) {
    ctx.fillRect(cx + dx * s, cy + 2 * s, 12 * s, 34 * s);
  }

  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(cx - 48 * s, cy + 40 * s, 96 * s, 8 * s);
}

function drawChip(ctx, x, y, text, bgColor, textColor, borderColor, fontSpec) {
  ctx.font = fontSpec || `600 19px ${FONT_SANS}`;
  const w = ctx.measureText(text).width + 24;
  const h = 34;
  drawRoundedRect(ctx, x, y, w, h, 7);
  ctx.fillStyle = bgColor;
  ctx.fill();
  if (borderColor) {
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.fillStyle = textColor;
  ctx.fillText(text, x + 12, y + 24);
  return w;
}

function drawStatBox(ctx, x, y, w, h, label, value, accent) {
  drawRoundedRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.font = `600 17px ${FONT_SANS}`;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(label, x + 16, y + 26);

  ctx.font = `800 28px ${FONT_MONO}`;
  ctx.fillStyle = accent;
  const valStr = String(value);
  const clipped = wrapText(ctx, valStr, w - 32, 1)[0] || valStr;
  ctx.fillText(clipped, x + 16, y + 60);
}

function drawLegislatorBody(ctx, config, portrait, theme, padX) {
  const cardX = padX;
  const cardY = 120;
  const cardW = CARD_WIDTH - padX * 2;
  const cardH = 475;

  // Inner dossier panel
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Left column: Portrait
  const photoX = cardX + 28;
  const photoY = cardY + 28;
  const photoW = 220;
  const photoH = 285;

  if (portrait) {
    ctx.save();
    drawRoundedRect(ctx, photoX, photoY, photoW, photoH, 12);
    ctx.clip();
    const scale = Math.max(photoW / portrait.width, photoH / portrait.height);
    const dw = portrait.width * scale;
    const dh = portrait.height * scale;
    ctx.drawImage(portrait, photoX + (photoW - dw) / 2, photoY + (photoH - dh) / 2, dw, dh);
    ctx.restore();

    drawRoundedRect(ctx, photoX, photoY, photoW, photoH, 12);
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else {
    drawParliamentEmblem(ctx, photoX + photoW / 2, photoY + photoH / 2, 180, theme.accent);
  }

  // Party & Status badge under portrait
  drawRoundedRect(ctx, photoX, photoY + photoH + 16, photoW, 42, 8);
  ctx.fillStyle = 'rgba(214, 158, 46, 0.16)';
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.font = `700 20px ${FONT_SANS}`;
  ctx.fillStyle = theme.accent;
  const partyText = wrapText(ctx, config.party || '無黨籍', photoW - 20, 1)[0] || '無黨籍';
  const pw = ctx.measureText(partyText).width;
  ctx.fillText(partyText, photoX + (photoW - pw) / 2, photoY + photoH + 44);

  ctx.font = `500 17px ${FONT_SANS}`;
  ctx.fillStyle = '#cbd5e1';
  const statusStr = config.statusText || '';
  if (statusStr) {
    const sw = ctx.measureText(statusStr).width;
    ctx.fillText(statusStr, photoX + (photoW - sw) / 2, photoY + photoH + 84);
  }

  // Right column: Info + Stats + Recent Bills
  const rightX = photoX + photoW + 34;
  const rightW = cardX + cardW - rightX - 28;

  ctx.font = `800 54px ${FONT_SANS}`;
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(config.title || '', rightX, cardY + 72);

  let nextY = cardY + 104;
  if (config.subtitle) {
    ctx.font = `500 20px ${FONT_MONO}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(config.subtitle, rightX, nextY);
    nextY += 30;
  } else {
    nextY += 10;
  }

  // Area & Committee meta line
  ctx.font = `500 20px ${FONT_SANS}`;
  ctx.fillStyle = '#e2e8f0';
  const metaLine = [config.area, config.committee].filter(Boolean).join('  ｜  ');
  const wrappedMeta = wrapText(ctx, metaLine, rightW, 1)[0];
  if (wrappedMeta) {
    ctx.fillText(wrappedMeta, rightX, nextY);
    nextY += 22;
  }

  // 3 KPI Stat Boxes
  const stats = config.stats || [];
  if (stats.length > 0) {
    const gap = 14;
    const boxW = Math.floor((rightW - gap * (stats.length - 1)) / stats.length);
    stats.forEach((st, idx) => {
      drawStatBox(ctx, rightX + idx * (boxW + gap), nextY + 8, boxW, 74, st.label, st.value, theme.accent);
    });
    nextY += 98;
  }

  // Recent Proposals & Cosigns (or Term 1 Bio)
  const highlights = config.highlights || [];
  const boxH = cardY + cardH - nextY - 22;
  if (highlights.length > 0 && boxH >= 90) {
    drawRoundedRect(ctx, rightX, nextY, rightW, boxH, 10);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = `700 18px ${FONT_SANS}`;
    ctx.fillStyle = theme.accent;
    ctx.fillText(config.highlightsTitle || '近期主提案與連署紀錄', rightX + 16, nextY + 30);

    let hy = nextY + 62;
    for (const item of highlights.slice(0, 4)) {
      if (hy > nextY + boxH - 12) break;
      const badgeLabel = item.tag || '提案';
      const isMain = badgeLabel === '主提';
      const bw = drawChip(
        ctx,
        rightX + 16,
        hy - 23,
        badgeLabel,
        isMain ? 'rgba(214, 158, 46, 0.22)' : 'rgba(56, 189, 248, 0.18)',
        isMain ? '#f6e05e' : '#7dd3fc',
        null,
        `700 15px ${FONT_SANS}`
      );
      ctx.font = `400 19px ${FONT_SANS}`;
      ctx.fillStyle = '#e2e8f0';
      const text = wrapText(ctx, item.text, rightW - bw - 48, 1)[0] || '';
      ctx.fillText(text, rightX + 26 + bw, hy);
      hy += 38;
    }
  }
}

function drawBillBody(ctx, config, theme, padX) {
  const cardX = padX;
  const cardY = 120;
  const cardW = CARD_WIDTH - padX * 2;
  const cardH = 475;

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const innerX = cardX + 34;
  const innerW = cardW - 68;

  ctx.font = `700 40px ${FONT_SANS}`;
  ctx.fillStyle = '#f8fafc';
  const titleLines = wrapText(ctx, config.title || '', innerW, 3);
  let y = cardY + 68;
  for (const line of titleLines) {
    ctx.fillText(line, innerX, y);
    y += 54;
  }

  // 4-column Metadata KPI Strip
  const stats = config.stats || [];
  if (stats.length > 0) {
    const gap = 14;
    const boxW = Math.floor((innerW - gap * (stats.length - 1)) / stats.length);
    const statY = Math.max(y + 10, cardY + 215);
    stats.forEach((st, idx) => {
      drawStatBox(ctx, innerX + idx * (boxW + gap), statY, boxW, 76, st.label, st.value, theme.accent);
    });
    y = statY + 96;
  }

  // Proposers & Cosigners box
  const panelH = cardY + cardH - y - 24;
  if (panelH >= 90) {
    drawRoundedRect(ctx, innerX, y, innerW, panelH, 10);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = `700 19px ${FONT_SANS}`;
    ctx.fillStyle = theme.accent;
    ctx.fillText('提案委員與連署資訊', innerX + 18, y + 32);

    let cx = innerX + 18;
    let cy = y + 48;
    const proposers = config.proposers || [];
    for (const p of proposers.slice(0, 10)) {
      ctx.font = `600 18px ${FONT_SANS}`;
      const estW = ctx.measureText(p).width + 24;
      if (cx + estW > innerX + innerW - 18) {
        cx = innerX + 18;
        cy += 42;
        if (cy > y + panelH - 40) break;
      }
      cx += drawChip(ctx, cx, cy, p, 'rgba(56, 189, 248, 0.16)', '#e0f2fe', 'rgba(56, 189, 248, 0.45)', `600 18px ${FONT_SANS}`) + 10;
    }
    if (proposers.length > 10) {
      drawChip(ctx, cx, cy, `+${proposers.length - 10} 位`, 'rgba(255,255,255,0.08)', '#cbd5e1', null, `600 18px ${FONT_SANS}`);
    }
  }
}

function drawCommitteeBody(ctx, config, theme, padX) {
  const cardX = padX;
  const cardY = 120;
  const cardW = CARD_WIDTH - padX * 2;
  const cardH = 475;

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const innerX = cardX + 34;
  const innerW = cardW - 68;
  const emblemSize = 136;

  drawParliamentEmblem(ctx, cardX + cardW - 34 - emblemSize / 2, cardY + 34 + emblemSize / 2, emblemSize, theme.accent);

  const textW = innerW - emblemSize - 32;
  ctx.font = `800 50px ${FONT_SANS}`;
  ctx.fillStyle = '#f8fafc';
  const titleLines = wrapText(ctx, config.title || '', textW, 2);
  let y = cardY + 72;
  for (const line of titleLines) {
    ctx.fillText(line, innerX, y);
    y += 62;
  }

  if (config.subtitle) {
    ctx.font = `400 21px ${FONT_SANS}`;
    ctx.fillStyle = '#cbd5e1';
    for (const line of wrapText(ctx, config.subtitle, textW, 2)) {
      ctx.fillText(line, innerX, y);
      y += 32;
    }
  }

  y = Math.max(y + 16, cardY + 195);

  // Convenors & Member count
  ctx.font = `700 20px ${FONT_SANS}`;
  ctx.fillStyle = theme.accent;
  ctx.fillText(`委員會人數：${config.memberCount || 0} 位`, innerX, y);

  if (config.convenors && config.convenors.length > 0) {
    ctx.fillText('召集委員：', innerX + 240, y);
    let cx = innerX + 350;
    for (const c of config.convenors.slice(0, 4)) {
      cx += drawChip(ctx, cx, y - 24, c, 'rgba(52, 211, 153, 0.18)', '#d1fae5', 'rgba(52, 211, 153, 0.5)', `700 18px ${FONT_SANS}`) + 10;
    }
  }

  // Party distribution bar chart
  const partyStats = config.partyStats || [];
  if (partyStats.length > 0) {
    const barBoxY = y + 26;
    const barBoxH = cardY + cardH - barBoxY - 24;
    drawRoundedRect(ctx, innerX, barBoxY, innerW, barBoxH, 10);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = `700 19px ${FONT_SANS}`;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('政黨席次分佈', innerX + 18, barBoxY + 32);

    const total = partyStats.reduce((s, p) => s + p.count, 0) || 1;
    const barX = innerX + 18;
    const barY = barBoxY + 50;
    const barW = innerW - 36;
    const barH = 26;

    ctx.save();
    drawRoundedRect(ctx, barX, barY, barW, barH, 6);
    ctx.clip();
    let curX = barX;
    for (const p of partyStats) {
      const segW = (p.count / total) * barW;
      ctx.fillStyle = p.color || '#64748b';
      ctx.fillRect(curX, barY, segW + 1, barH);
      curX += segW;
    }
    ctx.restore();

    // Legend
    let lx = barX;
    let ly = barY + 54;
    for (const p of partyStats.slice(0, 8)) {
      const label = `${p.name} ${p.count}席`;
      ctx.font = `500 18px ${FONT_SANS}`;
      const itemW = ctx.measureText(label).width + 38;
      if (lx + itemW > barX + barW) {
        lx = barX;
        ly += 30;
      }
      ctx.fillStyle = p.color || '#64748b';
      ctx.fillRect(lx, ly - 14, 14, 14);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(label, lx + 22, ly);
      lx += itemW;
    }
  }
}

/**
 * Render a 1200x720 rich share card onto a canvas element.
 */
export async function generateShareCardCanvas(config) {
  const theme = TYPE_THEMES[config.type] || TYPE_THEMES.legislator;
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');

  // 1. Background gradient & glow
  const grad = ctx.createLinearGradient(0, 0, CARD_WIDTH, CARD_HEIGHT);
  grad.addColorStop(0, theme.bgTop);
  grad.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  const glow = ctx.createRadialGradient(CARD_WIDTH * 0.85, CARD_HEIGHT * 0.15, 20, CARD_WIDTH * 0.85, CARD_HEIGHT * 0.15, 520);
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Subtle architectural grid
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= CARD_WIDTH; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, CARD_HEIGHT);
    ctx.stroke();
  }
  for (let y = 0; y <= CARD_HEIGHT; y += 60) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(CARD_WIDTH, y);
    ctx.stroke();
  }

  // Top accent bar
  ctx.fillStyle = theme.accent;
  ctx.fillRect(0, 0, CARD_WIDTH, 10);

  // 2. Top Header: Category Tag (Left) + Website Brand Pill (Right)
  const padX = 56;
  ctx.font = `700 21px ${FONT_SANS}`;
  const tagText = config.badge || theme.label;
  const tagW = Math.min(680, ctx.measureText(tagText).width + 40);
  drawRoundedRect(ctx, padX, 44, tagW, 44, 8);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = theme.accent;
  ctx.fillText(tagText, padX + 20, 74);

  const brandText = 'LYDB 立委圖鑑';
  ctx.font = `800 21px ${FONT_SANS}`;
  const brandW = ctx.measureText(brandText).width + 36;
  drawRoundedRect(ctx, CARD_WIDTH - padX - brandW, 44, brandW, 44, 8);
  ctx.fillStyle = theme.accent;
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.fillText(brandText, CARD_WIDTH - padX - brandW + 18, 74);

  // 3. Body Content
  if (config.type === 'legislator') {
    const portrait = await tryLoadPortrait(config.imageUrl);
    drawLegislatorBody(ctx, config, portrait, theme, padX);
  } else if (config.type === 'bill') {
    drawBillBody(ctx, config, theme, padX);
  } else {
    drawCommitteeBody(ctx, config, theme, padX);
  }

  // 4. Bottom Promotional Footer Bar (Website Exposure)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.fillRect(0, CARD_HEIGHT - 96, CARD_WIDTH, 96);
  ctx.fillStyle = theme.accent;
  ctx.fillRect(0, CARD_HEIGHT - 96, CARD_WIDTH, 2.5);

  ctx.font = `700 24px ${FONT_SANS}`;
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('立委圖鑑 ｜ 台灣立法院第 1–11 屆歷屆問政資料庫', padX, CARD_HEIGHT - 52);

  ctx.font = `400 19px ${FONT_SANS}`;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('Google 搜尋「立委圖鑑」或造訪網站查看完整提案、質詢與議事紀錄', padX, CARD_HEIGHT - 20);

  ctx.font = `700 22px ${FONT_MONO}`;
  ctx.fillStyle = theme.accent;
  const urlW = ctx.measureText(SITE_URL).width;
  ctx.fillText(SITE_URL, CARD_WIDTH - padX - urlW, CARD_HEIGHT - 40);

  return canvas;
}

/**
 * Open interactive Share Card Modal with preview, native share, PNG download, and copy URL.
 * Accepts either a config object or an async function returning a config object.
 */
export async function openShareCardModal(configOrLoader) {
  const existing = document.querySelector('.share-modal-backdrop');
  if (existing) existing.remove();

  const backdrop = createElement('div', {
    className: 'share-modal-backdrop',
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': '分享字卡預覽'
  });

  const modal = createElement('div', { className: 'share-modal' });

  const closeModal = () => {
    document.removeEventListener('keydown', onKeyDown);
    backdrop.remove();
  };
  const onKeyDown = (e) => {
    if (e.key === 'Escape') closeModal();
  };
  document.addEventListener('keydown', onKeyDown);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeModal();
  });

  const header = createElement('div', { className: 'share-modal-header' }, [
    createElement('strong', { text: '立委圖鑑 — 分享字卡預覽' }),
    createElement('button', {
      type: 'button',
      className: 'share-modal-close',
      'aria-label': '關閉視窗',
      text: '×',
      onclick: closeModal
    })
  ]);

  const previewArea = createElement('div', { className: 'share-modal-preview' }, [
    createElement('p', {
      style: 'color: var(--color-text-secondary); font-size: 0.875rem; margin: 48px 0;',
      text: '正在彙整問政資料並繪製高畫質字卡...'
    })
  ]);

  const actions = createElement('div', { className: 'share-modal-actions' });

  modal.appendChild(header);
  modal.appendChild(previewArea);
  modal.appendChild(actions);
  backdrop.appendChild(modal);
  document.body.appendChild(backdrop);

  try {
    const config = typeof configOrLoader === 'function' ? await configOrLoader() : configOrLoader;
    const canvas = await generateShareCardCanvas(config);
    const dataUrl = canvas.toDataURL('image/png');
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    const safeName = (config.fileName || 'share-card').replace(/[\\/:*?"<>|]/g, '-');
    const fileName = `立委圖鑑-${safeName}.png`;

    previewArea.innerHTML = '';
    previewArea.appendChild(createElement('img', {
      src: dataUrl,
      alt: `${config.title || '立委圖鑑'} 分享字卡`,
      className: 'share-modal-img'
    }));

    const downloadImage = () => {
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = fileName;
      link.click();
      showToast('已下載分享字卡 PNG', 'success');
    };

    const shareNative = async () => {
      const shareUrl = window.location.href;
      const shareText = `${config.shareText || config.title} — 立委圖鑑 ${shareUrl}`;
      if (navigator.share && blob) {
        const file = new File([blob], fileName, { type: 'image/png' });
        try {
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: `${config.title}｜立委圖鑑`,
              text: shareText,
              url: shareUrl,
              files: [file]
            });
            return;
          }
          await navigator.share({
            title: `${config.title}｜立委圖鑑`,
            text: shareText,
            url: shareUrl
          });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      downloadImage();
      try {
        await navigator.clipboard.writeText(shareUrl);
        showToast('已下載字卡並複製分享連結，可直接貼上社群發文', 'success');
      } catch {
        showToast('已下載字卡，可手動貼上連結分享', 'success');
      }
    };

    actions.appendChild(createElement('button', {
      type: 'button',
      className: 'btn-share-featured',
      text: '直接分享圖片',
      onclick: shareNative
    }));
    actions.appendChild(createElement('button', {
      type: 'button',
      className: 'btn',
      text: '下載字卡 (PNG)',
      onclick: downloadImage
    }));
    actions.appendChild(createElement('button', {
      type: 'button',
      className: 'btn',
      text: '複製頁面連結',
      onclick: async () => {
        try {
          await navigator.clipboard.writeText(window.location.href);
          showToast('已複製頁面連結', 'success');
        } catch {
          showToast('請手動複製瀏覽器網址', 'error');
        }
      }
    }));
  } catch (err) {
    console.error('[ShareCard] Failed to render card:', err);
    previewArea.innerHTML = '';
    previewArea.appendChild(createElement('p', {
      style: 'color: var(--color-danger, #c53030); padding: 24px;',
      text: '字卡生成失敗，請稍後再試。'
    }));
  }
}
