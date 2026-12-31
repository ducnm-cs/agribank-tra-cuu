/**
 * Unified Data Layer for Agribank Customer Lookup Portal
 * Supports 3 modes seamlessly:
 *  1. 'gas'   — Google Apps Script Web App (Recommended: private lookup + live admin CRUD + synced branding)
 *  2. 'sheet' — Public Google Sheets URL via GViz CSV export (Read-only quick connect)
 *  3. 'demo'  — Built-in realistic sample data stored in localStorage (Instant preview & testing)
 */

import { createInitialDemoRecords } from './demo-data.js';
import { getConfig, getLocalAdminPin } from './config.js';
import {
  extractSheetInfo,
  formatDateVN,
  mapSheetRowsToRecords,
  normalizeCustomerCode,
  parseAmount,
  parseCSV,
} from './formatters.js';

const DEMO_DATA_KEY = 'agribank_portal_demo_records_v1';

let publicSheetCache = {
  key: '',
  fetchedAt: 0,
  records: [],
};

// ---- Demo Storage Helpers ----
function loadDemoRecords() {
  try {
    const raw = localStorage.getItem(DEMO_DATA_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback to initial seed
  }
  const seeded = createInitialDemoRecords();
  saveDemoRecords(seeded);
  return seeded;
}

function saveDemoRecords(records) {
  localStorage.setItem(DEMO_DATA_KEY, JSON.stringify(records));
}

export function resetDemoRecords() {
  const seeded = createInitialDemoRecords();
  saveDemoRecords(seeded);
  return seeded;
}

// ---- Google Apps Script Helpers ----
async function callGasGet(gasUrl, params) {
  const url = new URL(gasUrl);
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  });

  const res = await fetch(url.toString(), {
    method: 'GET',
    redirect: 'follow',
  });

  if (!res.ok) {
    throw new Error(`Lỗi máy chủ Google Apps Script (HTTP ${res.status}).`);
  }

  const data = await res.json();
  if (!data || data.ok === false) {
    throw new Error(data?.error || 'Không thể xử lý yêu cầu từ Google Apps Script.');
  }
  return data;
}

async function callGasPost(gasUrl, payload) {
  // Use text/plain to prevent CORS preflight rejection on Google Apps Script Web Apps
  const res = await fetch(gasUrl, {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(`Lỗi kết nối Google Apps Script (HTTP ${res.status}).`);
  }

  const data = await res.json();
  if (!data || data.ok === false) {
    throw new Error(data?.error || 'Thao tác quản trị không thành công.');
  }
  return data;
}

// ---- Public Google Sheet CSV Loader ----
async function fetchPublicSheetRecords(sheetUrl, sheetName, forceRefresh = false) {
  const info = extractSheetInfo(sheetUrl);
  if (!info) {
    throw new Error('Link Google Sheets không hợp lệ. Vui lòng dán link dạng https://docs.google.com/spreadsheets/d/...');
  }

  const cacheKey = `${info.spreadsheetId}|${info.gid}|${sheetName || ''}`;
  const now = Date.now();
  if (!forceRefresh && publicSheetCache.key === cacheKey && now - publicSheetCache.fetchedAt < 30000) {
    return publicSheetCache.records;
  }

  // Prefer GViz CSV endpoint which supports CORS cleanly for published/public sheets
  const baseUrl = `https://docs.google.com/spreadsheets/d/${info.spreadsheetId}/gviz/tq?tqx=out:csv`;
  const targetUrl = sheetName && sheetName.trim()
    ? `${baseUrl}&sheet=${encodeURIComponent(sheetName.trim())}`
    : `${baseUrl}&gid=${encodeURIComponent(info.gid)}`;

  const res = await fetch(targetUrl, { cache: 'no-cache' });
  if (!res.ok) {
    throw new Error(
      'Không thể đọc Google Sheets. Hãy đảm bảo tệp đã bật chia sẻ "Bất kỳ ai có đường liên kết đều có thể xem".'
    );
  }

  const csvText = await res.text();
  if (csvText.trim().startsWith('<!DOCTYPE html') || csvText.includes('accounts.google.com')) {
    throw new Error(
      'Google Sheets đang ở chế độ riêng tư. Hãy bật quyền "Bất kỳ ai có đường liên kết -> Người xem" hoặc dùng Google Apps Script.'
    );
  }

  const rows = parseCSV(csvText);
  const records = mapSheetRowsToRecords(rows);
  publicSheetCache = { key: cacheKey, fetchedAt: now, records };
  return records;
}

export function clearPublicSheetCache() {
  publicSheetCache = { key: '', fetchedAt: 0, records: [] };
}

// ---- Public API Operations ----

/**
 * Fetch remote synced branding config from Google Apps Script (if enabled).
 */
export async function fetchRemoteBrandingConfig() {
  const cfg = getConfig();
  if (cfg.dataSource.mode !== 'gas' || !cfg.dataSource.gasUrl) {
    return null;
  }
  try {
    const res = await callGasGet(cfg.dataSource.gasUrl, { action: 'config' });
    return res.branding || null;
  } catch {
    return null;
  }
}

/**
 * Look up all disbursement records matching a Customer ID.
 * @param {string} rawCode
 * @returns {Promise<{ records: Array<Record<string, any>>, sourceMode: string }>}
 */
export async function lookupByCustomerCode(rawCode) {
  const code = normalizeCustomerCode(rawCode);
  if (!code) {
    return { records: [], sourceMode: getConfig().dataSource.mode };
  }

  const { mode, gasUrl, sheetUrl, sheetName } = getConfig().dataSource;

  if (mode === 'gas') {
    if (!gasUrl) {
      throw new Error('Chưa cấu hình đường dẫn Google Apps Script trong mục Quản trị viên.');
    }
    const res = await callGasGet(gasUrl, { action: 'lookup', code });
    return { records: Array.isArray(res.records) ? res.records : [], sourceMode: 'gas' };
  }

  if (mode === 'sheet') {
    if (!sheetUrl) {
      throw new Error('Chưa cấu hình link Google Sheets trong mục Quản trị viên.');
    }
    const all = await fetchPublicSheetRecords(sheetUrl, sheetName);
    const matches = all.filter((r) => normalizeCustomerCode(r.maKhachHang) === code);
    return { records: matches, sourceMode: 'sheet' };
  }

  // Demo mode
  const allDemo = loadDemoRecords();
  const matches = allDemo.filter((r) => normalizeCustomerCode(r.maKhachHang) === code);
  return { records: matches, sourceMode: 'demo' };
}

/**
 * Verify Admin PIN (server-side in GAS mode, local PIN in Demo/Sheet mode).
 */
export async function verifyAdminPin(pin) {
  const cleanPin = String(pin || '').trim();
  if (!cleanPin) {
    throw new Error('Vui lòng nhập mật khẩu quản trị.');
  }

  const { mode, gasUrl } = getConfig().dataSource;
  if (mode === 'gas' && gasUrl) {
    await callGasPost(gasUrl, { action: 'admin_verify', pin: cleanPin });
    return true;
  }

  if (cleanPin !== getLocalAdminPin()) {
    throw new Error('Mật khẩu quản trị không chính xác.');
  }
  return true;
}

/**
 * List all customer records for Admin management table.
 */
export async function adminListRecords(pin, forceRefresh = false) {
  const { mode, gasUrl, sheetUrl, sheetName } = getConfig().dataSource;

  if (mode === 'gas') {
    if (!gasUrl) throw new Error('Chưa nhập URL Google Apps Script.');
    const res = await callGasPost(gasUrl, { action: 'admin_list', pin });
    return {
      records: Array.isArray(res.records) ? res.records : [],
      canWrite: true,
      mode: 'gas',
    };
  }

  if (mode === 'sheet') {
    if (!sheetUrl) return { records: [], canWrite: false, mode: 'sheet' };
    const records = await fetchPublicSheetRecords(sheetUrl, sheetName, forceRefresh);
    return { records, canWrite: false, mode: 'sheet' };
  }

  return {
    records: loadDemoRecords(),
    canWrite: true,
    mode: 'demo',
  };
}

/**
 * Create or update a customer loan record.
 */
export async function adminSaveRecord(record, pin) {
  const sanitized = {
    id: record.id || '',
    rowNumber: record.rowNumber || null,
    maKhachHang: String(record.maKhachHang || '').trim().toUpperCase(),
    hoTen: String(record.hoTen || '').trim(),
    soTaiKhoan: String(record.soTaiKhoan || '').trim(),
    maGiaiNgan: String(record.maGiaiNgan || '').trim(),
    duNo: parseAmount(record.duNo),
    laiDuKien: parseAmount(record.laiDuKien),
    ngayGiaiNgan: formatDateVN(record.ngayGiaiNgan),
    ngayLaiCuoi: formatDateVN(record.ngayLaiCuoi),
    ngayDenHanGoc: formatDateVN(record.ngayDenHanGoc),
    ngayDenHanLai: formatDateVN(record.ngayDenHanLai),
    diaChi: String(record.diaChi || '').trim(),
  };

  const { mode, gasUrl } = getConfig().dataSource;

  if (mode === 'gas') {
    if (!gasUrl) throw new Error('Chưa cấu hình URL Google Apps Script.');
    const res = await callGasPost(gasUrl, {
      action: 'admin_save',
      pin,
      record: sanitized,
    });
    return res.record || sanitized;
  }

  if (mode === 'sheet') {
    throw new Error('Chế độ Link Google Sheets công khai chỉ hỗ trợ đọc. Vui lòng chỉnh sửa trực tiếp trên Google Sheets hoặc chuyển sang Google Apps Script.');
  }

  // Demo mode local persistence
  const records = loadDemoRecords();
  if (sanitized.id) {
    const idx = records.findIndex((r) => r.id === sanitized.id);
    if (idx !== -1) {
      records[idx] = { ...records[idx], ...sanitized };
    } else {
      records.unshift(sanitized);
    }
  } else {
    sanitized.id = `demo_${Date.now()}`;
    records.unshift(sanitized);
  }
  saveDemoRecords(records);
  return sanitized;
}

/**
 * Delete a customer loan record.
 */
export async function adminDeleteRecord(record, pin) {
  const { mode, gasUrl } = getConfig().dataSource;

  if (mode === 'gas') {
    if (!gasUrl) throw new Error('Chưa cấu hình URL Google Apps Script.');
    await callGasPost(gasUrl, {
      action: 'admin_delete',
      pin,
      rowNumber: record.rowNumber,
      maKhachHang: record.maKhachHang,
      maGiaiNgan: record.maGiaiNgan,
    });
    return true;
  }

  if (mode === 'sheet') {
    throw new Error('Chế độ Link Google Sheets công khai chỉ hỗ trợ đọc.');
  }

  const records = loadDemoRecords().filter((r) => r.id !== record.id);
  saveDemoRecords(records);
  return true;
}

/**
 * Sync branding settings (logo, banner, title, colors, hotline) to Google Sheets Config tab when in GAS mode.
 */
export async function syncBrandingToGas(branding, pin) {
  const { mode, gasUrl } = getConfig().dataSource;
  if (mode !== 'gas' || !gasUrl) return { syncedRemote: false };

  await callGasPost(gasUrl, {
    action: 'admin_save_config',
    pin,
    branding,
  });
  return { syncedRemote: true };
}

/**
 * Test connection for either Google Apps Script URL or Public Google Sheet URL.
 */
export async function testDataSourceConnection({ mode, gasUrl, sheetUrl, sheetName }) {
  if (mode === 'demo') {
    const records = loadDemoRecords();
    return {
      ok: true,
      message: `Đang dùng dữ liệu mẫu (${records.length} bản ghi). Sẵn sàng tra cứu thử.`,
    };
  }

  if (mode === 'gas') {
    if (!gasUrl || !gasUrl.startsWith('https://script.google.com/')) {
      throw new Error('URL Google Apps Script phải bắt đầu bằng https://script.google.com/...');
    }
    const res = await callGasGet(gasUrl, { action: 'ping' });
    return {
      ok: true,
      message: `Kết nối Google Apps Script thành công! Sheet: "${res.sheetName || 'KhachHang'}" (${res.totalRows ?? 0} bản ghi).`,
    };
  }

  if (mode === 'sheet') {
    const records = await fetchPublicSheetRecords(sheetUrl, sheetName, true);
    return {
      ok: true,
      message: `Kết nối Google Sheets công khai thành công! Đã đọc được ${records.length} bản ghi khách hàng.`,
    };
  }

  throw new Error('Chế độ kết nối không hợp lệ.');
}
