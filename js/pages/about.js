// js/pages/about.js
import { createElement, updatePageMeta, buildBreadcrumbJsonLd } from '../utils.js';

export function renderAbout() {
  const aboutTitle = '關於立委圖鑑｜資料來源、OpenFun API 與開放資料授權說明';
  const aboutDesc = '說明立委圖鑑資料來源（立法院開放資料平台、OpenFun v2 API、國會圖書館第1屆典藏）、系統架構與 CC-BY-4.0 授權條款。';
  updatePageMeta({
    title: aboutTitle,
    description: aboutDesc,
    path: '/about',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        buildBreadcrumbJsonLd([
          { name: '首頁', path: '/' },
          { name: '資料庫說明', path: '/about' }
        ]),
        {
          '@type': 'AboutPage',
          name: `${aboutTitle}｜立委圖鑑`,
          description: aboutDesc,
          url: `${window.location.origin}/about`
        }
      ]
    }
  });

  const container = createElement('div', { className: 'about-page' });

  // Breadcrumb
  const breadcrumb = createElement('nav', { className: 'breadcrumb', 'aria-label': '檢索路徑' }, [
    createElement('a', { href: '/', text: '歷屆索引' }),
    createElement('span', { className: 'breadcrumb-separator', text: '/' }),
    createElement('span', { text: '資料庫說明' })
  ]);
  container.appendChild(breadcrumb);

  const card = createElement('div', {
    style: 'background-color: var(--color-bg-card); border: 1px solid var(--color-border); padding: var(--space-6); line-height: 1.8;'
  }, [
    createElement('h1', { className: 'page-title', text: '系統架構與資料來源' }),
    createElement('p', {
      style: 'font-size: 0.9375rem; color: var(--color-text-secondary); margin-bottom: 20px;',
      text: '立委圖鑑（Taiwan Legislative Archive）為純靜態國會資料檢索工具，收錄民國 37 年（1948 年）行憲第 1 屆至現任第 11 屆立法委員名錄、法律提案、議程會議與質詢紀錄。'
    }),

    createElement('h2', { style: 'font-size: 1.0625rem; font-weight: 700; margin: 20px 0 8px; border-bottom: 1px solid var(--color-border); padding-bottom: 4px; color: var(--color-primary);', text: '一、技術架構' }),
    createElement('p', {
      text: '本系統無自建後端與資料庫，採純前端靜態架構：'
    }),
    createElement('ul', { style: 'list-style: square; padding-left: 20px; font-size: 0.875rem;' }, [
      createElement('li', { text: '原生 Web 技術：使用語意化 HTML5、模組化 CSS3 與 JavaScript（ES2020+），不依賴前端框架。' }),
      createElement('li', { text: '路由機制：支援 History API 路徑路由並相容 #/ 雜湊路由，可在 Vercel 與靜態主機直接存取各頁面。' }),
      createElement('li', { text: '無伺服器中介：資料由瀏覽器直接向開放資料 API 與靜態檔案請求，不經第三方伺服器暫存瀏覽紀錄。' })
    ]),

    createElement('h2', { style: 'font-size: 1.0625rem; font-weight: 700; margin: 20px 0 8px; border-bottom: 1px solid var(--color-border); padding-bottom: 4px; color: var(--color-primary);', text: '二、資料來源' }),
    createElement('p', {
      text: '立法院官方開放資料集因跨來源資源共用（CORS）與舊版 TLS 協議限制，本系統依屆次分兩軌取得資料：'
    }),
    createElement('ul', { style: 'list-style: square; padding-left: 20px; font-size: 0.875rem;' }, [
      createElement('li', {
        html: '<strong>第 2 至 11 屆全面改選國會</strong>：透過台灣公民科技社群維護的 <a href="https://v2.ly.govapi.tw/" target="_blank" rel="noopener">OpenFun v2 API</a> 取得即時資料。該 API 每日定時與立法院開放資料平台（data.ly.gov.tw 之 Dataset 9、16、20、42）同步，支援原生 CORS 與 OpenAPI 3.0 規範。'
      }),
      createElement('li', {
        html: '<strong>第 1 屆行憲國會（1948–1993）</strong>：國會全面改選前共 1,183 位立法代表未納入現行開放資料 REST API。本專案自 <a href="https://lis.ly.gov.tw/" target="_blank" rel="noopener">立法院國會圖書館「立法菁英」典藏庫</a> 擷取結構化名錄、選區省籍與生平經歷，輸出為離線 JSON 供瀏覽器檢索。'
      }),
      createElement('li', {
        html: '<strong>照片肖像與原始文書</strong>：委員公務肖像與法律提案關係文書（PDF/DOC）皆直接引用立法院全球資訊網 CDN 網址。'
      })
    ]),

    createElement('h2', { style: 'font-size: 1.0625rem; font-weight: 700; margin: 20px 0 8px; border-bottom: 1px solid var(--color-border); padding-bottom: 4px; color: var(--color-primary);', text: '三、本機快取' }),
    createElement('p', {
      text: '瀏覽器端使用 IndexedDB 快取資料：立法委員基本名冊快取 24 小時，問政提案與會議紀錄快取 2 小時。短暫離線或重複檢索時，可直接由本機快取讀取。'
    }),

    createElement('h2', { style: 'font-size: 1.0625rem; font-weight: 700; margin: 20px 0 8px; border-bottom: 1px solid var(--color-border); padding-bottom: 4px; color: var(--color-primary);', text: '四、授權條款與免責聲明' }),
    createElement('p', {
      text: '本系統展示的國會公開資訊遵循中華民國「政府資料開放授權條款」及創用 CC 姓名標示 4.0 國際授權（CC-BY-4.0）規範。本平台為獨立研究專案，非立法院官方網站；所有法律草案進度與議事錄，均以立法院公報正本及立法院官方網站公告為準。'
    })
  ]);

  container.appendChild(card);
  return container;
}
