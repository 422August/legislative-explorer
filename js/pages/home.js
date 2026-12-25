import { TERM_DATES, getCurrentTerm } from '../constants.js';
import { createElement, updatePageMeta } from '../utils.js';
import { navigateTo } from '../router.js';

export function renderHome() {
  const currentTerm = getCurrentTerm();
  const origin = window.location.origin;
  updatePageMeta({
    title: '',
    description: `查詢台灣立法院第 1 屆（1948 年）至第 ${currentTerm} 屆（2024–2028）2,800+ 位歷屆立法委員名單、政黨席次、選區、學經歷、法律提案進度、委員會召委與質詢紀錄。`,
    path: '/',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebSite',
          name: '立委圖鑑',
          alternateName: ['台灣立委圖鑑', 'Taiwan Legislative Archive', 'LYDB'],
          url: `${origin}/`,
          inLanguage: 'zh-TW',
          description: `立委圖鑑收錄中華民國台灣立法院第1屆至第${currentTerm}屆立法委員名錄、法律提案、委員會、議事會議與質詢紀錄檢索。`,
          potentialAction: {
            '@type': 'SearchAction',
            target: `${origin}/bills?q={search_term_string}`,
            'query-input': 'required name=search_term_string'
          }
        },
        {
          '@type': 'Dataset',
          name: `立委圖鑑 — 中華民國立法院第1屆至第${currentTerm}屆委員與議事資料庫`,
          description: `立委圖鑑收錄中華民國台灣立法院第1屆（1948年）至第${currentTerm}屆歷屆立法委員名錄、政黨與選區分佈、法律草案提案與連署、委員會分組、會議議事錄及質詢紀錄等國會公開資料。`,
          url: `${origin}/`,
          creator: {
            '@type': 'Organization',
            name: '立委圖鑑（Taiwan Legislative Archive）',
            url: `${origin}/`
          },
          keywords: ['立委圖鑑', '立法院', '歷屆立法委員', '法律提案', '國會開放資料', 'Taiwan Legislative Yuan'],
          license: 'https://creativecommons.org/licenses/by/4.0/',
          inLanguage: 'zh-TW',
          temporalCoverage: '1948/..',
          spatialCoverage: 'Taiwan'
        }
      ]
    }
  });
  const container = createElement('div', { className: 'home-page' });

  // System Header
  const header = createElement('div', { className: 'page-header' }, [
    createElement('h1', { className: 'page-title', text: '立委圖鑑 — 立法院歷屆索引' })
  ]);
  container.appendChild(header);

  // Direct Bill Search Box on Home Page
  const homeSearchBox = createElement('div', {
    style: 'background-color: var(--color-bg-card); border: 1px solid var(--color-border); padding: var(--space-4); margin-bottom: var(--space-5);'
  });

  const searchForm = createElement('div', {
    style: 'display: flex; gap: 8px; flex-wrap: wrap; align-items: center;'
  });

  const searchInput = createElement('input', {
    type: 'search',
    className: 'query-input',
    placeholder: '搜尋法律草案、議案編號或提案委員...',
    'aria-label': '搜尋法律議案',
    style: 'flex: 1 1 320px; font-size: 0.875rem; padding: 6px 10px;',
    onkeydown: (e) => {
      if (e.key === 'Enter') {
        const val = e.target.value.trim();
        navigateTo(val ? `/bills?q=${encodeURIComponent(val)}` : '/bills');
      }
    }
  });

  const searchBtn = createElement('button', {
    className: 'btn btn-primary',
    text: '搜尋議案',
    onclick: () => {
      const val = searchInput.value.trim();
      navigateTo(val ? `/bills?q=${encodeURIComponent(val)}` : '/bills');
    }
  });

  const browseAllBillsBtn = createElement('a', {
    href: '/bills',
    className: 'btn',
    text: '全部議案'
  });

  searchForm.appendChild(searchInput);
  searchForm.appendChild(searchBtn);
  searchForm.appendChild(browseAllBillsBtn);

  homeSearchBox.appendChild(searchForm);
  container.appendChild(homeSearchBox);

  // Quick Entry / Function Shortcuts
  const quickActions = createElement('div', { style: 'margin-bottom: var(--space-5); display: flex; gap: 8px; flex-wrap: wrap;' }, [
    createElement('a', {
      href: `/term/${currentTerm}`,
      className: 'btn btn-primary',
      text: `第 ${currentTerm} 屆委員`
    }),
    createElement('a', {
      href: `/term/${currentTerm}/committees`,
      className: 'btn',
      text: `第 ${currentTerm} 屆委員會`
    }),
    createElement('a', {
      href: `/term/${currentTerm}/meetings`,
      className: 'btn',
      text: `第 ${currentTerm} 屆會議`
    }),
    createElement('a', {
      href: `/bills?term=${currentTerm}`,
      className: 'btn',
      text: `第 ${currentTerm} 屆議案`
    })
  ]);
  container.appendChild(quickActions);

  // Structured Terms Directory Table
  const tableContainer = createElement('div', { className: 'terms-table-container' });
  const table = createElement('table', { className: 'terms-table' });

  // Thead
  const thead = createElement('thead', {}, [
    createElement('tr', {}, [
      createElement('th', { style: 'width: 90px;', text: '屆次' }),
      createElement('th', { style: 'width: 130px;', text: '任期年代' }),
      createElement('th', { style: 'width: 110px;', text: '代表人數' }),
      createElement('th', { text: '簡介' }),
      createElement('th', { style: 'width: 190px; text-align: right;', text: '檢索' })
    ])
  ]);
  table.appendChild(thead);

  // Tbody
  const tbody = createElement('tbody');
  const sortedTerms = [...TERM_DATES].sort((a, b) => b.term - a.term);

  sortedTerms.forEach(t => {
    const tr = createElement('tr', { className: t.current ? 'is-current' : '' });

    // Term Cell
    const termCell = createElement('td', { className: 'term-name-cell' }, [
      createElement('span', { text: t.name }),
      t.current ? createElement('span', { className: 'tag tag-primary', style: 'margin-left: 6px;', text: '現任' }) : null,
      t.historical ? createElement('span', { className: 'tag tag-neutral', style: 'margin-left: 6px;', text: '歷史檔案' }) : null
    ]);

    // Years Cell
    const yearsCell = createElement('td', { className: 'term-years-cell', text: t.years });

    // Seats Cell
    const seatsCell = createElement('td', { className: 'term-seats-cell', text: `${t.seats.toLocaleString()} 席` });

    // Desc Cell
    const descCell = createElement('td', { className: 'term-desc-cell', text: t.description });

    // Action Cell
    const actionButtons = [
      createElement('a', {
        href: `/term/${t.term}`,
        className: t.current ? 'btn btn-primary btn-sm' : 'btn btn-sm',
        text: '名冊'
      })
    ];

    if (t.term >= 2) {
      actionButtons.push(
        createElement('a', {
          href: `/bills?term=${t.term}`,
          className: 'btn btn-sm',
          text: '議案'
        }),
        createElement('a', {
          href: `/term/${t.term}/meetings`,
          className: 'btn btn-sm',
          text: '會議'
        })
      );
    }

    const actionCell = createElement('td', { style: 'text-align: right; white-space: nowrap;' }, [
      createElement('div', { style: 'display: inline-flex; gap: 4px; justify-content: flex-end;' }, actionButtons)
    ]);

    tr.appendChild(termCell);
    tr.appendChild(yearsCell);
    tr.appendChild(seatsCell);
    tr.appendChild(descCell);
    tr.appendChild(actionCell);

    tbody.appendChild(tr);
  });

  table.appendChild(tbody);
  tableContainer.appendChild(table);
  container.appendChild(tableContainer);

  return container;
}
