/**
 * Application Bootstrap — Agribank Customer Lookup Portal
 * Coordinates config loading, remote GAS branding sync, tab navigation & toast alerts.
 */

import { initAdminView } from './admin-view.js';
import { fetchRemoteBrandingConfig } from './api.js';
import {
  applyBrandingToDOM,
  getConfig,
  loadInitialConfig,
  mergeRemoteBranding,
} from './config.js';
import { escapeHtml } from './formatters.js';
import { initLookupView } from './lookup-view.js';

function createToastManager() {
  const region = document.getElementById('toastRegion');

  return function notify(message, type = 'info') {
    if (!region) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type === 'success' ? 'toast--success' : type === 'error' ? 'toast--error' : ''}`;
    toast.setAttribute('role', 'status');

    const icon =
      type === 'success'
        ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`
        : type === 'error'
          ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`
          : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;

    toast.innerHTML = `${icon}<span>${escapeHtml(message)}</span>`;
    region.appendChild(toast);

    window.setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 200ms ease';
      window.setTimeout(() => toast.remove(), 220);
    }, 3600);
  };
}

async function bootstrap() {
  const notify = createToastManager();

  // 1. Load static site-config.json + local overrides and apply branding immediately
  const cfg = await loadInitialConfig();
  applyBrandingToDOM(cfg);

  // 2. Initialize Lookup & Admin views
  const lookupView = initLookupView();
  const adminView = initAdminView({
    notify,
    onConfigUpdated: () => {
      lookupView.refreshState();
    },
  });

  // 3. Top-level Tab Routing (Tra cứu | Quản trị viên)
  const tabLookup = document.getElementById('tabLookup');
  const tabAdmin = document.getElementById('tabAdmin');
  const panelLookup = document.getElementById('panelLookup');
  const panelAdmin = document.getElementById('panelAdmin');
  const brandHomeLink = document.getElementById('brandHomeLink');

  function switchMainTab(target, updateHash = true) {
    const isAdmin = target === 'admin';
    tabLookup.setAttribute('aria-selected', String(!isAdmin));
    tabAdmin.setAttribute('aria-selected', String(isAdmin));
    panelLookup.hidden = isAdmin;
    panelAdmin.hidden = !isAdmin;

    if (updateHash) {
      const nextHash = isAdmin ? '#quan-tri' : '#tra-cuu';
      if (window.location.hash !== nextHash) {
        history.replaceState(null, '', nextHash);
      }
    }

    if (isAdmin) {
      adminView.onEnterTab();
    } else {
      lookupView.refreshState();
    }
  }

  tabLookup.addEventListener('click', () => switchMainTab('lookup'));
  tabAdmin.addEventListener('click', () => switchMainTab('admin'));
  brandHomeLink.addEventListener('click', (e) => {
    e.preventDefault();
    switchMainTab('lookup');
    lookupView.focusInput();
  });

  // Keyboard navigation for main tablist (ArrowLeft / ArrowRight)
  [tabLookup, tabAdmin].forEach((tab) => {
    tab.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const next = tab === tabLookup ? tabAdmin : tabLookup;
        next.focus();
        next.click();
      }
    });
  });

  // Respect URL hash on load (#quan-tri or #admin)
  const initialHash = window.location.hash.toLowerCase();
  if (initialHash === '#quan-tri' || initialHash === '#admin') {
    switchMainTab('admin', false);
  } else {
    switchMainTab('lookup', false);
  }

  // 4. Sync remote branding from Google Apps Script in background (if GAS mode is configured)
  if (getConfig().dataSource.mode === 'gas' && getConfig().dataSource.gasUrl) {
    const remoteBranding = await fetchRemoteBrandingConfig();
    if (remoteBranding) {
      const merged = mergeRemoteBranding(remoteBranding);
      applyBrandingToDOM(merged);
    }
  }
}

document.addEventListener('DOMContentLoaded', bootstrap);
