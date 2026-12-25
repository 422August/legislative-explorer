import { renderHome } from './pages/home.js';
import { renderTermList } from './pages/term-list.js';
import { renderLegislatorDetail } from './pages/legislator-detail.js';
import { renderBillDetail } from './pages/bill-detail.js';
import { renderBillSearch } from './pages/bill-search.js';
import { renderMeetingList } from './pages/meeting-list.js';
import { renderAbout } from './pages/about.js';
import { renderCommitteeList } from './pages/committee-list.js';
import { renderCommitteeDetail } from './pages/committee-detail.js';
import { getCurrentTerm } from './constants.js';

const routes = [
  {
    pattern: /^\/term\/(\d+)\/committee\/(.+)$/,
    handler: (matches) => renderCommitteeDetail({ term: matches[1], committeeKey: matches[2] })
  },
  {
    pattern: /^\/term\/(\d+)\/committees\/?$/,
    handler: (matches) => renderCommitteeList({ term: matches[1] })
  },
  {
    pattern: /^\/committees\/?$/,
    handler: () => renderCommitteeList({ term: getCurrentTerm() })
  },
  {
    pattern: /^\/current\/?$/,
    handler: () => renderTermList({ term: getCurrentTerm() })
  },
  {
    pattern: /^\/term\/(\d+)\/legislator\/(.+)$/,
    handler: (matches) => renderLegislatorDetail({ term: matches[1], name: matches[2] })
  },
  {
    pattern: /^\/term\/(\d+)\/bill\/(.+)$/,
    handler: (matches) => renderBillDetail({ term: matches[1], billNo: matches[2] })
  },
  {
    pattern: /^\/bill\/(.+)$/,
    handler: (matches) => renderBillDetail({ term: getCurrentTerm(), billNo: matches[1] })
  },
  {
    pattern: /^\/bills\/?(?:\?(.*))?$/,
    handler: (matches) => renderBillSearch({ searchParams: matches[1] || '' })
  },
  {
    pattern: /^\/term\/(\d+)\/meetings\/?$/,
    handler: (matches) => renderMeetingList({ term: matches[1] })
  },
  {
    pattern: /^\/term\/(\d+)\/?$/,
    handler: (matches) => renderTermList({ term: matches[1] })
  },
  {
    pattern: /^\/about\/?$/,
    handler: () => renderAbout()
  },
  {
    pattern: /^\/?$/,
    handler: () => renderHome()
  }
];

export function navigateTo(path) {
  const target = path.startsWith('/') ? path : `/${path}`;
  if (window.location.pathname + window.location.search !== target) {
    history.pushState(null, '', target);
  }
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export class Router {
  constructor(rootElement) {
    this.root = rootElement;
    this.currentCleanUp = null;
    window.addEventListener('popstate', () => this.handleRoute());
    window.addEventListener('hashchange', () => this.handleRoute());

    // Intercept internal link clicks for SPA navigation with crawlable clean URLs
    document.addEventListener('click', (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = e.target.closest('a[href]');
      if (!anchor) return;
      if (anchor.hasAttribute('download') || (anchor.target && anchor.target !== '_self')) return;

      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('http://') || href.startsWith('https://') || href.startsWith('mailto:')) return;

      if (href.startsWith('#/')) {
        e.preventDefault();
        navigateTo(href.slice(1));
        return;
      }

      if (href.startsWith('/')) {
        e.preventDefault();
        navigateTo(href);
      }
    });
  }

  async handleRoute() {
    // Migrate legacy #/ hash URLs to clean path URLs
    if (window.location.hash && window.location.hash.startsWith('#/')) {
      const cleanFromHash = window.location.hash.slice(1);
      history.replaceState(null, '', cleanFromHash);
    }

    const currentPath = (window.location.pathname || '/') + (window.location.search || '');

    let matched = false;
    for (const route of routes) {
      const match = currentPath.match(route.pattern);
      if (match) {
        matched = true;
        this.renderView(route.handler(match));
        break;
      }
    }

    this.updateActiveNav(currentPath);

    if (!matched) {
      history.replaceState(null, '', '/');
      this.renderView(renderHome());
      this.updateActiveNav('/');
    }

    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  updateActiveNav(currentPath) {
    const navLinks = document.querySelectorAll('.header-nav .nav-link');
    const curTerm = getCurrentTerm();
    const pathname = currentPath.split('?')[0];

    // 動態同步導航列「現任國會」與「委員會」連結
    const curNav = document.getElementById('nav-current-term');
    if (curNav) {
      curNav.textContent = `第 ${curTerm} 屆現任`;
      curNav.setAttribute('href', `/term/${curTerm}`);
    }
    const commNav = document.getElementById('nav-committees');
    if (commNav) {
      commNav.setAttribute('href', `/term/${curTerm}/committees`);
    }

    navLinks.forEach(link => {
      const href = link.getAttribute('href');
      if (href === '/' && (pathname === '/' || pathname === '')) {
        link.classList.add('active');
      } else if (href === '/bills' && pathname.startsWith('/bills')) {
        link.classList.add('active');
      } else if (href === `/term/${curTerm}` && (pathname === `/term/${curTerm}` || pathname === `/term/${curTerm}/` || pathname === '/current')) {
        link.classList.add('active');
      } else if (href && href.includes('/committees') && pathname.includes('/committees')) {
        link.classList.add('active');
      } else if (href === '/about' && pathname === '/about') {
        link.classList.add('active');
      } else {
        link.classList.remove('active');
      }
    });
  }

  async renderView(viewPromise) {
    if (this.currentCleanUp && typeof this.currentCleanUp === 'function') {
      try {
        this.currentCleanUp();
      } catch (err) {
        console.error('[Router] Cleanup error:', err);
      }
      this.currentCleanUp = null;
    }

    this.root.innerHTML = '';
    const spinner = document.createElement('div');
    spinner.className = 'empty-state';
    spinner.innerHTML = '<div class="skeleton skeleton-text" style="width: 120px; margin: 0 auto 10px; height: 14px;"></div><p style="font-size: 0.8125rem; color: var(--color-text-secondary);">正在檢索國會資料庫...</p>';
    this.root.appendChild(spinner);

    try {
      const view = await viewPromise;
      this.root.innerHTML = '';
      if (view instanceof Node) {
        if (typeof view.__cleanup === 'function') {
          this.currentCleanUp = view.__cleanup;
        }
        this.root.appendChild(view);
      }
    } catch (err) {
      console.error('[Router] Route rendering error:', err);
      this.root.innerHTML = `
        <div class="empty-state">
          <div class="empty-title">檢索頁面載入失敗</div>
          <div class="empty-desc">${err.message || '連線逾時或查無資料'}</div>
          <div style="margin-top: 12px;">
            <a href="/" class="btn btn-primary btn-sm">返回索引目錄</a>
          </div>
        </div>
      `;
    }
  }

  init() {
    this.handleRoute();
  }
}
