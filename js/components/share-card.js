// js/components/share-card.js
import { createElement } from '../utils.js';
import { showToast } from './toast.js';

const SITE_DOMAIN = 'legislative.august0422.com';
const SITE_URL = `https://${SITE_DOMAIN}`;
const CARD_WIDTH = 1200;
const CARD_HEIGHT = 630;
const FONT_SANS = '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, -apple-system, sans-serif';
const FONT_MONO = '"JetBrains Mono", "SFMono-Regular", Consolas, monospace';

const TYPE_THEMES = {
  legislator: { label: '立法委員檔案', accent: '#d69e2e', bgTop: '#1a365d', bgBottom: '#102442' },
  bill: { label: '法律議案紀錄', accent: '#38bdf8', bgTop: '#162d4c', bgBottom: '#0f1f36' },
  committee: { label: '立法院委員會', accent: '#34d399', bgTop: '#153243', bgBottom: '#0d212e' }
};

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Wrap CJK + Latin text to fit maxWidth, returning up to maxLines lines.
 */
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

function tryLoadCorsImage(url) {
  return new Promise((resolve) => {
    if (!url || url.startsWith('/static/')) {
      if (!url) return resolve(null);
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(null), 2500);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
}

function drawParliamentEmblem(ctx, cx, cy, accent) {
  drawRoundedRect(ctx, cx - 72, cy - 72, 144, 144, 24);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Pediment
  ctx.beginPath();
  ctx.moveTo(cx, cy - 42);
  ctx.lineTo(cx + 46, cy - 14);
  ctx.lineTo(cx - 46, cy - 14);
  ctx.closePath();
  ctx.fillStyle = '#e2e8f0';
  ctx.fill();

  // Accent bar
  ctx.fillStyle = accent;
  ctx.fillRect(cx - 34, cy - 23, 68, 4);

  // Entablature
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(cx - 46, cy - 10, 92, 7);

  // Columns
  ctx.fillStyle = '#f8fafc';
  for (const dx of [-34, -6, 22]) {
    ctx.fillRect(cx + dx, cy + 2, 12, 34);
  }

  // Base
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(cx - 48, cy + 40, 96, 8);
}

function drawInfoRows(ctx, rows, startX, startY, maxWidth, accent) {
  let y = startY;
  const labelWidth = 130;
  for (const row of rows) {
    if (!row || !row.value) continue;
    ctx.font = `600 22px ${FONT_SANS}`;
    ctx.fillStyle = accent;
    ctx.fillText(row.label, startX, y);

    ctx.font = `400 24px ${FONT_SANS}`;
    ctx.fillStyle = '#e2e8f0';
    const wrapped = wrapText(ctx, row.value, maxWidth - labelWidth, 1);
    ctx.fillText(wrapped[0] || '-', startX + labelWidth, y);
    y += 44;
  }
  return y;
}

/**
 * Render a 1200x630 share card onto a canvas element.
 * @param {Object} config
 * @param {'legislator'|'bill'|'committee'} config.type
 * @returns {Promise<HTMLCanvasElement>}
 */
export async function generateShareCardCanvas(config) {
  const theme = TYPE_THEMES[config.type] || TYPE_THEMES.legislator;
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');

  // 1. Background gradient
  const grad = ctx.createLinearGradient(0, 0, CARD_WIDTH, CARD_HEIGHT);
  grad.addColorStop(0, theme.bgTop);
  grad.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Subtle architectural grid
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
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
  const padX = 72;
  ctx.font = `700 22px ${FONT_SANS}`;
  const tagText = config.badge || theme.label;
  const tagW = Math.min(620, ctx.measureText(tagText).width + 44);
  drawRoundedRect(ctx, padX, 54, tagW, 44, 8);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = theme.accent;
  ctx.fillText(tagText, padX + 22, 84);

  // Brand badge on top right
  const brandText = 'LYDB 立委圖鑑';
  ctx.font = `700 22px ${FONT_SANS}`;
  const brandW = ctx.measureText(brandText).width + 36;
  drawRoundedRect(ctx, CARD_WIDTH - padX - brandW, 54, brandW, 44, 8);
  ctx.fillStyle = theme.accent;
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.fillText(brandText, CARD_WIDTH - padX - brandW + 18, 84);

  // 3. Body Content by Type
  if (config.type === 'legislator') {
    const rightBoxX = CARD_WIDTH - padX - 220;
    const textMaxW = rightBoxX - padX - 40;

    // Portrait or Emblem on right
    const img = await tryLoadCorsImage(config.imageUrl);
    if (img) {
      ctx.save();
      drawRoundedRect(ctx, rightBoxX, 145, 220, 275, 16);
      ctx.clip();
      const scale = Math.max(220 / img.width, 275 / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, rightBoxX + (220 - dw) / 2, 145 + (275 - dh) / 2, dw, dh);
      ctx.restore();
      drawRoundedRect(ctx, rightBoxX, 145, 220, 275, 16);
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 3;
      ctx.stroke();
    } else {
      drawParliamentEmblem(ctx, rightBoxX + 110, 270, theme.accent);
    }

    // Legislator Name
    ctx.font = `800 68px ${FONT_SANS}`;
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(config.title || '', padX, 200);

    // Subtitle (English name or term)
    let rowStartY = 258;
    if (config.subtitle) {
      ctx.font = `500 24px ${FONT_MONO}`;
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(config.subtitle, padX, 242);
      rowStartY = 296;
    }

    drawInfoRows(ctx, config.rows || [], padX, rowStartY, textMaxW, theme.accent);
  } else if (config.type === 'bill') {
    const textMaxW = CARD_WIDTH - padX * 2;
    ctx.font = `700 44px ${FONT_SANS}`;
    ctx.fillStyle = '#f8fafc';
    const titleLines = wrapText(ctx, config.title || '', textMaxW, 3);
    let y = 175;
    for (const line of titleLines) {
      ctx.fillText(line, padX, y);
      y += 58;
    }

    const rowStartY = Math.max(y + 24, 315);
    drawInfoRows(ctx, config.rows || [], padX, rowStartY, textMaxW, theme.accent);
  } else {
    // committee
    const rightEmblemX = CARD_WIDTH - padX - 80;
    const textMaxW = rightEmblemX - padX - 110;
    drawParliamentEmblem(ctx, rightEmblemX, 245, theme.accent);

    ctx.font = `800 54px ${FONT_SANS}`;
    ctx.fillStyle = '#f8fafc';
    const titleLines = wrapText(ctx, config.title || '', textMaxW, 2);
    let y = 190;
    for (const line of titleLines) {
      ctx.fillText(line, padX, y);
      y += 68;
    }

    if (config.subtitle) {
      ctx.font = `400 23px ${FONT_SANS}`;
      ctx.fillStyle = '#cbd5e1';
      const subLines = wrapText(ctx, config.subtitle, textMaxW, 2);
      for (const line of subLines) {
        ctx.fillText(line, padX, y);
        y += 34;
      }
    }

    drawInfoRows(ctx, config.rows || [], padX, Math.max(y + 22, 345), textMaxW, theme.accent);
  }

  // 4. Bottom Promotional Footer Bar (Website Exposure)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.fillRect(0, CARD_HEIGHT - 104, CARD_WIDTH, 104);
  ctx.fillStyle = theme.accent;
  ctx.fillRect(0, CARD_HEIGHT - 104, CARD_WIDTH, 2);

  ctx.font = `700 24px ${FONT_SANS}`;
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('立委圖鑑 ｜ 台灣立法院第 1–11 屆歷屆問政資料庫', padX, CARD_HEIGHT - 56);

  ctx.font = `400 20px ${FONT_SANS}`;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('Google 搜尋「立委圖鑑」或掃描／造訪網址查看更多紀錄', padX, CARD_HEIGHT - 24);

  ctx.font = `600 22px ${FONT_MONO}`;
  ctx.fillStyle = theme.accent;
  const urlW = ctx.measureText(SITE_URL).width;
  ctx.fillText(SITE_URL, CARD_WIDTH - padX - urlW, CARD_HEIGHT - 44);

  return canvas;
}

/**
 * Open interactive Share Card Modal with preview, native share, PNG download, and copy URL.
 */
export async function openShareCardModal(config) {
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
    createElement('strong', { text: '生成分享字卡' }),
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
      style: 'color: var(--color-text-secondary); font-size: 0.875rem; margin: 40px 0;',
      text: '正在繪製高畫質字卡...'
    })
  ]);

  const actions = createElement('div', { className: 'share-modal-actions' });

  modal.appendChild(header);
  modal.appendChild(previewArea);
  modal.appendChild(actions);
  backdrop.appendChild(modal);
  document.body.appendChild(backdrop);

  try {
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
      // Desktop fallback: download image + copy link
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
      className: 'btn btn-primary',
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
