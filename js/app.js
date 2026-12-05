import { Router } from './router.js';
import { showToast } from './components/toast.js';
import { api } from './api.js';
import { getCurrentTerm } from './constants.js';

document.addEventListener('DOMContentLoaded', () => {
  const appRoot = document.getElementById('app-root');
  const router = new Router(appRoot);
  router.init();

  // 背景非同步滾動探測最新屆次 (24小時內不重複探測)
  api.detectLatestTerm().then(latest => {
    const curNav = document.getElementById('nav-current-term');
    if (curNav) {
      curNav.textContent = `第 ${latest} 屆現任`;
      curNav.setAttribute('href', `/term/${latest}`);
    }
  }).catch(() => {});

  // 瀏覽器閒置時預先載入現任屆次立委名冊，讓點擊名冊與委員會瞬間開啟
  const schedulePrefetch = window.requestIdleCallback || ((cb) => setTimeout(cb, 800));
  schedulePrefetch(() => {
    api.getTermLegislators(getCurrentTerm()).catch(() => {});
  });

  // Dark Mode Toggle
  const themeToggleBtn = document.getElementById('theme-toggle');
  const savedTheme = localStorage.getItem('theme');
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const initialTheme = savedTheme || (prefersDark ? 'dark' : 'light');

  setTheme(initialTheme);

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || 'light';
      const next = current === 'dark' ? 'light' : 'dark';
      setTheme(next);
      localStorage.setItem('theme', next);
    });
  }

  function setTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    if (themeToggleBtn) {
      themeToggleBtn.textContent = t === 'dark' ? '深色模式' : '淺色模式';
      themeToggleBtn.setAttribute('title', t === 'dark' ? '切換為淺色檢索視圖' : '切換為深色檢索視圖');
    }
  }

  // Network Online/Offline status
  window.addEventListener('online', () => {
    showToast('網路連線已恢復正常', 'success');
  });

  window.addEventListener('offline', () => {
    showToast('網路連線中斷，將調用本機 IndexedDB 快取記錄', 'error', 6000);
  });
});
