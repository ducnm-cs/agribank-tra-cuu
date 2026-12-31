/**
 * Admin Portal View Controller
 * Features:
 *  - Secure passcode gate (verified server-side in GAS mode, local PIN in Demo/Sheet mode)
 *  - Customer Records CRUD (search, add, edit, delete, CSV export)
 *  - Live Branding Editor (Logo upload/URL, Banner toggle/upload/URL/height/caption, Red theme swatches, Texts)
 *  - Data Source Connection Manager (GAS / Public Sheet / Demo) + Connection Tester + site-config.json export
 */

import {
  adminDeleteRecord,
  adminListRecords,
  adminSaveRecord,
  clearPublicSheetCache,
  resetDemoRecords,
  syncBrandingToGas,
  testDataSourceConnection,
  verifyAdminPin,
} from './api.js';
import {
  applyBrandingToDOM,
  buildExportableSiteConfig,
  clearAdminSession,
  COLOR_PRESETS,
  compressImageFile,
  DEFAULT_CONFIG,
  getAdminSession,
  getConfig,
  saveConfigLocally,
  setAdminSession,
  setLocalAdminPin,
} from './config.js';
import {
  escapeHtml,
  formatDateVN,
  formatVND,
  getDueStatus,
  recordsToCSV,
  toInputDate,
} from './formatters.js';

function triggerDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function initAdminView({ notify, onConfigUpdated }) {
  // Auth elements
  const authView = document.getElementById('adminAuthView');
  const workspaceEl = document.getElementById('adminWorkspace');
  const loginForm = document.getElementById('adminLoginForm');
  const pinInput = document.getElementById('adminPinInput');
  const loginError = document.getElementById('adminLoginError');
  const loginBtn = document.getElementById('adminLoginBtn');
  const demoPinHint = document.getElementById('adminDemoPinHint');
  const logoutBtn = document.getElementById('adminLogoutBtn');
  const modeIndicator = document.getElementById('adminModeIndicator');
  const exportConfigTopBtn = document.getElementById('adminExportConfigTopBtn');

  // Sub-tabs
  const subtabs = [
    { btn: document.getElementById('subtabData'), panel: document.getElementById('subpanelData') },
    { btn: document.getElementById('subtabBranding'), panel: document.getElementById('subpanelBranding') },
    { btn: document.getElementById('subtabConnection'), panel: document.getElementById('subpanelConnection') },
  ];

  // Data Management elements
  const readonlyBanner = document.getElementById('adminSheetReadonlyBanner');
  const searchInput = document.getElementById('adminSearchInput');
  const addRecordBtn = document.getElementById('adminAddRecordBtn');
  const refreshBtn = document.getElementById('adminRefreshBtn');
  const exportCsvBtn = document.getElementById('adminExportCsvBtn');
  const resetDemoBtn = document.getElementById('adminResetDemoBtn');
  const tableSummary = document.getElementById('adminTableSummary');
  const recordsTbody = document.getElementById('adminRecordsTbody');

  // Record Modal elements
  const modalBackdrop = document.getElementById('recordModal');
  const modalTitle = document.getElementById('recordModalTitle');
  const closeModalBtn = document.getElementById('closeRecordModalBtn');
  const cancelModalBtn = document.getElementById('cancelRecordModalBtn');
  const recordForm = document.getElementById('recordForm');
  const recordFormError = document.getElementById('recordFormError');
  const saveRecordBtn = document.getElementById('saveRecordBtn');

  // Branding elements
  const brandingForm = document.getElementById('brandingForm');
  const previewLogoImg = document.getElementById('previewLogoImg');
  const logoFileInput = document.getElementById('logoFileInput');
  const resetLogoBtn = document.getElementById('resetLogoBtn');
  const cfgLogoUrl = document.getElementById('cfgLogoUrl');

  const cfgBannerEnabled = document.getElementById('cfgBannerEnabled');
  const previewBannerImg = document.getElementById('previewBannerImg');
  const previewBannerPlaceholder = document.getElementById('previewBannerPlaceholder');
  const bannerFileInput = document.getElementById('bannerFileInput');
  const clearBannerBtn = document.getElementById('clearBannerBtn');
  const cfgBannerUrl = document.getElementById('cfgBannerUrl');
  const cfgBannerHeight = document.getElementById('cfgBannerHeight');
  const cfgBannerTitle = document.getElementById('cfgBannerTitle');
  const cfgBannerSubtitle = document.getElementById('cfgBannerSubtitle');

  const colorSwatchRow = document.getElementById('colorSwatchRow');
  const cfgSystemTitle = document.getElementById('cfgSystemTitle');
  const cfgBranchName = document.getElementById('cfgBranchName');
  const cfgLookupTitle = document.getElementById('cfgLookupTitle');
  const cfgLookupSubtitle = document.getElementById('cfgLookupSubtitle');
  const cfgHotline = document.getElementById('cfgHotline');
  const cfgFooterNote = document.getElementById('cfgFooterNote');
  const saveBrandingBtn = document.getElementById('saveBrandingBtn');
  const downloadSiteConfigBtn = document.getElementById('downloadSiteConfigBtn');

  // Connection elements
  const modeOptionEls = Array.from(document.querySelectorAll('.mode-option'));
  const gasConfigFields = document.getElementById('gasConfigFields');
  const sheetConfigFields = document.getElementById('sheetConfigFields');
  const cfgGasUrl = document.getElementById('cfgGasUrl');
  const cfgSheetUrl = document.getElementById('cfgSheetUrl');
  const cfgSheetName = document.getElementById('cfgSheetName');
  const testConnectionBtn = document.getElementById('testConnectionBtn');
  const connectionForm = document.getElementById('connectionForm');
  const connectionStatusMsg = document.getElementById('connectionStatusMsg');
  const changePinForm = document.getElementById('changePinForm');
  const newLocalPinInput = document.getElementById('newLocalPinInput');

  // Internal state
  let currentRecords = [];
  let canWriteRecords = true;
  let selectedPrimaryColor = getConfig().branding.primaryColor;
  let selectedMode = getConfig().dataSource.mode;

  function activePin() {
    return getAdminSession()?.pin || '';
  }

  function updateModeIndicator() {
    const mode = getConfig().dataSource.mode;
    const labels = {
      demo: 'Nguồn dữ liệu: Dữ liệu mẫu (Demo lưu cục bộ)',
      gas: 'Nguồn dữ liệu: Google Apps Script (Đồng bộ thời gian thực)',
      sheet: 'Nguồn dữ liệu: Link Google Sheets công khai (Chỉ đọc)',
    };
    modeIndicator.textContent = labels[mode] || labels.demo;
    demoPinHint.hidden = mode === 'gas';
    resetDemoBtn.hidden = mode !== 'demo';
  }

  // ---- Sub-tab Switching ----
  function activateSubtab(index) {
    subtabs.forEach((item, i) => {
      const active = i === index;
      item.btn.setAttribute('aria-selected', String(active));
      item.panel.hidden = !active;
    });
  }

  subtabs.forEach((item, index) => {
    item.btn.addEventListener('click', () => activateSubtab(index));
  });

  // ---- Auth Flow ----
  function renderAuthState() {
    updateModeIndicator();
    const session = getAdminSession();
    if (session?.unlocked) {
      authView.hidden = true;
      workspaceEl.hidden = false;
      populateBrandingForm();
      populateConnectionForm();
      loadAdminTableData();
    } else {
      authView.hidden = false;
      workspaceEl.hidden = true;
      pinInput.value = '';
      loginError.hidden = true;
    }
  }

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.hidden = true;
    loginBtn.disabled = true;

    try {
      const pin = pinInput.value.trim();
      await verifyAdminPin(pin);
      setAdminSession(pin);
      notify('Đăng nhập quản trị thành công.', 'success');
      renderAuthState();
    } catch (err) {
      loginError.textContent = err.message || 'Đăng nhập thất bại.';
      loginError.hidden = false;
      pinInput.focus();
    } finally {
      loginBtn.disabled = false;
    }
  });

  logoutBtn.addEventListener('click', () => {
    clearAdminSession();
    notify('Đã đăng xuất khỏi phiên quản trị.');
    renderAuthState();
  });

  // ---- Data Table Management ----
  function renderRecordsTable() {
    const query = (searchInput.value || '').trim().toLowerCase();
    const filtered = query
      ? currentRecords.filter((rec) =>
          [rec.maKhachHang, rec.hoTen, rec.soTaiKhoan, rec.maGiaiNgan, rec.diaChi]
            .join(' ')
            .toLowerCase()
            .includes(query)
        )
      : currentRecords;

    const uniqueCustomers = new Set(currentRecords.map((r) => r.maKhachHang)).size;
    const totalBalance = currentRecords.reduce((acc, r) => acc + (Number(r.duNo) || 0), 0);

    tableSummary.textContent = `Hiển thị ${filtered.length}/${currentRecords.length} mã giải ngân • ${uniqueCustomers} khách hàng • Tổng dư nợ: ${formatVND(totalBalance)}`;

    readonlyBanner.hidden = canWriteRecords;
    addRecordBtn.hidden = !canWriteRecords;

    if (filtered.length === 0) {
      recordsTbody.innerHTML = `
        <tr>
          <td colspan="9" style="text-align: center; padding: 28px; color: var(--color-muted-foreground);">
            ${query ? 'Không tìm thấy bản ghi nào khớp với từ khóa.' : 'Chưa có dữ liệu khách hàng nào.'}
          </td>
        </tr>
      `;
      return;
    }

    recordsTbody.innerHTML = filtered
      .map((rec, idx) => {
        const status = getDueStatus(rec.ngayDenHanGoc, rec.ngayDenHanLai);
        const recKey = escapeHtml(rec.id || `${rec.maKhachHang}_${rec.maGiaiNgan}_${idx}`);
        const actionsHtml = canWriteRecords
          ? `
            <button type="button" class="btn btn--ghost btn--sm" data-action="edit" data-idx="${idx}">Sửa</button>
            <button type="button" class="btn btn--ghost btn--sm" style="color: var(--color-danger);" data-action="delete" data-idx="${idx}">Xóa</button>
          `
          : `<span class="form-hint">Chỉ đọc</span>`;

        return `
          <tr data-record-key="${recKey}">
            <td class="mono" style="font-weight: 600; color: var(--color-primary);">${escapeHtml(rec.maKhachHang)}</td>
            <td style="font-weight: 500;">${escapeHtml(rec.hoTen)}</td>
            <td class="mono">${escapeHtml(rec.soTaiKhoan || '—')}</td>
            <td class="mono">${escapeHtml(rec.maGiaiNgan || '—')}</td>
            <td class="col-num" style="font-weight: 600;">${escapeHtml(formatVND(rec.duNo))}</td>
            <td class="col-num">${escapeHtml(formatVND(rec.laiDuKien))}</td>
            <td class="tabular-nums" style="white-space: nowrap; font-size: 0.8125rem;">
              <div>Gốc: ${escapeHtml(formatDateVN(rec.ngayDenHanGoc))}</div>
              <div style="color: var(--color-muted-foreground);">Lãi: ${escapeHtml(formatDateVN(rec.ngayDenHanLai))}</div>
            </td>
            <td>
              <span class="status-badge status-badge--${status.level}">${escapeHtml(status.label)}</span>
            </td>
            <td class="col-actions">${actionsHtml}</td>
          </tr>
        `;
      })
      .join('');

    // Store filtered reference for action buttons
    recordsTbody._filteredList = filtered;
  }

  async function loadAdminTableData(forceRefresh = false) {
    recordsTbody.innerHTML = `
      <tr>
        <td colspan="9" style="text-align: center; padding: 28px; color: var(--color-muted-foreground);">
          Đang tải danh sách khách hàng...
        </td>
      </tr>
    `;

    try {
      const res = await adminListRecords(activePin(), forceRefresh);
      currentRecords = res.records;
      canWriteRecords = res.canWrite;
      renderRecordsTable();
    } catch (err) {
      recordsTbody.innerHTML = `
        <tr>
          <td colspan="9" style="text-align: center; padding: 28px; color: var(--color-danger);">
            ${escapeHtml(err.message || 'Không thể tải danh sách khách hàng.')}
          </td>
        </tr>
      `;
    }
  }

  searchInput.addEventListener('input', renderRecordsTable);

  refreshBtn.addEventListener('click', () => {
    clearPublicSheetCache();
    loadAdminTableData(true);
    notify('Đã làm mới dữ liệu.');
  });

  exportCsvBtn.addEventListener('click', () => {
    if (currentRecords.length === 0) {
      notify('Không có dữ liệu để xuất.', 'error');
      return;
    }
    const csv = recordsToCSV(currentRecords);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerDownload(`agribank-khach-hang-${stamp}.csv`, csv, 'text/csv;charset=utf-8');
    notify('Đã xuất tệp CSV danh sách khách hàng.', 'success');
  });

  resetDemoBtn.addEventListener('click', () => {
    if (!window.confirm('Khôi phục lại 5 bản ghi dữ liệu mẫu ban đầu?')) return;
    resetDemoRecords();
    loadAdminTableData(true);
    notify('Đã khôi phục dữ liệu mẫu ban đầu.', 'success');
  });

  // ---- Modal CRUD ----
  function openRecordModal(record = null) {
    recordFormError.hidden = true;
    modalTitle.textContent = record ? 'Chỉnh sửa thông tin khoản vay' : 'Thêm thông tin khách hàng';

    document.getElementById('recId').value = record?.id || '';
    document.getElementById('recRowNumber').value = record?.rowNumber || '';
    document.getElementById('recMaKhachHang').value = record?.maKhachHang || '';
    document.getElementById('recHoTen').value = record?.hoTen || '';
    document.getElementById('recSoTaiKhoan').value = record?.soTaiKhoan || '';
    document.getElementById('recMaGiaiNgan').value = record?.maGiaiNgan || '';
    document.getElementById('recDuNo').value = record ? String(record.duNo ?? '') : '';
    document.getElementById('recLaiDuKien').value = record ? String(record.laiDuKien ?? '') : '';
    document.getElementById('recNgayGiaiNgan').value = toInputDate(record?.ngayGiaiNgan);
    document.getElementById('recNgayLaiCuoi').value = toInputDate(record?.ngayLaiCuoi);
    document.getElementById('recNgayDenHanGoc').value = toInputDate(record?.ngayDenHanGoc);
    document.getElementById('recNgayDenHanLai').value = toInputDate(record?.ngayDenHanLai);
    document.getElementById('recDiaChi').value = record?.diaChi || '';

    modalBackdrop.hidden = false;
    document.getElementById('recMaKhachHang').focus();
  }

  function closeRecordModal() {
    modalBackdrop.hidden = true;
  }

  addRecordBtn.addEventListener('click', () => openRecordModal(null));
  closeModalBtn.addEventListener('click', closeRecordModal);
  cancelModalBtn.addEventListener('click', closeRecordModal);

  modalBackdrop.addEventListener('click', (e) => {
    if (e.target === modalBackdrop) closeRecordModal();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modalBackdrop.hidden) {
      closeRecordModal();
    }
  });

  recordsTbody.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.getAttribute('data-action');
    const idx = Number(btn.getAttribute('data-idx'));
    const list = recordsTbody._filteredList || [];
    const rec = list[idx];
    if (!rec) return;

    if (action === 'edit') {
      openRecordModal(rec);
    } else if (action === 'delete') {
      const ok = window.confirm(
        `Xác nhận xóa bản ghi khách hàng ${rec.maKhachHang} — Mã giải ngân ${rec.maGiaiNgan}?`
      );
      if (!ok) return;

      btn.disabled = true;
      try {
        await adminDeleteRecord(rec, activePin());
        notify('Đã xóa bản ghi thành công.', 'success');
        await loadAdminTableData(true);
      } catch (err) {
        notify(err.message || 'Không thể xóa bản ghi.', 'error');
      } finally {
        btn.disabled = false;
      }
    }
  });

  recordForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    recordFormError.hidden = true;

    const payload = {
      id: document.getElementById('recId').value.trim(),
      rowNumber: document.getElementById('recRowNumber').value ? Number(document.getElementById('recRowNumber').value) : null,
      maKhachHang: document.getElementById('recMaKhachHang').value.trim(),
      hoTen: document.getElementById('recHoTen').value.trim(),
      soTaiKhoan: document.getElementById('recSoTaiKhoan').value.trim(),
      maGiaiNgan: document.getElementById('recMaGiaiNgan').value.trim(),
      duNo: document.getElementById('recDuNo').value.trim(),
      laiDuKien: document.getElementById('recLaiDuKien').value.trim(),
      ngayGiaiNgan: document.getElementById('recNgayGiaiNgan').value,
      ngayLaiCuoi: document.getElementById('recNgayLaiCuoi').value,
      ngayDenHanGoc: document.getElementById('recNgayDenHanGoc').value,
      ngayDenHanLai: document.getElementById('recNgayDenHanLai').value,
      diaChi: document.getElementById('recDiaChi').value.trim(),
    };

    if (!payload.maKhachHang || !payload.hoTen || !payload.maGiaiNgan) {
      recordFormError.textContent = 'Vui lòng điền đầy đủ các trường bắt buộc: Mã khách hàng, Họ tên và Mã giải ngân.';
      recordFormError.hidden = false;
      return;
    }

    saveRecordBtn.disabled = true;
    try {
      await adminSaveRecord(payload, activePin());
      closeRecordModal();
      notify('Đã lưu thông tin khách hàng thành công.', 'success');
      await loadAdminTableData(true);
    } catch (err) {
      recordFormError.textContent = err.message || 'Không thể lưu bản ghi.';
      recordFormError.hidden = false;
    } finally {
      saveRecordBtn.disabled = false;
    }
  });

  // ---- Branding & Logo / Banner Editor ----
  function renderColorSwatches() {
    colorSwatchRow.innerHTML = COLOR_PRESETS.map((preset) => {
      const isActive = preset.primary.toLowerCase() === (selectedPrimaryColor || '').toLowerCase();
      return `
        <button
          type="button"
          class="color-swatch ${isActive ? 'color-swatch--active' : ''}"
          style="background-color: ${preset.primary};"
          data-color="${preset.primary}"
          title="${escapeHtml(preset.name)}"
          aria-label="${escapeHtml(preset.name)}"
          aria-pressed="${isActive}"
        ></button>
      `;
    }).join('');
  }

  colorSwatchRow.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-color]');
    if (!btn) return;
    selectedPrimaryColor = btn.getAttribute('data-color');
    renderColorSwatches();
    // Instant visual preview
    const draft = structuredClone(getConfig());
    draft.branding.primaryColor = selectedPrimaryColor;
    applyBrandingToDOM(draft);
  });

  function updateBannerPreview(url) {
    const clean = (url || '').trim();
    if (clean) {
      previewBannerImg.src = clean;
      previewBannerImg.hidden = false;
      previewBannerPlaceholder.hidden = true;
    } else {
      previewBannerImg.hidden = true;
      previewBannerImg.src = '';
      previewBannerPlaceholder.hidden = false;
    }
  }

  function populateBrandingForm() {
    const b = getConfig().branding;
    selectedPrimaryColor = b.primaryColor || DEFAULT_CONFIG.branding.primaryColor;
    renderColorSwatches();

    cfgLogoUrl.value = b.logoUrl || DEFAULT_CONFIG.branding.logoUrl;
    previewLogoImg.src = cfgLogoUrl.value;

    cfgBannerEnabled.checked = Boolean(b.bannerEnabled);
    cfgBannerUrl.value = b.bannerUrl || '';
    cfgBannerHeight.value = b.bannerHeight || 'standard';
    cfgBannerTitle.value = b.bannerTitle || '';
    cfgBannerSubtitle.value = b.bannerSubtitle || '';
    updateBannerPreview(cfgBannerUrl.value);

    cfgSystemTitle.value = b.systemTitle || '';
    cfgBranchName.value = b.branchName || '';
    cfgLookupTitle.value = b.lookupTitle || '';
    cfgLookupSubtitle.value = b.lookupSubtitle || '';
    cfgHotline.value = b.hotline || '';
    cfgFooterNote.value = b.footerNote || '';
  }

  cfgLogoUrl.addEventListener('input', () => {
    const val = cfgLogoUrl.value.trim();
    previewLogoImg.src = val || DEFAULT_CONFIG.branding.logoUrl;
  });

  logoFileInput.addEventListener('change', async () => {
    const file = logoFileInput.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, {
        maxWidth: 420,
        maxHeight: 120,
        quality: 0.9,
        preferPng: true,
      });
      cfgLogoUrl.value = dataUrl;
      previewLogoImg.src = dataUrl;
      notify('Đã tải ảnh logo. Nhấn "Lưu giao diện" để áp dụng.', 'success');
    } catch (err) {
      notify(err.message || 'Không thể xử lý ảnh logo.', 'error');
    } finally {
      logoFileInput.value = '';
    }
  });

  resetLogoBtn.addEventListener('click', () => {
    cfgLogoUrl.value = DEFAULT_CONFIG.branding.logoUrl;
    previewLogoImg.src = DEFAULT_CONFIG.branding.logoUrl;
  });

  cfgBannerUrl.addEventListener('input', () => updateBannerPreview(cfgBannerUrl.value));

  bannerFileInput.addEventListener('change', async () => {
    const file = bannerFileInput.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, {
        maxWidth: 1280,
        maxHeight: 360,
        quality: 0.78,
        preferPng: false,
      });
      cfgBannerUrl.value = dataUrl;
      cfgBannerEnabled.checked = true;
      updateBannerPreview(dataUrl);
      notify('Đã tải ảnh banner. Nhấn "Lưu giao diện" để áp dụng.', 'success');
    } catch (err) {
      notify(err.message || 'Không thể xử lý ảnh banner.', 'error');
    } finally {
      bannerFileInput.value = '';
    }
  });

  clearBannerBtn.addEventListener('click', () => {
    cfgBannerUrl.value = '';
    updateBannerPreview('');
  });

  brandingForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    saveBrandingBtn.disabled = true;

    const current = getConfig();
    const nextBranding = {
      ...current.branding,
      logoUrl: cfgLogoUrl.value.trim() || DEFAULT_CONFIG.branding.logoUrl,
      bannerEnabled: cfgBannerEnabled.checked,
      bannerUrl: cfgBannerUrl.value.trim(),
      bannerHeight: cfgBannerHeight.value,
      bannerTitle: cfgBannerTitle.value.trim(),
      bannerSubtitle: cfgBannerSubtitle.value.trim(),
      primaryColor: selectedPrimaryColor,
      systemTitle: cfgSystemTitle.value.trim() || DEFAULT_CONFIG.branding.systemTitle,
      branchName: cfgBranchName.value.trim() || DEFAULT_CONFIG.branding.branchName,
      lookupTitle: cfgLookupTitle.value.trim() || DEFAULT_CONFIG.branding.lookupTitle,
      lookupSubtitle: cfgLookupSubtitle.value.trim() || DEFAULT_CONFIG.branding.lookupSubtitle,
      hotline: cfgHotline.value.trim(),
      footerNote: cfgFooterNote.value.trim() || DEFAULT_CONFIG.branding.footerNote,
    };

    try {
      const saved = saveConfigLocally({
        ...current,
        branding: nextBranding,
      });
      applyBrandingToDOM(saved);
      onConfigUpdated?.();

      const syncRes = await syncBrandingToGas(nextBranding, activePin());
      if (syncRes.syncedRemote) {
        notify('Đã lưu giao diện và đồng bộ lên Google Sheets thành công!', 'success');
      } else {
        notify('Đã lưu giao diện thành công!', 'success');
      }
    } catch (err) {
      notify(err.message || 'Không thể lưu giao diện.', 'error');
    } finally {
      saveBrandingBtn.disabled = false;
    }
  });

  function handleDownloadSiteConfig() {
    const json = buildExportableSiteConfig(getConfig());
    triggerDownload('site-config.json', json, 'application/json;charset=utf-8');
    notify('Đã tải file site-config.json. Hãy thay thế file này trên GitHub Pages để áp dụng cho mọi người dùng.', 'success');
  }

  downloadSiteConfigBtn.addEventListener('click', handleDownloadSiteConfig);
  exportConfigTopBtn.addEventListener('click', handleDownloadSiteConfig);

  // ---- Data Source Connection ----
  function syncModeCardsUI() {
    modeOptionEls.forEach((el) => {
      const active = el.getAttribute('data-mode') === selectedMode;
      el.classList.toggle('mode-option--active', active);
      el.setAttribute('aria-checked', String(active));
    });
    gasConfigFields.hidden = selectedMode !== 'gas';
    sheetConfigFields.hidden = selectedMode !== 'sheet';
  }

  modeOptionEls.forEach((el) => {
    const selectThis = () => {
      selectedMode = el.getAttribute('data-mode');
      syncModeCardsUI();
      connectionStatusMsg.textContent = '';
    };
    el.addEventListener('click', selectThis);
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectThis();
      }
    });
  });

  function populateConnectionForm() {
    const ds = getConfig().dataSource;
    selectedMode = ds.mode || 'demo';
    cfgGasUrl.value = ds.gasUrl || '';
    cfgSheetUrl.value = ds.sheetUrl || '';
    cfgSheetName.value = ds.sheetName || '';
    connectionStatusMsg.textContent = '';
    syncModeCardsUI();
  }

  testConnectionBtn.addEventListener('click', async () => {
    testConnectionBtn.disabled = true;
    connectionStatusMsg.style.color = 'var(--color-muted-foreground)';
    connectionStatusMsg.textContent = 'Đang kiểm tra kết nối...';

    try {
      const res = await testDataSourceConnection({
        mode: selectedMode,
        gasUrl: cfgGasUrl.value.trim(),
        sheetUrl: cfgSheetUrl.value.trim(),
        sheetName: cfgSheetName.value.trim(),
      });
      connectionStatusMsg.style.color = 'var(--color-success)';
      connectionStatusMsg.textContent = res.message;
      notify('Kiểm tra kết nối thành công!', 'success');
    } catch (err) {
      connectionStatusMsg.style.color = 'var(--color-danger)';
      connectionStatusMsg.textContent = err.message || 'Kết nối thất bại.';
      notify(err.message || 'Kết nối thất bại.', 'error');
    } finally {
      testConnectionBtn.disabled = false;
    }
  });

  connectionForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const current = getConfig();
    const nextDataSource = {
      mode: selectedMode,
      gasUrl: cfgGasUrl.value.trim(),
      sheetUrl: cfgSheetUrl.value.trim(),
      sheetName: cfgSheetName.value.trim(),
    };

    try {
      saveConfigLocally({
        ...current,
        dataSource: nextDataSource,
      });
      clearPublicSheetCache();
      updateModeIndicator();
      onConfigUpdated?.();
      notify('Đã lưu cấu hình nguồn dữ liệu.', 'success');
      await loadAdminTableData(true);
    } catch (err) {
      notify(err.message || 'Không thể lưu cấu hình kết nối.', 'error');
    }
  });

  changePinForm.addEventListener('submit', (e) => {
    e.preventDefault();
    try {
      const nextPin = newLocalPinInput.value.trim();
      setLocalAdminPin(nextPin);
      setAdminSession(nextPin);
      newLocalPinInput.value = '';
      notify('Đã cập nhật mật khẩu quản trị cục bộ thành công.', 'success');
    } catch (err) {
      notify(err.message || 'Không thể đổi mật khẩu.', 'error');
    }
  });

  return {
    onEnterTab: renderAuthState,
  };
}
