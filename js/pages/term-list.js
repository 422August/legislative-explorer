// js/pages/term-list.js
import { api } from '../api.js';
import { getTermMeta, createElement, updatePageMeta, getShortPartyName, buildBreadcrumbJsonLd } from '../utils.js';
import { createLegislatorCard } from '../components/legislator-card.js';
import { createFilterBar } from '../components/filter-bar.js';
import { createSkeletonCards } from '../components/skeleton.js';
import { createPagination } from '../components/pagination.js';
import { showToast } from '../components/toast.js';

const PAGE_SIZE = 48; // Paginate for performance

export async function renderTermList({ term }) {
  const t = parseInt(term, 10);
  const meta = getTermMeta(t);

  const yearsLabel = meta.years ? `（${meta.years}）` : '';
  const initialTitle = `第${t}屆立法委員名單${yearsLabel}｜政黨選區與提案查詢`;
  const initialDesc = `完整收錄立法院第${t}屆${yearsLabel}立法委員名單。依政黨、選區快速篩選，查閱每位委員學經歷、委員會與法律提案紀錄。`;
  updatePageMeta({
    title: initialTitle,
    description: initialDesc,
    path: `/term/${t}`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        buildBreadcrumbJsonLd([
          { name: '首頁', path: '/' },
          { name: `第 ${t} 屆立法委員名單`, path: `/term/${t}` }
        ]),
        {
          '@type': 'CollectionPage',
          name: `${initialTitle}｜立委圖鑑`,
          description: initialDesc,
          url: `${window.location.origin}/term/${t}`
        }
      ]
    }
  });

  const container = createElement('div', { className: 'term-list-page' });

  // Breadcrumb
  const breadcrumb = createElement('nav', { className: 'breadcrumb', 'aria-label': '檢索路徑' }, [
    createElement('a', { href: '/', text: '歷屆索引' }),
    createElement('span', { className: 'breadcrumb-separator', text: '/' }),
    createElement('span', { text: meta.name })
  ]);
  container.appendChild(breadcrumb);

  // Page Header
  const header = createElement('div', { className: 'page-header' }, [
    createElement('div', { style: 'display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap;' }, [
      createElement('h1', { className: 'page-title', style: 'margin: 0;', text: `${meta.name} 立法委員名冊` }),
      meta.years ? createElement('span', { className: 'tag tag-primary', text: meta.years }) : null
    ].filter(Boolean))
  ]);
  container.appendChild(header);

  // Action links
  const subNavLinks = [
    createElement('a', {
      href: `/term/${t}/meetings`,
      className: 'btn btn-sm',
      text: '會議議事錄'
    })
  ];

  if (t !== 2 && t !== 3) {
    subNavLinks.push(
      createElement('a', {
        href: `/term/${t}/committees`,
        className: 'btn btn-sm',
        text: '委員會名冊'
      })
    );
  }

  if (t >= 2) {
    subNavLinks.push(
      createElement('a', {
        href: `/bills?term=${t}`,
        className: 'btn btn-primary btn-sm',
        text: '法律議案'
      })
    );
  }

  const subNav = createElement('div', { style: 'margin-bottom: var(--space-4); display: flex; gap: 8px; flex-wrap: wrap;' }, subNavLinks);
  container.appendChild(subNav);

  // Content Area
  const contentArea = createElement('div', { id: 'term-content' });
  contentArea.appendChild(createSkeletonCards(12));
  container.appendChild(contentArea);

  // Load Data
  try {
    const legislators = await api.getTermLegislators(t);
    const partyCounts = new Map();
    const seenNames = new Set();
    const uniqueNames = [];
    for (const l of legislators) {
      const p = getShortPartyName(l.party || '無黨籍');
      partyCounts.set(p, (partyCounts.get(p) || 0) + 1);
      if (l.name && !seenNames.has(l.name)) {
        seenNames.add(l.name);
        uniqueNames.push(l.name);
      }
    }
    const partySummary = Array.from(partyCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([p, c]) => `${p} ${c} 席`)
      .join('、');
    const enrichedTitle = `第${t}屆立法委員名單${yearsLabel}｜${legislators.length}席政黨選區與提案查詢`;
    const enrichedDesc = `完整收錄立法院第${t}屆${yearsLabel}${legislators.length}位立法委員名單${partySummary ? `（${partySummary}）` : ''}。依政黨、選區快速篩選，查閱每位委員學經歷、委員會與法律提案紀錄。`;
    updatePageMeta({
      title: enrichedTitle,
      description: enrichedDesc,
      path: `/term/${t}`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          buildBreadcrumbJsonLd([
            { name: '首頁', path: '/' },
            { name: `第 ${t} 屆立法委員名單`, path: `/term/${t}` }
          ]),
          {
            '@type': 'CollectionPage',
            name: `${enrichedTitle}｜立委圖鑑`,
            description: enrichedDesc,
            url: `${window.location.origin}/term/${t}`,
            mainEntity: {
              '@type': 'ItemList',
              numberOfItems: uniqueNames.length,
              itemListElement: uniqueNames.slice(0, 50).map((name, idx) => ({
                '@type': 'ListItem',
                position: idx + 1,
                name,
                url: `${window.location.origin}/term/${t}/legislator/${encodeURIComponent(name)}`
              }))
            }
          }
        ]
      }
    });
    renderContent(legislators, contentArea, t);
  } catch (err) {
    console.error(err);
    showToast(`載入第 ${t} 屆委員名冊失敗：${err.message}`, 'error');
    contentArea.innerHTML = '';
    contentArea.appendChild(createElement('div', { className: 'empty-state' }, [
      createElement('div', { className: 'empty-title', text: '資料載入發生錯誤' }),
      createElement('div', { className: 'empty-desc', text: err.message }),
      createElement('div', { style: 'margin-top: 12px;' }, [
        createElement('button', {
          className: 'btn btn-primary btn-sm',
          text: '重新整理',
          onclick: () => renderTermList({ term })
        })
      ])
    ]));
  }

  return container;
}

function renderContent(allLegislators, contentArea, term) {
  contentArea.innerHTML = '';

  const parties = Array.from(new Set(allLegislators.map(l => l.party).filter(Boolean))).sort();
  const areas = Array.from(new Set(allLegislators.map(l => l.areaName).filter(Boolean))).sort();

  let filteredList = [...allLegislators];
  let currentPage = 1;

  const gridContainer = createElement('div', { className: 'roster-grid' });
  const paginationContainer = createElement('div');

  function applyFilter(filterState) {
    filteredList = allLegislators.filter(leg => {
      if (filterState.party && leg.party !== filterState.party) return false;
      if (filterState.area && leg.areaName !== filterState.area) return false;
      if (filterState.query) {
        const q = filterState.query.toLowerCase();
        const matchName = leg.name.toLowerCase().includes(q) || leg.ename.toLowerCase().includes(q);
        const matchArea = (leg.areaName || '').toLowerCase().includes(q);
        const matchExp = (leg.experience || []).some(exp => exp.toLowerCase().includes(q));
        const matchNote = (leg.note || '').toLowerCase().includes(q);
        if (!matchName && !matchArea && !matchExp && !matchNote) return false;
      }
      return true;
    });

    if (filterState.sort === 'party') {
      filteredList.sort((a, b) => (a.party || '').localeCompare(b.party || '', 'zh-Hant'));
    } else if (filterState.sort === 'area') {
      filteredList.sort((a, b) => (a.areaName || '').localeCompare(b.areaName || '', 'zh-Hant'));
    } else {
      filteredList.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));
    }

    currentPage = 1;
    filterBar.updateCount(filteredList.length);
    renderPage();
  }

  function renderPage() {
    gridContainer.innerHTML = '';
    paginationContainer.innerHTML = '';

    if (filteredList.length === 0) {
      gridContainer.appendChild(createElement('div', {
        className: 'empty-state',
        style: 'grid-column: 1 / -1;'
      }, [
        createElement('div', { className: 'empty-title', text: '查無符合條件之立法委員紀錄' }),
        createElement('div', { className: 'empty-desc', text: '請調整或清除檢索詞及政黨、選區篩選條件後重試。' })
      ]));
      return;
    }

    const totalPages = Math.ceil(filteredList.length / PAGE_SIZE);
    const startIdx = (currentPage - 1) * PAGE_SIZE;
    const endIdx = startIdx + PAGE_SIZE;
    const pageItems = filteredList.slice(startIdx, endIdx);

    pageItems.forEach(leg => {
      gridContainer.appendChild(createLegislatorCard(leg));
    });

    const pag = createPagination({
      currentPage,
      totalPages,
      onPageChange: (newPage) => {
        currentPage = newPage;
        renderPage();
        window.scrollTo({ top: 120, behavior: 'auto' });
      }
    });

    if (pag) {
      paginationContainer.appendChild(pag);
    }
  }

  const filterBar = createFilterBar({
    parties,
    areas,
    totalCount: allLegislators.length,
    onFilterChange: applyFilter
  });

  contentArea.appendChild(filterBar.element);
  contentArea.appendChild(gridContainer);
  contentArea.appendChild(paginationContainer);

  renderPage();
}
