// js/pages/legislator-detail.js
import { api } from '../api.js';
import { getTermMeta, createElement, formatDate, updatePageMeta, createShareButtons, createLegislatorImg, getShortPartyName, normalizePhotoUrl, buildBreadcrumbJsonLd } from '../utils.js';
import { createTabs } from '../components/tabs.js';
import { openShareCardModal } from '../components/share-card.js';
import { createBillItem } from '../components/bill-item.js';
import { createMeetingItem } from '../components/meeting-item.js';
import { createSkeletonList } from '../components/skeleton.js';
import { createPagination } from '../components/pagination.js';
import { showToast } from '../components/toast.js';

export async function renderLegislatorDetail({ term, name }) {
  const t = parseInt(term, 10);
  const meta = getTermMeta(t);
  const legName = decodeURIComponent(name);

  const legPath = `/term/${t}/legislator/${encodeURIComponent(legName)}`;
  const initialDesc = `查詢中華民國立法院第${t}屆立法委員${legName}之政黨選區、學經歷、所屬委員會、法律提案、會議出席與質詢紀錄。`;
  updatePageMeta({
    title: `${legName}｜第${t}屆立法委員 提案・學經歷・委員會檔案`,
    description: initialDesc,
    path: legPath,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        buildBreadcrumbJsonLd([
          { name: '首頁', path: '/' },
          { name: `第 ${t} 屆立法委員`, path: `/term/${t}` },
          { name: legName, path: legPath }
        ]),
        {
          '@type': 'ProfilePage',
          name: `${legName}｜第${t}屆立法委員 提案・學經歷・委員會檔案`,
          url: `${window.location.origin}${legPath}`,
          mainEntity: {
            '@type': 'Person',
            name: legName,
            jobTitle: `中華民國立法院第 ${t} 屆立法委員`,
            description: initialDesc,
            url: `${window.location.origin}${legPath}`
          }
        }
      ]
    }
  });

  const container = createElement('div', { className: 'legislator-detail-page' });

  // Breadcrumb
  const breadcrumb = createElement('nav', { className: 'breadcrumb', 'aria-label': '檢索路徑' }, [
    createElement('a', { href: '/', text: '歷屆索引' }),
    createElement('span', { className: 'breadcrumb-separator', text: '/' }),
    createElement('a', { href: `/term/${t}`, text: `${meta.name}名冊` }),
    createElement('span', { className: 'breadcrumb-separator', text: '/' }),
    createElement('span', { text: legName })
  ]);
  container.appendChild(breadcrumb);

  // Loading skeleton (rendered immediately while fetching)
  const loadingHeader = createElement('div', { className: 'page-header', id: 'leg-loading-header' }, [
    createElement('h1', { className: 'page-title', text: legName }),
    createElement('p', { className: 'page-desc', text: `立法院第 ${t} 屆立法委員` })
  ]);
  container.appendChild(loadingHeader);
  const placeholder = createElement('div', { className: 'skeleton-card', style: 'height: 240px; margin-bottom: 20px;' });
  container.appendChild(placeholder);

  (async () => {
    try {
      const legislator = await api.getLegislatorDetail(t, legName);
      loadingHeader.remove();
      placeholder.remove();
      renderProfile(container, legislator, t);
    } catch (err) {
      console.error(err);
      loadingHeader.remove();
      placeholder.remove();
      showToast(`載入委員檔案失敗：${err.message}`, 'error');
      container.appendChild(createElement('div', { className: 'empty-state' }, [
        createElement('div', { className: 'empty-title', text: '查無該委員之基本資料檔案' }),
        createElement('div', { className: 'empty-desc', text: err.message }),
        createElement('div', { style: 'margin-top: 12px;' }, [
          createElement('a', { href: `/term/${t}`, className: 'btn btn-primary btn-sm', text: `返回 ${meta.name} 名冊` })
        ])
      ]));
    }
  })();

  return container;
}

function renderProfile(container, leg, term) {
  const fallbackImg = leg.sex === '女'
    ? '/static/images/placeholder-female.svg'
    : '/static/images/placeholder-male.svg';
  const party = leg.party || '無黨籍';
  const shortParty = getShortPartyName(party);
  const area = leg.areaName || (term === 1 ? '第一屆代表' : '全國不分區及僑居國外國民');
  const shortArea = area.includes('全國不分區')
    ? '不分區'
    : area.replace(/選舉區$/, '').replace(/第(\d+)選區/, '第$1選區');
  const legPath = `/term/${term}/legislator/${encodeURIComponent(leg.name)}`;
  const uniqueCommittees = Array.from(new Set(
    (Array.isArray(leg.committee) ? leg.committee : [])
      .map(c => String(c || '').replace(/^第\d+屆第\d+會期[：:\s]*/, '').replace(/[（(].*?[）)]/g, '').trim())
      .filter(Boolean)
  ));
  const topCommittees = uniqueCommittees.slice(0, 2).join('、');
  const bioHighlight = [...(leg.degree || []).slice(0, 1), ...(leg.experience || []).slice(0, 1)].join('；').slice(0, 40);

  function applyLegMeta(proposeTotal, cosignTotal) {
    const title = term === 1
      ? `${leg.name}｜${shortParty}・${shortArea} 第1屆立法委員學經歷檔案`
      : `${leg.name}｜${shortParty}・${shortArea} 第${term}屆立委提案與學經歷`;
    const rawDesc = (term >= 5 && typeof proposeTotal === 'number')
      ? `${leg.name}（${party}，${area}）第${term}屆立法委員完整檔案：主提案 ${proposeTotal} 件${typeof cosignTotal === 'number' ? `、連署 ${cosignTotal} 件` : ''}${topCommittees ? `，曾任${topCommittees}` : ''}。查詢學經歷、法律提案原文、會議出席與質詢紀錄。`
      : `${leg.name}（${party}，${area}）第${term}屆立法委員檔案${topCommittees ? `，所屬${topCommittees}` : ''}${bioHighlight ? `。學經歷：${bioHighlight}` : ''}。查詢完整委員資料、委員會與問政紀錄。`;
    const description = rawDesc.length > 140 ? `${rawDesc.slice(0, 139)}…` : rawDesc;
    const normalizedImg = normalizePhotoUrl(leg.picUrl);
    const canonicalUrl = `${window.location.origin}${legPath}`;

    updatePageMeta({
      title,
      description,
      path: legPath,
      image: leg.picUrl,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          buildBreadcrumbJsonLd([
            { name: '首頁', path: '/' },
            { name: `第 ${term} 屆立法委員`, path: `/term/${term}` },
            { name: leg.name, path: legPath }
          ]),
          {
            '@type': 'ProfilePage',
            name: `${title}｜立委圖鑑`,
            url: canonicalUrl,
            mainEntity: {
              '@type': 'Person',
              name: leg.name,
              ...(leg.ename ? { alternateName: leg.ename } : {}),
              jobTitle: `中華民國立法院第 ${term} 屆立法委員`,
              affiliation: { '@type': 'Organization', name: party },
              ...(normalizedImg ? { image: normalizedImg } : {}),
              ...(Array.isArray(leg.degree) && leg.degree.length > 0 ? { alumniOf: leg.degree.slice(0, 3) } : {}),
              description,
              url: canonicalUrl
            }
          }
        ]
      }
    });
  }

  applyLegMeta(null, null);

  // Semantic page header for SEO & accessibility
  container.appendChild(createElement('div', { className: 'page-header' }, [
    createElement('h1', { className: 'page-title', text: leg.name }),
    createElement('p', { className: 'page-desc', text: `立法院第 ${term} 屆立法委員｜${party}｜${area}` })
  ]));

  // Official Member Dossier Sheet
  const dossier = createElement('div', { className: 'dossier-sheet' });

  // Header Bar
  const headerBar = createElement('div', { className: 'dossier-header-bar' }, [
    createElement('span', { text: `立法院第 ${term} 屆立法委員檔案 ｜ 檔案登記名冊` }),
    createElement('span', { style: 'font-family: var(--font-family-mono);', text: `屆次號：TERM-${term} / 狀態：${leg.hasLeft ? '已離職' : '現任'}` })
  ]);
  dossier.appendChild(headerBar);

  // Main Content (Photo + Structured Data Table)
  const mainContent = createElement('div', { className: 'dossier-main-content' });

  // Photo Frame
  const photoFrame = createElement('div', { className: 'dossier-photo-frame' }, [
    createLegislatorImg({
      picUrl: leg.picUrl,
      sex: leg.sex,
      alt: `${leg.name} 委員存檔照片`,
      width: 400
    })
  ]);
  mainContent.appendChild(photoFrame);

  // Key-Value Table
  const table = createElement('table', { className: 'dossier-data-table' });
  const tbody = createElement('tbody');

  // Row 1: 姓名 & 英文姓名
  const row1 = createElement('tr', {}, [
    createElement('th', { text: '中文姓名' }),
    createElement('td', { style: 'font-weight: 700; font-size: 1.125rem;', text: leg.name }),
    createElement('th', { text: '外文姓名' }),
    createElement('td', { style: 'font-family: var(--font-family-mono);', text: leg.ename || '-' })
  ]);
  tbody.appendChild(row1);

  // Row 2: 屆別 & 性別
  const row2 = createElement('tr', {}, [
    createElement('th', { text: '所屬屆次' }),
    createElement('td', { text: `中華民國立法院第 ${term} 屆` }),
    createElement('th', { text: '性別' }),
    createElement('td', { text: leg.sex || '-' })
  ]);
  tbody.appendChild(row2);

  // Row 3: 黨籍 & 選區
  const row3 = createElement('tr', {}, [
    createElement('th', { text: '政黨別' }),
    createElement('td', { text: leg.party || '無黨籍' }),
    createElement('th', { text: '選區代表' }),
    createElement('td', { text: leg.areaName || (term === 1 ? '第一屆代表' : '全國不分區及僑居國外國民') })
  ]);
  tbody.appendChild(row3);

  // Row 4: 到職日 & 離職狀況
  const statusText = leg.hasLeft
    ? `已離職（生效日期：${formatDate(leg.leaveDate)} / 原因：${leg.leaveReason || '退職/遞補'}）`
    : '現任在職';

  const row4 = createElement('tr', {}, [
    createElement('th', { text: '到職日期' }),
    createElement('td', { style: 'font-family: var(--font-family-mono);', text: formatDate(leg.onboardDate) || (term === 1 ? '1948-05-08' : '-') }),
    createElement('th', { text: '在任狀態' }),
    createElement('td', { text: statusText })
  ]);
  tbody.appendChild(row4);

  // Row 5: 聯絡電話與服務處 (若有)
  if (leg.tel || leg.addr) {
    const row5 = createElement('tr', {}, [
      createElement('th', { text: '通訊處所' }),
      createElement('td', { colSpan: '3', text: `${leg.addr || ''}${leg.tel ? ` ｜ 電話：${leg.tel}` : ''}` })
    ]);
    tbody.appendChild(row5);
  }

  table.appendChild(tbody);
  mainContent.appendChild(table);
  dossier.appendChild(mainContent);

  // Education & Experience & Committee subpanels
  const subpanelsGrid = createElement('div', { className: 'dossier-sections-grid' });

  if (leg.degree && leg.degree.length > 0) {
    subpanelsGrid.appendChild(createElement('div', { className: 'dossier-subpanel' }, [
      createElement('div', { className: 'dossier-subpanel-title', text: '學歷背景 (Education)' }),
      createElement('ul', { className: 'dossier-list' }, leg.degree.map(d => createElement('li', { text: d })))
    ]));
  }

  if (leg.experience && leg.experience.length > 0) {
    subpanelsGrid.appendChild(createElement('div', { className: 'dossier-subpanel' }, [
      createElement('div', { className: 'dossier-subpanel-title', text: '經歷要目 (Experience)' }),
      createElement('ul', { className: 'dossier-list' }, leg.experience.map(e => createElement('li', { text: e })))
    ]));
  }

  if (leg.committee && leg.committee.length > 0) {
    subpanelsGrid.appendChild(createElement('div', { className: 'dossier-subpanel', style: 'grid-column: 1 / -1;' }, [
      createElement('div', { className: 'dossier-subpanel-title', text: '常設與特種委員會參與紀錄 (Committee Assignments)' }),
      createElement('ul', { className: 'dossier-list' }, leg.committee.map(c => createElement('li', { text: c })))
    ]));
  }

  if (subpanelsGrid.children.length > 0) {
    dossier.appendChild(subpanelsGrid);
  }

  container.appendChild(dossier);

  let cachedPropose = null;
  let cachedCosign = null;

  const openLegShareCard = () => {
    const area = leg.areaName || (term === 1 ? '第一屆代表' : '全國不分區及僑居國外國民');
    const committees = Array.isArray(leg.committee) && leg.committee.length > 0
      ? leg.committee[leg.committee.length - 1]
      : (typeof leg.committee === 'string' ? leg.committee : '');

    openShareCardModal(async () => {
      let proposeTotal = '-';
      let cosignTotal = '-';
      const highlights = [];
      let highlightsTitle = '近期主提案與連署紀錄';

      if (term === 1) {
        highlightsTitle = '學歷與經歷摘要';
        (leg.degree || []).slice(0, 2).forEach(d => highlights.push({ tag: '學歷', text: d }));
        (leg.experience || []).slice(0, 2).forEach(e => highlights.push({ tag: '經歷', text: e }));
      } else {
        const [propRes, cosignRes] = await Promise.allSettled([
          cachedPropose ? Promise.resolve(cachedPropose) : api.getLegislatorProposeBills(term, leg.name, 1, 3),
          cachedCosign ? Promise.resolve(cachedCosign) : api.getLegislatorCosignBills(term, leg.name, 1, 3)
        ]);
        if (propRes.status === 'fulfilled' && propRes.value) {
          cachedPropose = propRes.value;
          proposeTotal = `${propRes.value.total ?? 0} 案`;
          (propRes.value.bills || []).slice(0, 2).forEach(b => {
            highlights.push({ tag: '主提', text: b['議案名稱'] || b.billName || b['議案編號'] });
          });
        }
        if (cosignRes.status === 'fulfilled' && cosignRes.value) {
          cachedCosign = cosignRes.value;
          cosignTotal = `${cosignRes.value.total ?? 0} 案`;
          (cosignRes.value.bills || []).slice(0, 2).forEach(b => {
            highlights.push({ tag: '連署', text: b['議案名稱'] || b.billName || b['議案編號'] });
          });
        }
      }

      return {
        type: 'legislator',
        badge: `第 ${term} 屆立法委員 ｜ ${leg.party || '無黨籍'}`,
        title: leg.name,
        subtitle: leg.ename || `中華民國立法院第 ${term} 屆`,
        party: leg.party || '無黨籍',
        statusText: leg.hasLeft ? '已離職' : '現任在職',
        area,
        committee: committees || '立法院歷屆委員',
        imageUrl: leg.picUrl || fallbackImg,
        fileName: `第${term}屆-${leg.name}`,
        shareText: `${leg.name}（第 ${term} 屆立法委員｜${leg.party || '無黨籍'}）`,
        stats: term === 1
          ? [
              { label: '屆別', value: '第 1 屆' },
              { label: '代表任期', value: '1948–1993' }
            ]
          : [
              { label: '本屆主提案', value: proposeTotal },
              { label: '本屆連署案', value: cosignTotal },
              { label: '所屬屆別', value: `第 ${term} 屆` }
            ],
        highlightsTitle,
        highlights
      };
    });
  };

  // If Term 1: Provide share/citation actions and return
  if (term === 1) {
    const term1Actions = createElement('div', {
      style: 'margin-top: var(--space-4); display: flex; gap: 10px; flex-wrap: wrap; align-items: center;'
    }, createShareButtons({
      citationLabel: `〈${leg.name}（第 ${term} 屆立法委員）〉`,
      showToast,
      onOpenShareCard: openLegShareCard
    }));
    container.appendChild(term1Actions);
    return;
  }

  // Quick Action Buttons (Featured Share Button first for maximum visibility)
  const profileActions = createElement('div', {
    style: 'margin-top: var(--space-4); display: flex; gap: 10px; flex-wrap: wrap; align-items: center;'
  }, [
    ...createShareButtons({
      citationLabel: `〈${leg.name}（第 ${term} 屆立法委員）〉`,
      showToast,
      onOpenShareCard: openLegShareCard
    }),
    createElement('a', {
      href: `/bills?term=${term}&q=${encodeURIComponent(leg.name)}`,
      rel: 'nofollow',
      className: 'btn btn-primary btn-sm',
      text: `${leg.name} 相關議案`
    }),
    createElement('a', {
      href: `/bills?term=${term}`,
      className: 'btn btn-sm',
      text: `第 ${term} 屆議案`
    }),
    createElement('a', {
      href: `/term/${term}/meetings`,
      className: 'btn btn-sm',
      text: `第 ${term} 屆會議`
    })
  ]);
  container.appendChild(profileActions);

  // Register Tabs Section
  const tabsSection = createElement('div', { style: 'margin-top: var(--space-5);' });
  const tabsContent = createElement('div', { id: 'tab-content-area', style: 'min-height: 240px;' });

  const tabDefs = [
    { id: 'propose', label: '主提案紀錄', count: null },
    { id: 'cosign', label: '連署提案紀錄', count: null },
    { id: 'meets', label: '會議出席紀錄', count: null },
    { id: 'interpellations', label: '質詢與答復紀錄', count: null }
  ];

  let currentTab = 'propose';

  const tabs = createTabs({
    tabs: tabDefs,
    initialActive: currentTab,
    onTabChange: (newTab) => {
      currentTab = newTab;
      loadTabData(currentTab, 1);
    }
  });

  tabsSection.appendChild(tabs.element);
  tabsSection.appendChild(tabsContent);
  container.appendChild(tabsSection);

  async function loadTabData(tabId, page = 1) {
    tabsContent.innerHTML = '';
    tabsContent.appendChild(createSkeletonList(4));

    try {
      if (tabId === 'propose') {
        const data = await api.getLegislatorProposeBills(term, leg.name, page);
        if (page === 1) {
          cachedPropose = data;
          if (typeof data.total === 'number') {
            applyLegMeta(data.total, cachedCosign && typeof cachedCosign.total === 'number' ? cachedCosign.total : null);
          }
        }
        tabs.setCount('propose', data.total);
        renderBillsTab(data, page, 'propose');
      } else if (tabId === 'cosign') {
        const data = await api.getLegislatorCosignBills(term, leg.name, page);
        if (page === 1) {
          cachedCosign = data;
          if (cachedPropose && typeof cachedPropose.total === 'number' && typeof data.total === 'number') {
            applyLegMeta(cachedPropose.total, data.total);
          }
        }
        tabs.setCount('cosign', data.total);
        renderBillsTab(data, page, 'cosign');
      } else if (tabId === 'meets') {
        const data = await api.getLegislatorMeets(term, leg.name, page);
        tabs.setCount('meets', data.total);
        renderMeetsTab(data, page);
      } else if (tabId === 'interpellations') {
        const data = await api.getLegislatorInterpellations(term, leg.name, page);
        tabs.setCount('interpellations', data.total);
        renderInterpellationsTab(data, page);
      }
    } catch (err) {
      console.error(err);
      tabsContent.innerHTML = '';
      tabsContent.appendChild(createElement('div', { className: 'empty-state' }, [
        createElement('div', { className: 'empty-title', text: '檢索問政紀錄時發生錯誤' }),
        createElement('div', { className: 'empty-desc', text: err.message })
      ]));
    }
  }

  function renderBillsTab(data, page, type) {
    tabsContent.innerHTML = '';
    const bills = data.bills || [];

    if (bills.length === 0) {
      tabsContent.appendChild(createElement('div', { className: 'empty-state' }, [
        createElement('div', { className: 'empty-title', text: type === 'propose' ? '無主提案紀錄' : '無連署提案紀錄' }),
        createElement('div', { className: 'empty-desc', text: '立法院開放資料庫中未查得該委員於本屆次之提案登記紀錄。' })
      ]));
      return;
    }

    // Tab Header with search shortcut
    const tabHeader = createElement('div', {
      style: 'display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-3); flex-wrap: wrap; gap: 8px;'
    }, [
      createElement('span', {
        style: 'font-size: 0.8125rem; color: var(--color-text-secondary);',
        text: `共列出 ${data.total || bills.length} 筆${type === 'propose' ? '主提案' : '連署提案'}紀錄`
      }),
      createElement('a', {
        href: `/bills?term=${term}&q=${encodeURIComponent(leg.name)}`,
        rel: 'nofollow',
        className: 'btn btn-sm',
        text: `搜尋 ${leg.name} 議案 →`
      })
    ]);
    tabsContent.appendChild(tabHeader);

    const list = createElement('div', {});
    bills.forEach(b => list.appendChild(createBillItem(b, term)));
    tabsContent.appendChild(list);

    const totalPages = data.total_page || Math.ceil((data.total || 0) / (data.limit || 15));
    const pag = createPagination({
      currentPage: page,
      totalPages,
      onPageChange: (newPage) => loadTabData(type, newPage)
    });
    if (pag) tabsContent.appendChild(pag);
  }

  function renderMeetsTab(data, page) {
    tabsContent.innerHTML = '';
    const meets = data.meets || [];

    if (meets.length === 0) {
      tabsContent.appendChild(createElement('div', { className: 'empty-state' }, [
        createElement('div', { className: 'empty-title', text: '無會議出席紀錄' }),
        createElement('div', { className: 'empty-desc', text: '未查得該委員於本屆次之會議簽到出席資料。' })
      ]));
      return;
    }

    const list = createElement('div', {});
    meets.forEach(m => list.appendChild(createMeetingItem(m)));
    tabsContent.appendChild(list);

    const totalPages = data.total_page || Math.ceil((data.total || 0) / (data.limit || 15));
    const pag = createPagination({
      currentPage: page,
      totalPages,
      onPageChange: (newPage) => loadTabData('meets', newPage)
    });
    if (pag) tabsContent.appendChild(pag);
  }

  function renderInterpellationsTab(data, page) {
    tabsContent.innerHTML = '';
    const items = data.interpellations || [];

    if (items.length === 0) {
      tabsContent.appendChild(createElement('div', { className: 'empty-state' }, [
        createElement('div', { className: 'empty-title', text: '無質詢與行政院答復紀錄' }),
        createElement('div', { className: 'empty-desc', text: '未查得該委員於本屆次提出之口頭或書面質詢案件。' })
      ]));
      return;
    }

    const list = createElement('div', {});
    items.forEach(item => {
      const card = createElement('div', {
        style: 'background-color: var(--color-bg-card); border: 1px solid var(--color-border); padding: 12px 14px; margin-bottom: 8px;'
      }, [
        createElement('div', {
          style: 'display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 4px;'
        }, [
          createElement('div', { style: 'font-weight: 700; font-size: 0.9375rem;', text: item['事由'] || item['標題'] || '委員質詢案' }),
          createElement('span', {
            style: 'font-family: var(--font-family-mono); font-size: 0.75rem; color: var(--color-text-secondary); white-space: nowrap;',
            text: formatDate(item['質詢日期'] || item['日期'])
          })
        ]),
        createElement('div', {
          style: 'font-size: 0.75rem; color: var(--color-text-muted); margin-bottom: 6px;',
          text: `屆次：第 ${item['屆'] || term} 屆 ｜ 會期：第 ${item['會期'] || '-'} 會期 ｜ 質詢類別：${item['質詢種類'] || '一般質詢'}`
        }),
        item['答復內容'] ? createElement('div', {
          style: 'font-size: 0.8125rem; color: var(--color-text-secondary); line-height: 1.5; background-color: var(--color-bg-subtle); padding: 6px 10px; border-left: 2px solid var(--color-border-dark);',
          text: item['答復內容'].slice(0, 300) + '...'
        }) : null
      ]);
      list.appendChild(card);
    });
    tabsContent.appendChild(list);

    const totalPages = data.total_page || Math.ceil((data.total || 0) / (data.limit || 15));
    const pag = createPagination({
      currentPage: page,
      totalPages,
      onPageChange: (newPage) => loadTabData('interpellations', newPage)
    });
    if (pag) tabsContent.appendChild(pag);
  }

  // Initial load
  loadTabData('propose', 1);
}
