import { createElement, extractCommitteeMembers, updatePageMeta, buildBreadcrumbJsonLd } from '../utils.js';
import { api } from '../api.js';
import { TERM_DATES, COMMITTEES_CURRENT, COMMITTEES_SPECIAL, COMMITTEES_HISTORICAL, getCurrentTerm } from '../constants.js';
import { navigateTo } from '../router.js';

export async function renderCommitteeList({ term } = {}) {
  const currentTerm = parseInt(term, 10) || getCurrentTerm();
  const commPath = `/term/${currentTerm}/committees`;
  const commTitle = `第${currentTerm}屆立法院委員會名單｜常設與特種委員會召委與法案查詢`;
  const commDesc = `查詢立法院第${currentTerm}屆8大常設委員會（內政、外交國防、經濟、財政、教育文化、交通、司法法制、社福衛環）與特種委員會成員名單、召集委員及審查議案。`;
  updatePageMeta({
    title: commTitle,
    description: commDesc,
    path: commPath,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        buildBreadcrumbJsonLd([
          { name: '首頁', path: '/' },
          { name: `第 ${currentTerm} 屆立法委員`, path: `/term/${currentTerm}` },
          { name: '委員會名單', path: commPath }
        ]),
        {
          '@type': 'CollectionPage',
          name: `${commTitle}｜立委圖鑑`,
          description: commDesc,
          url: `${window.location.origin}${commPath}`
        }
      ]
    }
  });
  const root = createElement('div', { className: 'committee-page' });

  // 1. 麵包屑導覽
  const breadcrumb = createElement('nav', { className: 'breadcrumb', 'aria-label': '路徑導覽' }, [
    createElement('a', { href: '/' }, '歷屆索引'),
    createElement('span', { className: 'breadcrumb-separator' }, '/'),
    createElement('a', { href: `/term/${currentTerm}` }, `第 ${currentTerm} 屆名冊`),
    createElement('span', { className: 'breadcrumb-separator' }, '/'),
    createElement('span', { className: 'breadcrumb-current' }, '委員會')
  ]);
  root.appendChild(breadcrumb);

  // 2. 標題與屆次切換
  const header = createElement('div', { className: 'committee-overview-header' }, [
    createElement('div', {}, [
      createElement('h1', { style: 'font-size: var(--font-size-xl); font-weight: 700; margin: 0;' },
        `第 ${currentTerm} 屆委員會名冊`
      )
    ]),
    createElement('div', { style: 'display: flex; gap: 8px; align-items: center;' }, [
      createElement('select', {
        className: 'query-select',
        'aria-label': '選擇屆次',
        onchange: (e) => {
          navigateTo(`/term/${e.target.value}/committees`);
        }
      }, TERM_DATES.map(t => {
        const opt = createElement('option', { value: t.term }, `第 ${t.term} 屆 (${t.years})`);
        if (t.term === currentTerm) opt.selected = true;
        return opt;
      }))
    ])
  ]);
  root.appendChild(header);

  // 3. 處理第 2、3 屆無委員會資料的狀態
  if (currentTerm === 2 || currentTerm === 3) {
    root.appendChild(createElement('div', { className: 'empty-state' }, [
      createElement('div', { className: 'empty-title' }, `第 ${currentTerm} 屆無委員會分配資料`),
      createElement('div', { style: 'margin-top: 12px;' }, [
        createElement('a', { href: `/term/${currentTerm}`, className: 'btn btn-sm' }, `返回第 ${currentTerm} 屆委員名冊`)
      ])
    ]));
    return root;
  }

  // 4. 取得該屆全體立委名單以反向統計成員
  let legislators = [];
  try {
    legislators = await api.getTermLegislators(currentTerm);
  } catch (err) {
    console.warn('[CommitteeList] Failed to load term legislators:', err);
  }

  // 決定使用現行制 (第 7–11 屆) 或舊制 (第 1–6 屆)
  const isPostReform = currentTerm >= 7;
  const standingCommittees = isPostReform
    ? COMMITTEES_CURRENT
    : (currentTerm === 1 ? getTerm1Committees(legislators) : COMMITTEES_HISTORICAL.concat(COMMITTEES_CURRENT.filter(c => [15, 19, 20, 22, 23].includes(c.id))));

  // 5. 渲染常設委員會
  root.appendChild(createElement('div', { className: 'committee-section-title' }, [
    createElement('span', {}, isPostReform ? '常設委員會' : '常設／歷史審查委員會'),
    createElement('span', { className: 'committee-section-count' }, `共 ${standingCommittees.length} 個委員會`)
  ]));

  const standingGrid = createElement('div', { className: 'committee-grid' });
  for (const comm of standingCommittees) {
    const card = renderCommitteeCard(comm, currentTerm, legislators);
    standingGrid.appendChild(card);
  }
  root.appendChild(standingGrid);

  // 6. 渲染特種委員會 (若非第1屆)
  if (currentTerm > 1) {
    root.appendChild(createElement('div', { className: 'committee-section-title', style: 'margin-top: var(--space-6);' }, [
      createElement('span', {}, '特種委員會'),
      createElement('span', { className: 'committee-section-count' }, `共 ${COMMITTEES_SPECIAL.length} 個委員會`)
    ]));

    const specialGrid = createElement('div', { className: 'committee-grid' });
    for (const comm of COMMITTEES_SPECIAL) {
      const card = renderCommitteeCard(comm, currentTerm, legislators);
      specialGrid.appendChild(card);
    }
    root.appendChild(specialGrid);
  }

  return root;
}

// 產生單一委員會卡片
function renderCommitteeCard(comm, term, legislators) {
  // 從立委名單中萃取本會成員
  const members = extractCommitteeMembers(legislators, comm.name);
  const memberCount = members.length;
  const convenors = members.filter(m => m.isConvenor).map(m => m.legislator.name);

  const card = createElement('a', {
    href: `/term/${term}/committee/${encodeURIComponent(comm.name)}`,
    className: 'committee-card'
  });

  // Card Header
  card.appendChild(createElement('div', { className: 'committee-card-header' }, [
    createElement('span', { className: 'tag', style: 'font-size: 10px;' }, comm.category === 'special' ? '特種委員會' : '常設委員會'),
    createElement('span', { className: 'committee-card-code' }, `CODE: ${comm.id || '—'}`)
  ]));

  // Card Body
  const body = createElement('div', { className: 'committee-card-body' }, [
    createElement('div', { className: 'committee-card-name' }, comm.name),
    createElement('div', { className: 'committee-card-meta' }, [
      createElement('span', {}, `參與委員：${memberCount > 0 ? `${memberCount} 人` : '無登載紀錄'}`)
    ])
  ]);

  if (convenors.length > 0) {
    body.appendChild(createElement('div', { className: 'committee-card-convenors' },
      `曾任召委：${convenors.slice(0, 3).join('、')}${convenors.length > 3 ? '等' : ''}`
    ));
  }

  if (comm.desc) {
    body.appendChild(createElement('div', { className: 'committee-card-desc' }, comm.desc));
  }

  card.appendChild(body);

  // Card Footer
  card.appendChild(createElement('div', { className: 'committee-card-footer' }, '查看 →'));

  return card;
}

// 動態自第 1 屆名冊中提取不重複的歷史委員會
function getTerm1Committees(legislators) {
  const commMap = new Map();
  for (const leg of legislators) {
    if (Array.isArray(leg.committee)) {
      for (const cStr of leg.committee) {
        const clean = cStr.replace(/^第\d+屆第\d+會期/, '').replace(/\(.*?\)/, '').trim();
        if (clean && clean.includes('委員會') && !commMap.has(clean)) {
          commMap.set(clean, {
            id: 'T1',
            name: clean,
            category: 'standing',
            desc: `第 1 屆歷史委員會（${clean}）`
          });
        }
      }
    }
  }
  return Array.from(commMap.values());
}
