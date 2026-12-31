/**
 * Formatting, Parsing, Normalization & Sheet Mapping Utilities
 * Pure ES module (browser + Node test compatible)
 */

/**
 * Strict HTML escaping to prevent XSS when rendering sheet data.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Normalize customer code for forgiving lookup (trim, collapse whitespace, uppercase).
 * @param {unknown} code
 * @returns {string}
 */
export function normalizeCustomerCode(code) {
  if (code === null || code === undefined) return '';
  return String(code).trim().replace(/\s+/g, '').toUpperCase();
}

/**
 * Remove Vietnamese diacritics and non-alphanumeric chars for flexible header matching.
 * @param {unknown} text
 * @returns {string}
 */
export function normalizeHeaderKey(text) {
  if (text === null || text === undefined) return '';
  return String(text)
    .replace(/^\uFEFF/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Parse currency / numeric strings from Vietnamese or English spreadsheet formats.
 * Examples:
 *  - 150000000 -> 150000000
 *  - "150.000.000" -> 150000000
 *  - "150,000,000 đ" -> 150000000
 *  - "1.250.500,5" -> 1250500.5
 *  - "1,250,500.50" -> 1250500.5
 * @param {unknown} value
 * @returns {number}
 */
export function parseAmount(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  if (value === null || value === undefined) return 0;

  let raw = String(value).trim();
  if (!raw) return 0;

  // Strip currency labels and whitespace, keep digits, dot, comma, minus
  raw = raw.replace(/[^\d.,-]/g, '');
  if (!raw || raw === '-') return 0;

  const hasDot = raw.includes('.');
  const hasComma = raw.includes(',');

  if (hasDot && hasComma) {
    // Whichever appears last is the decimal separator
    const lastDot = raw.lastIndexOf('.');
    const lastComma = raw.lastIndexOf(',');
    if (lastComma > lastDot) {
      // Vietnamese format: 1.250.000,50
      raw = raw.replace(/\./g, '').replace(',', '.');
    } else {
      // English format: 1,250,000.50
      raw = raw.replace(/,/g, '');
    }
  } else if (hasDot) {
    // Multiple dots (e.g. 150.000.000) or single dot followed by exactly 3 digits (e.g. 150.000)
    const parts = raw.split('.');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3 && parts[0].length >= 1)) {
      raw = raw.replace(/\./g, '');
    }
  } else if (hasComma) {
    const parts = raw.split(',');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3 && parts[0].length >= 1)) {
      raw = raw.replace(/,/g, '');
    } else {
      raw = raw.replace(',', '.');
    }
  }

  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Format numeric amount as Vietnamese Dong (VND).
 * @param {unknown} value
 * @returns {string}
 */
export function formatVND(value) {
  const num = parseAmount(value);
  return `${Math.round(num).toLocaleString('vi-VN')} ₫`;
}

/**
 * Parse various spreadsheet date representations into a local midnight Date object.
 * Supports: DD/MM/YYYY, DD-MM-YYYY, YYYY-MM-DD, ISO strings, GViz Date(y,m,d), Date instances.
 * @param {unknown} value
 * @returns {Date | null}
 */
export function parseDateValue(value) {
  if (!value) return null;

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  }

  const str = String(value).trim();
  if (!str) return null;

  // Google Visualization Date(YYYY, M, D) where M is 0-indexed
  const gvizMatch = str.match(/^Date\(\s*(\d{4})\s*,\s*(\d{1,2})\s*,\s*(\d{1,2})/);
  if (gvizMatch) {
    return new Date(Number(gvizMatch[1]), Number(gvizMatch[2]), Number(gvizMatch[3]));
  }

  // DD/MM/YYYY or DD-MM-YYYY (Vietnamese standard)
  const vnMatch = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (vnMatch) {
    const day = Number(vnMatch[1]);
    const month = Number(vnMatch[2]);
    const year = Number(vnMatch[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const d = new Date(year, month - 1, day);
      if (d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day) {
        return d;
      }
    }
  }

  // YYYY-MM-DD or ISO 8601 (YYYY-MM-DDTHH:mm:ss...)
  const isoMatch = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    const d = new Date(year, month - 1, day);
    if (!Number.isNaN(d.getTime())) return d;
  }

  return null;
}

/**
 * Format a date string or Date into DD/MM/YYYY.
 * Returns original text if unparseable, or "—" if empty.
 * @param {unknown} value
 * @returns {string}
 */
export function formatDateVN(value) {
  if (value === null || value === undefined || String(value).trim() === '') return '—';
  const d = parseDateValue(value);
  if (!d) return String(value).trim();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

/**
 * Format a Date to YYYY-MM-DD for HTML <input type="date">.
 * @param {unknown} value
 * @returns {string}
 */
export function toInputDate(value) {
  const d = parseDateValue(value);
  if (!d) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/**
 * Evaluate due status of a loan based on principal due date and interest due date.
 * @param {unknown} ngayDenHanGoc
 * @param {unknown} ngayDenHanLai
 * @param {Date} [referenceDate]
 * @returns {{ level: 'ok'|'warning'|'danger'|'neutral', label: string, detail: string, daysRemaining: number|null, nearestDate: Date|null }}
 */
export function getDueStatus(ngayDenHanGoc, ngayDenHanLai, referenceDate = new Date()) {
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const gocDate = parseDateValue(ngayDenHanGoc);
  const laiDate = parseDateValue(ngayDenHanLai);

  const candidates = [];
  if (gocDate) candidates.push({ type: 'gốc', date: gocDate });
  if (laiDate) candidates.push({ type: 'lãi', date: laiDate });

  if (candidates.length === 0) {
    return {
      level: 'neutral',
      label: 'Chưa có lịch hạn',
      detail: 'Chưa cập nhật ngày đến hạn',
      daysRemaining: null,
      nearestDate: null,
    };
  }

  candidates.sort((a, b) => a.date.getTime() - b.date.getTime());
  const nearest = candidates[0];
  const msPerDay = 86400000;
  const diffDays = Math.round((nearest.date.getTime() - today.getTime()) / msPerDay);

  if (diffDays < 0) {
    const overdueDays = Math.abs(diffDays);
    return {
      level: 'danger',
      label: 'Quá hạn thanh toán',
      detail: `Quá hạn ${nearest.type} ${overdueDays} ngày (${formatDateVN(nearest.date)})`,
      daysRemaining: diffDays,
      nearestDate: nearest.date,
    };
  }

  if (diffDays === 0) {
    return {
      level: 'warning',
      label: 'Đến hạn hôm nay',
      detail: `Đến hạn trả ${nearest.type} hôm nay (${formatDateVN(nearest.date)})`,
      daysRemaining: 0,
      nearestDate: nearest.date,
    };
  }

  if (diffDays <= 7) {
    return {
      level: 'warning',
      label: `Sắp đến hạn (${diffDays} ngày)`,
      detail: `Đến hạn trả ${nearest.type} ngày ${formatDateVN(nearest.date)}`,
      daysRemaining: diffDays,
      nearestDate: nearest.date,
    };
  }

  return {
    level: 'ok',
    label: 'Đang trong hạn',
    detail: `Kỳ hạn ${nearest.type} kế tiếp: ${formatDateVN(nearest.date)}`,
    daysRemaining: diffDays,
    nearestDate: nearest.date,
  };
}

/**
 * Extract Spreadsheet ID and GID from any standard Google Sheets URL.
 * @param {string} url
 * @returns {{ spreadsheetId: string, gid: string } | null}
 */
export function extractSheetInfo(url) {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  const idMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!idMatch) return null;

  const gidMatch = trimmed.match(/[?&#]gid=(\d+)/);
  return {
    spreadsheetId: idMatch[1],
    gid: gidMatch ? gidMatch[1] : '0',
  };
}

/**
 * RFC-4180 compliant CSV parser (handles quoted commas, escaped quotes, CRLF/LF).
 * @param {string} text
 * @returns {string[][]}
 */
export function parseCSV(text) {
  if (!text) return [];
  const input = String(text).replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => String(cell).trim() !== ''));
}

/**
 * Canonical 11 customer fields and their recognized Vietnamese header aliases.
 */
export const FIELD_DEFINITIONS = [
  {
    key: 'maKhachHang',
    label: 'Mã khách hàng',
    aliases: ['ma khach hang', 'ma kh', 'makh', 'makhachhang', 'cif', 'customer id', 'customer code'],
  },
  {
    key: 'hoTen',
    label: 'Họ tên',
    aliases: ['ho ten', 'ho va ten', 'ten khach hang', 'hoten', 'full name', 'name'],
  },
  {
    key: 'soTaiKhoan',
    label: 'Số tài khoản',
    aliases: ['so tai khoan', 'so tk', 'stk', 'tai khoan', 'sotaikhoan', 'account number'],
  },
  {
    key: 'maGiaiNgan',
    label: 'Mã giải ngân',
    aliases: ['ma giai ngan', 'so ku', 'so khe uoc', 'khe uoc', 'ma khoan vay', 'magiaingan', 'disbursement id'],
  },
  {
    key: 'duNo',
    label: 'Dư nợ',
    aliases: ['du no', 'du no goc', 'so tien vay', 'duno', 'balance', 'principal'],
  },
  {
    key: 'laiDuKien',
    label: 'Lãi dự kiến',
    aliases: ['lai du kien', 'tien lai du kien', 'lai tam tinh', 'du thu lai', 'laidukien', 'interest'],
  },
  {
    key: 'ngayGiaiNgan',
    label: 'Ngày giải ngân',
    aliases: ['ngay giai ngan', 'ngay vay', 'ngaygiaingan', 'disbursement date'],
  },
  {
    key: 'ngayLaiCuoi',
    label: 'Ngày lãi cuối',
    aliases: ['ngay lai cuoi', 'ngay tra lai gan nhat', 'ngay tinh lai cuoi', 'ngaylaicuoi', 'last interest date'],
  },
  {
    key: 'ngayDenHanGoc',
    label: 'Ngày đến hạn gốc',
    aliases: ['ngay den han goc', 'han goc', 'ngay dao han', 'ngaydenhangoc', 'principal due date'],
  },
  {
    key: 'ngayDenHanLai',
    label: 'Ngày đến hạn lãi',
    aliases: ['ngay den han lai', 'han lai', 'ky tra lai tiep theo', 'ngaydenhanlai', 'interest due date'],
  },
  {
    key: 'diaChi',
    label: 'Địa chỉ',
    aliases: ['dia chi', 'dia chi lien he', 'diachi', 'address'],
  },
];

/**
 * Map a 2D array of Google Sheet rows (first row = headers) into typed Customer Loan records.
 * Falls back gracefully to positional mapping (columns A..K) when headers are custom.
 * @param {string[][]} rows
 * @returns {Array<Record<string, any>>}
 */
export function mapSheetRowsToRecords(rows) {
  if (!Array.isArray(rows) || rows.length < 2) return [];

  const headerRow = rows[0].map((cell) => normalizeHeaderKey(cell));
  const colIndexByKey = {};
  const claimed = new Set();

  // Pass 1: exact alias matches
  FIELD_DEFINITIONS.forEach((field) => {
    const exactIdx = headerRow.findIndex(
      (header, idx) => !claimed.has(idx) && field.aliases.includes(header)
    );
    if (exactIdx !== -1) {
      colIndexByKey[field.key] = exactIdx;
      claimed.add(exactIdx);
    }
  });

  // Pass 2: partial alias matches on unclaimed columns, then positional fallback
  FIELD_DEFINITIONS.forEach((field, defaultIdx) => {
    if (colIndexByKey[field.key] !== undefined) return;
    const partialIdx = headerRow.findIndex(
      (header, idx) =>
        !claimed.has(idx) && field.aliases.some((alias) => header.includes(alias))
    );
    if (partialIdx !== -1) {
      colIndexByKey[field.key] = partialIdx;
      claimed.add(partialIdx);
    } else {
      colIndexByKey[field.key] = defaultIdx;
    }
  });

  const records = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || !row.some((c) => String(c || '').trim() !== '')) continue;

    const getVal = (key) => {
      const idx = colIndexByKey[key];
      return idx >= 0 && idx < row.length ? String(row[idx] ?? '').trim() : '';
    };

    const maKhachHang = getVal('maKhachHang');
    if (!maKhachHang) continue;

    records.push({
      id: `row_${r + 1}`,
      rowNumber: r + 1,
      maKhachHang,
      hoTen: getVal('hoTen'),
      soTaiKhoan: getVal('soTaiKhoan'),
      maGiaiNgan: getVal('maGiaiNgan'),
      duNo: parseAmount(getVal('duNo')),
      laiDuKien: parseAmount(getVal('laiDuKien')),
      ngayGiaiNgan: formatDateVN(getVal('ngayGiaiNgan')),
      ngayLaiCuoi: formatDateVN(getVal('ngayLaiCuoi')),
      ngayDenHanGoc: formatDateVN(getVal('ngayDenHanGoc')),
      ngayDenHanLai: formatDateVN(getVal('ngayDenHanLai')),
      diaChi: getVal('diaChi'),
    });
  }

  return records;
}

/**
 * Group multiple disbursement rows for a customer into a unified profile + KPI totals.
 * @param {Array<Record<string, any>>} records
 * @param {Date} [referenceDate]
 */
export function summarizeCustomerLoans(records, referenceDate = new Date()) {
  if (!Array.isArray(records) || records.length === 0) return null;

  const primary = records[0];
  let totalDuNo = 0;
  let totalLaiDuKien = 0;
  let worstLevelRank = 0; // 0: neutral, 1: ok, 2: warning, 3: danger
  const rankMap = { neutral: 0, ok: 1, warning: 2, danger: 3 };
  let overallStatus = null;

  const enrichedLoans = records.map((item) => {
    const duNo = parseAmount(item.duNo);
    const laiDuKien = parseAmount(item.laiDuKien);
    totalDuNo += duNo;
    totalLaiDuKien += laiDuKien;

    const status = getDueStatus(item.ngayDenHanGoc, item.ngayDenHanLai, referenceDate);
    if (rankMap[status.level] >= worstLevelRank) {
      worstLevelRank = rankMap[status.level];
      overallStatus = status;
    }

    return {
      ...item,
      duNo,
      laiDuKien,
      status,
    };
  });

  // Collect distinct account numbers
  const accounts = [...new Set(enrichedLoans.map((l) => l.soTaiKhoan).filter(Boolean))];

  return {
    maKhachHang: primary.maKhachHang,
    hoTen: primary.hoTen || 'Khách hàng Agribank',
    soTaiKhoanList: accounts,
    diaChi: primary.diaChi || '—',
    loanCount: enrichedLoans.length,
    totalDuNo,
    totalLaiDuKien,
    totalObligation: totalDuNo + totalLaiDuKien,
    overallStatus: overallStatus || {
      level: 'neutral',
      label: 'Đang theo dõi',
      detail: '',
    },
    loans: enrichedLoans,
  };
}

/**
 * Convert records array into downloadable UTF-8 CSV (with BOM for Excel Vietnamese compatibility).
 * @param {Array<Record<string, any>>} records
 * @returns {string}
 */
export function recordsToCSV(records) {
  const headers = FIELD_DEFINITIONS.map((f) => f.label);
  const escapeCell = (val) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [headers.map(escapeCell).join(',')];
  for (const rec of records) {
    const row = FIELD_DEFINITIONS.map((f) => escapeCell(rec[f.key]));
    lines.push(row.join(','));
  }
  return '\uFEFF' + lines.join('\r\n');
}
