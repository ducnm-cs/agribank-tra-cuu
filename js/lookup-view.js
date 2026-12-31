/**
 * Customer Lookup View Controller
 * Minimalist, high-clarity financial lookup UX with forgiving input,
 * multi-disbursement aggregation, accessible feedback, and print sheet support.
 */

import { lookupByCustomerCode } from './api.js';
import { getConfig } from './config.js';
import {
  escapeHtml,
  formatDateVN,
  formatVND,
  normalizeCustomerCode,
  summarizeCustomerLoans,
} from './formatters.js';

function statusBadgeIcon(level) {
  if (level === 'danger') {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`;
  }
  if (level === 'warning') {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`;
  }
  if (level === 'ok') {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`;
  }
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;
}

export function initLookupView() {
  const panelEl = document.getElementById('panelLookup');
  const formEl = document.getElementById('lookupForm');
  const inputEl = document.getElementById('customerCodeInput');
  const clearBtn = document.getElementById('clearLookupBtn');
  const submitBtn = document.getElementById('lookupSubmitBtn');
  const errorEl = document.getElementById('lookupError');
  const resultRegion = document.getElementById('lookupResultRegion');
  const demoBar = document.getElementById('demoQuickBar');

  function syncDemoBarVisibility() {
    const mode = getConfig().dataSource.mode;
    if (demoBar) {
      demoBar.hidden = mode !== 'demo';
    }
  }

  function showInlineError(message) {
    errorEl.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg><span>${escapeHtml(message)}</span>`;
    errorEl.hidden = false;
    inputEl.classList.add('form-input--error');
    inputEl.setAttribute('aria-invalid', 'true');
  }

  function clearInlineError() {
    errorEl.hidden = true;
    errorEl.innerHTML = '';
    inputEl.classList.remove('form-input--error');
    inputEl.setAttribute('aria-invalid', 'false');
  }

  function resetToEmptyState() {
    resultRegion.hidden = true;
    resultRegion.innerHTML = '';
    panelEl.classList.add('lookup-stage--centered');
  }

  function renderLoading() {
    panelEl.classList.remove('lookup-stage--centered');
    resultRegion.hidden = false;
    resultRegion.innerHTML = `
      <div class="skeleton-card" aria-busy="true" aria-label="Đang tra cứu thông tin khách hàng">
        <div class="skeleton-line" style="width: 35%; height: 14px;"></div>
        <div class="skeleton-line" style="width: 62%; height: 24px;"></div>
        <div class="skeleton-line" style="width: 88%; height: 14px;"></div>
        <div class="skeleton-line" style="width: 100%; height: 64px; margin-top: 8px;"></div>
      </div>
    `;
  }

  function renderNotFound(queriedCode) {
    const hotline = getConfig().branding.hotline || '1900 55 88 18';
    panelEl.classList.remove('lookup-stage--centered');
    resultRegion.hidden = false;
    resultRegion.innerHTML = `
      <div class="status-banner status-banner--warning" role="alert">
        <svg class="status-banner__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7"/>
          <path d="m20 20-3.5-3.5"/>
        </svg>
        <div>
          <h2 class="status-banner__title">Không tìm thấy thông tin cho mã "${escapeHtml(queriedCode)}"</h2>
          <p class="status-banner__desc">
            Vui lòng kiểm tra lại Mã khách hàng trên hợp đồng tín dụng hoặc giấy báo nợ. Nếu cần hỗ trợ, vui lòng gọi tổng đài <strong>${escapeHtml(hotline)}</strong>.
          </p>
        </div>
      </div>
    `;
  }

  function renderError(errorMessage) {
    panelEl.classList.remove('lookup-stage--centered');
    resultRegion.hidden = false;
    resultRegion.innerHTML = `
      <div class="status-banner status-banner--error" role="alert">
        <svg class="status-banner__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10"/>
          <line x1="12" y1="8" x2="12" y2="12"/>
          <line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
        <div>
          <h2 class="status-banner__title">Không thể tra cứu dữ liệu</h2>
          <p class="status-banner__desc">${escapeHtml(errorMessage)}</p>
          <div style="margin-top: 12px;">
            <button type="button" class="btn btn--secondary btn--sm" id="retryLookupBtn">Thử lại</button>
          </div>
        </div>
      </div>
    `;

    const retryBtn = document.getElementById('retryLookupBtn');
    if (retryBtn) {
      retryBtn.addEventListener('click', () => executeLookup(inputEl.value));
    }
  }

  function renderResults(records) {
    const summary = summarizeCustomerLoans(records);
    if (!summary) {
      renderNotFound(inputEl.value);
      return;
    }

    const nowFormatted = new Intl.DateTimeFormat('vi-VN', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date());

    const accountsLabel =
      summary.soTaiKhoanList.length > 0 ? summary.soTaiKhoanList.join(', ') : '—';

    const loansHtml = summary.loans
      .map((loan, index) => {
        const dueGocClass =
          loan.status.level === 'danger' && loan.status.detail.includes('gốc')
            ? 'field-item__value--due-danger'
            : loan.status.level === 'warning' && loan.status.detail.includes('gốc')
              ? 'field-item__value--due-warning'
              : '';

        const dueLaiClass =
          loan.status.level === 'danger' && loan.status.detail.includes('lãi')
            ? 'field-item__value--due-danger'
            : loan.status.level === 'warning' && loan.status.detail.includes('lãi')
              ? 'field-item__value--due-warning'
              : '';

        return `
          <article class="loan-card">
            <div class="loan-card__header">
              <div class="loan-card__code-group">
                <span class="loan-card__code">
                  <span style="color: var(--color-muted-foreground); font-weight: 500;">Khoản #${index + 1} •</span>
                  <span class="mono">${escapeHtml(loan.maGiaiNgan || 'Chưa có mã giải ngân')}</span>
                </span>
                <span class="loan-card__account">
                  STK: <strong class="mono">${escapeHtml(loan.soTaiKhoan || '—')}</strong>
                </span>
              </div>
              <span class="status-badge status-badge--${loan.status.level}" title="${escapeHtml(loan.status.detail)}">
                ${statusBadgeIcon(loan.status.level)}
                <span>${escapeHtml(loan.status.label)}</span>
              </span>
            </div>

            <div class="loan-card__body">
              <div class="field-item">
                <span class="field-item__label">Dư nợ hiện tại</span>
                <span class="field-item__value field-item__value--amount tabular-nums">${escapeHtml(formatVND(loan.duNo))}</span>
              </div>

              <div class="field-item">
                <span class="field-item__label">Lãi dự kiến</span>
                <span class="field-item__value field-item__value--interest tabular-nums">${escapeHtml(formatVND(loan.laiDuKien))}</span>
              </div>

              <div class="field-item">
                <span class="field-item__label">Ngày giải ngân</span>
                <span class="field-item__value tabular-nums">${escapeHtml(formatDateVN(loan.ngayGiaiNgan))}</span>
              </div>

              <div class="field-item">
                <span class="field-item__label">Ngày lãi cuối</span>
                <span class="field-item__value tabular-nums">${escapeHtml(formatDateVN(loan.ngayLaiCuoi))}</span>
              </div>

              <div class="field-item">
                <span class="field-item__label">Ngày đến hạn gốc</span>
                <span class="field-item__value tabular-nums ${dueGocClass}">${escapeHtml(formatDateVN(loan.ngayDenHanGoc))}</span>
              </div>

              <div class="field-item">
                <span class="field-item__label">Ngày đến hạn lãi</span>
                <span class="field-item__value tabular-nums ${dueLaiClass}">${escapeHtml(formatDateVN(loan.ngayDenHanLai))}</span>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    panelEl.classList.remove('lookup-stage--centered');
    resultRegion.hidden = false;
    resultRegion.innerHTML = `
      <div class="print-only" style="margin-bottom: 14px; font-size: 10pt; color: #334155;">
        <strong>PHIẾU THÔNG TIN TRA CỨU KHÁCH HÀNG</strong> — Thời điểm in: ${escapeHtml(nowFormatted)}
      </div>

      <section class="result-card" aria-label="Thông tin tổng quan khách hàng">
        <div class="result-card__head">
          <div>
            <div class="customer-id-badge">
              <span>MÃ KH:</span>
              <span>${escapeHtml(summary.maKhachHang)}</span>
            </div>
            <h2 class="customer-name">${escapeHtml(summary.hoTen)}</h2>
            <div class="customer-meta-row">
              <span class="customer-meta-item">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <rect x="2" y="5" width="20" height="14" rx="2"/>
                  <line x1="2" y1="10" x2="22" y2="10"/>
                </svg>
                <span>Số tài khoản: <strong class="mono">${escapeHtml(accountsLabel)}</strong></span>
              </span>
              <span class="customer-meta-item">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                  <circle cx="12" cy="10" r="3"/>
                </svg>
                <span>${escapeHtml(summary.diaChi)}</span>
              </span>
            </div>
          </div>

          <div class="result-actions no-print">
            <button type="button" class="btn btn--secondary btn--sm" id="printResultBtn">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="6 9 6 2 18 2 18 9"/>
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/>
                <rect x="6" y="14" width="12" height="8"/>
              </svg>
              <span>In phiếu</span>
            </button>
            <button type="button" class="btn btn--ghost btn--sm" id="newLookupBtn">
              <span>Tra cứu mã khác</span>
            </button>
          </div>
        </div>

        <div class="kpi-grid">
          <div class="kpi-card">
            <span class="kpi-card__label">Tổng dư nợ gốc</span>
            <span class="kpi-card__value kpi-card__value--primary tabular-nums">${escapeHtml(formatVND(summary.totalDuNo))}</span>
            <span class="kpi-card__sub">Tổng hợp ${summary.loanCount} mã giải ngân</span>
          </div>

          <div class="kpi-card">
            <span class="kpi-card__label">Tổng lãi dự kiến</span>
            <span class="kpi-card__value tabular-nums">${escapeHtml(formatVND(summary.totalLaiDuKien))}</span>
            <span class="kpi-card__sub">Lãi tạm tính đến kỳ hạn</span>
          </div>

          <div class="kpi-card">
            <span class="kpi-card__label">Tổng dư nợ + lãi</span>
            <span class="kpi-card__value tabular-nums">${escapeHtml(formatVND(summary.totalObligation))}</span>
            <span class="kpi-card__sub">Nghĩa vụ tạm tính</span>
          </div>

          <div class="kpi-card">
            <span class="kpi-card__label">Trạng thái kỳ hạn</span>
            <div style="margin-top: 4px;">
              <span class="status-badge status-badge--${summary.overallStatus.level}">
                ${statusBadgeIcon(summary.overallStatus.level)}
                <span>${escapeHtml(summary.overallStatus.label)}</span>
              </span>
            </div>
            <span class="kpi-card__sub" style="margin-top: 4px;">${escapeHtml(summary.overallStatus.detail || 'Theo lịch trả nợ')}</span>
          </div>
        </div>
      </section>

      <div class="section-heading-row">
        <h3 class="section-heading">
          <span>Chi tiết khoản giải ngân</span>
          <span class="count-pill">${summary.loanCount}</span>
        </h3>
        <span class="form-hint">Cập nhật lúc ${escapeHtml(nowFormatted)}</span>
      </div>

      <div class="loan-list">
        ${loansHtml}
      </div>
    `;

    const printBtn = document.getElementById('printResultBtn');
    if (printBtn) {
      printBtn.addEventListener('click', () => window.print());
    }

    const newLookupBtn = document.getElementById('newLookupBtn');
    if (newLookupBtn) {
      newLookupBtn.addEventListener('click', () => {
        inputEl.value = '';
        clearBtn.hidden = true;
        clearInlineError();
        resetToEmptyState();
        inputEl.focus();
      });
    }
  }

  async function executeLookup(rawValue) {
    clearInlineError();
    const normalized = normalizeCustomerCode(rawValue);
    if (!normalized) {
      showInlineError('Vui lòng nhập Mã khách hàng trước khi tra cứu.');
      inputEl.focus();
      return;
    }

    submitBtn.disabled = true;
    renderLoading();

    try {
      const { records } = await lookupByCustomerCode(normalized);
      if (!records || records.length === 0) {
        renderNotFound(normalized);
      } else {
        renderResults(records);
      }
    } catch (err) {
      renderError(err.message || 'Đã xảy ra lỗi trong quá trình tra cứu.');
    } finally {
      submitBtn.disabled = false;
    }
  }

  // ---- Event Listeners ----
  inputEl.addEventListener('input', () => {
    clearBtn.hidden = inputEl.value.trim().length === 0;
    if (!errorEl.hidden) clearInlineError();
  });

  clearBtn.addEventListener('click', () => {
    inputEl.value = '';
    clearBtn.hidden = true;
    clearInlineError();
    resetToEmptyState();
    inputEl.focus();
  });

  formEl.addEventListener('submit', (e) => {
    e.preventDefault();
    executeLookup(inputEl.value);
  });

  // Sample Demo Chips
  if (demoBar) {
    demoBar.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-demo-code]');
      if (!chip) return;
      const code = chip.getAttribute('data-demo-code');
      inputEl.value = code;
      clearBtn.hidden = false;
      executeLookup(code);
    });
  }

  syncDemoBarVisibility();

  return {
    refreshState: syncDemoBarVisibility,
    focusInput: () => inputEl.focus(),
  };
}
