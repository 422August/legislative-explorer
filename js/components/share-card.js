// js/components/share-card.js
import { createElement, getOptimizedImageUrl } from '../utils.js';
import { showToast } from './toast.js';

const SITE_DOMAIN = 'legislative.august0422.com';
const CARD_WIDTH = 1200;
const CARD_HEIGHT = 675;
const FONT_SANS = '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, -apple-system, sans-serif';
const FONT_MONO = '"JetBrains Mono", "SFMono-Regular", Consolas, monospace';

const COLORS = {
  bg: '#ffffff',
  bgSubtle: '#f8fafc',
  border: '#e2e8f0',
  borderDark: '#cbd5e1',
  primary: '#1a365d',
  text: '#0f172a',
  textMuted: '#475569',
  textLight: '#64748b'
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
    const timer = setTimeout(() => resolve(null), 7000);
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

function loadImageStrict(src, useCors) {
  return loadImage(src, useCors).then((img) => {
    if (!img) throw new Error('Image load failed');
    return img;
  });
}

async function tryLoadPortrait(url) {
  if (!url) return null;
  if (url.startsWith('/')) {
    return loadImage(url, false);
  }
  const optimized = getOptimizedImageUrl(url, 400);
  const proxied = `/api/image-proxy?url=${encodeURIComponent(url)}`;
  const candidates = [];
  if (optimized && optimized !== url) {
    candidates.push(loadImageStrict(optimized, true));
  }
  candidates.push(loadImageStrict(proxied, true));

  try {
    return await Promise.any(candidates);
  } catch {
    return loadImage(url, true);
  }
}

function drawMonogramBox(ctx, x, y, w, h, name) {
  drawRoundedRect(ctx, x, y, w, h, 6);
  ctx.fillStyle = COLORS.bgSubtle;
  ctx.fill();
  ctx.strokeStyle = COLORS.borderDark;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const initial = (name || '立').slice(0, 1);
  ctx.font = `700 64px ${FONT_SANS}`;
  ctx.fillStyle = COLORS.primary;
  const tw = ctx.measureText(initial).width;
  ctx.fillText(initial, x + (w - tw) / 2, y + h / 2 + 22);
}

function drawLegislatorBody(ctx, config, portrait, padX) {
  const topY = 122;
  const photoW = 200;
  const photoH = 250;

  if (portrait) {
    ctx.save();
    drawRoundedRect(ctx, padX, topY, photoW, photoH, 6);
    ctx.clip();
    const scale = Math.max(photoW / portrait.width, photoH / portrait.height);
    const dw = portrait.width * scale;
    const dh = portrait.height * scale;
    ctx.drawImage(portrait, padX + (photoW - dw) / 2, topY + (photoH - dh) / 2, dw, dh);
    ctx.restore();
    drawRoundedRect(ctx, padX, topY, photoW, photoH, 6);
    ctx.strokeStyle = COLORS.borderDark;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else {
    drawMonogramBox(ctx, padX, topY, photoW, photoH, config.title);
  }

  // Party & Status under portrait
  ctx.font = `600 18px ${FONT_SANS}`;
  ctx.fillStyle = COLORS.primary;
  const partyLine = wrapText(ctx, config.party || '無黨籍', photoW, 1)[0] || '';
  ctx.fillText(partyLine, padX, topY + photoH + 34);

  if (config.statusText) {
    ctx.font = `400 16px ${FONT_SANS}`;
    ctx.fillStyle = COLORS.textLight;
    ctx.fillText(config.statusText, padX, topY + photoH + 62);
  }

  // Right column
  const rightX = padX + photoW + 44;
  const rightW = CARD_WIDTH - rightX - padX;

  ctx.font = `700 50px ${FONT_SANS}`;
  ctx.fillStyle = COLORS.text;
  ctx.fillText(config.title || '', rightX, topY + 46);

  let y = topY + 82;
  const subParts = [config.area, config.committee].filter(Boolean).join('  ·  ');
  if (subParts) {
    ctx.font = `400 19px ${FONT_SANS}`;
    ctx.fillStyle = COLORS.textMuted;
    const line = wrapText(ctx, subParts, rightW, 1)[0];
    if (line) {
      ctx.fillText(line, rightX, y);
      y += 32;
    }
  }

  // Clean inline stats row
  const stats = config.stats || [];
  if (stats.length > 0) {
    y += 10;
    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rightX, y);
    ctx.lineTo(rightX + rightW, y);
    ctx.stroke();
    y += 36;

    const colW = Math.floor(rightW / stats.length);
    stats.forEach((st, idx) => {
      const sx = rightX + idx * colW;
      ctx.font = `400 16px ${FONT_SANS}`;
      ctx.fillStyle = COLORS.textLight;
      ctx.fillText(st.label, sx, y);

      ctx.font = `700 26px ${FONT_MONO}`;
      ctx.fillStyle = COLORS.primary;
      ctx.fillText(String(st.value), sx, y + 34);
    });
    y += 58;
  }

  // Recent bills / bio list (clean editorial rows, no dark boxes)
  const highlights = config.highlights || [];
  if (highlights.length > 0) {
    y += 12;
    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rightX, y);
    ctx.lineTo(rightX + rightW, y);
    ctx.stroke();
    y += 30;

    ctx.font = `700 17px ${FONT_SANS}`;
    ctx.fillStyle = COLORS.textMuted;
    ctx.fillText(config.highlightsTitle || '近期提案與連署', rightX, y);
    y += 32;

    for (const item of highlights.slice(0, 4)) {
      if (y > CARD_HEIGHT - 88) break;
      const tag = `[${item.tag || '提案'}]`;
      ctx.font = `600 17px ${FONT_SANS}`;
      ctx.fillStyle = COLORS.primary;
      ctx.fillText(tag, rightX, y);
      const tagW = ctx.measureText(tag).width + 10;

      ctx.font = `400 18px ${FONT_SANS}`;
      ctx.fillStyle = COLORS.text;
      const text = wrapText(ctx, item.text, rightW - tagW, 1)[0] || '';
      ctx.fillText(text, rightX + tagW, y);
      y += 32;
    }
  }
}

function drawBillBody(ctx, config, padX) {
  const innerW = CARD_WIDTH - padX * 2;
  let y = 165;

  ctx.font = `700 40px ${FONT_SANS}`;
  ctx.fillStyle = COLORS.text;
  for (const line of wrapText(ctx, config.title || '', innerW, 3)) {
    ctx.fillText(line, padX, y);
    y += 56;
  }

  y = Math.max(y + 20, 320);
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX, y);
  ctx.lineTo(CARD_WIDTH - padX, y);
  ctx.stroke();
  y += 40;

  const stats = config.stats || [];
  if (stats.length > 0) {
    const colW = Math.floor(innerW / stats.length);
    stats.forEach((st, idx) => {
      const sx = padX + idx * colW;
      ctx.font = `400 16px ${FONT_SANS}`;
      ctx.fillStyle = COLORS.textLight;
      ctx.fillText(st.label, sx, y);

      ctx.font = `700 24px ${FONT_MONO}`;
      ctx.fillStyle = COLORS.primary;
      const val = wrapText(ctx, st.value, colW - 20, 1)[0] || '-';
      ctx.fillText(val, sx, y + 34);
    });
    y += 72;
  }

  const proposers = config.proposers || [];
  if (proposers.length > 0) {
    ctx.font = `600 17px ${FONT_SANS}`;
    ctx.fillStyle = COLORS.textMuted;
    ctx.fillText('提案委員', padX, y);
    y += 30;

    ctx.font = `400 20px ${FONT_SANS}`;
    ctx.fillStyle = COLORS.text;
    const line = wrapText(ctx, proposers.join('、'), innerW, 2);
    for (const l of line) {
      ctx.fillText(l, padX, y);
      y += 30;
    }
  }
}

function drawCommitteeBody(ctx, config, padX) {
  const innerW = CARD_WIDTH - padX * 2;
  let y = 175;

  ctx.font = `700 48px ${FONT_SANS}`;
  ctx.fillStyle = COLORS.text;
  for (const line of wrapText(ctx, config.title || '', innerW, 2)) {
    ctx.fillText(line, padX, y);
    y += 60;
  }

  if (config.subtitle) {
    ctx.font = `400 21px ${FONT_SANS}`;
    ctx.fillStyle = COLORS.textMuted;
    for (const line of wrapText(ctx, config.subtitle, innerW, 2)) {
      ctx.fillText(line, padX, y);
      y += 32;
    }
  }

  y = Math.max(y + 24, 330);
  ctx.font = `600 20px ${FONT_SANS}`;
  ctx.fillStyle = COLORS.primary;
  const convenorText = config.convenors && config.convenors.length > 0
    ? `召集委員：${config.convenors.join('、')}`
    : '';
  ctx.fillText([`委員總數：${config.memberCount || 0} 位`, convenorText].filter(Boolean).join('   ｜   '), padX, y);

  const partyStats = config.partyStats || [];
  if (partyStats.length > 0) {
    y += 34;
    const total = partyStats.reduce((s, p) => s + p.count, 0) || 1;
    const barH = 18;
    ctx.save();
    drawRoundedRect(ctx, padX, y, innerW, barH, 4);
    ctx.clip();
    let cx = padX;
    for (const p of partyStats) {
      const segW = (p.count / total) * innerW;
      ctx.fillStyle = p.color || '#64748b';
      ctx.fillRect(cx, y, segW + 1, barH);
      cx += segW;
    }
    ctx.restore();

    let lx = padX;
    let ly = y + 48;
    for (const p of partyStats.slice(0, 8)) {
      const label = `${p.name} ${p.count}`;
      ctx.font = `500 18px ${FONT_SANS}`;
      const itemW = ctx.measureText(label).width + 36;
      if (lx + itemW > padX + innerW) {
        lx = padX;
        ly += 28;
      }
      ctx.fillStyle = p.color || '#64748b';
      ctx.fillRect(lx, ly - 13, 12, 12);
      ctx.fillStyle = COLORS.textMuted;
      ctx.fillText(label, lx + 20, ly);
      lx += itemW;
    }
  }
}

/**
 * Render a clean, editorial 1200x675 share card onto a canvas element.
 */
export async function generateShareCardCanvas(config, preloadedPortrait) {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');

  // Clean paper background
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Crisp top bar
  ctx.fillStyle = COLORS.primary;
  ctx.fillRect(0, 0, CARD_WIDTH, 8);

  const padX = 64;

  // Header row
  ctx.font = `600 18px ${FONT_SANS}`;
  ctx.fillStyle = COLORS.textMuted;
  ctx.fillText(config.badge || '立法院問政紀錄', padX, 58);

  ctx.font = `700 20px ${FONT_SANS}`;
  ctx.fillStyle = COLORS.primary;
  const brand = '立委圖鑑';
  const bw = ctx.measureText(brand).width;
  ctx.fillText(brand, CARD_WIDTH - padX - bw, 58);

  // Header hairline
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX, 82);
  ctx.lineTo(CARD_WIDTH - padX, 82);
  ctx.stroke();

  // Body
  if (config.type === 'legislator') {
    const portrait = preloadedPortrait !== undefined ? preloadedPortrait : await tryLoadPortrait(config.imageUrl);
    drawLegislatorBody(ctx, config, portrait, padX);
  } else if (config.type === 'bill') {
    drawBillBody(ctx, config, padX);
  } else {
    drawCommitteeBody(ctx, config, padX);
  }

  // Minimalist editorial footer
  const footY = CARD_HEIGHT - 64;
  ctx.fillStyle = COLORS.bgSubtle;
  ctx.fillRect(0, footY, CARD_WIDTH, 64);
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, footY);
  ctx.lineTo(CARD_WIDTH, footY);
  ctx.stroke();

  ctx.font = `600 17px ${FONT_SANS}`;
  ctx.fillStyle = COLORS.textMuted;
  ctx.fillText('立委圖鑑 ｜ 台灣立法院第 1–11 屆問政資料庫', padX, footY + 38);

  ctx.font = `600 17px ${FONT_MONO}`;
  ctx.fillStyle = COLORS.primary;
  const dw = ctx.measureText(SITE_DOMAIN).width;
  ctx.fillText(SITE_DOMAIN, CARD_WIDTH - padX - dw, footY + 38);

  return canvas;
}

/**
 * Open interactive Share Card Modal with preview, native share, PNG download, and copy URL.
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
    createElement('strong', { text: '立委圖鑑 — 分享字卡' }),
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
      text: '正在生成字卡...'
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
    const portrait = config.type === 'legislator' ? await tryLoadPortrait(config.imageUrl) : null;
    const canvas = await generateShareCardCanvas(config, portrait);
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
        showToast('已下載字卡並複製分享連結', 'success');
      } catch {
        showToast('已下載字卡', 'success');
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
