/**
 * ============================================================================
 * GOOGLE APPS SCRIPT — BACKEND CHO CỔNG TRA CỨU KHÁCH HÀNG AGRIBANK
 * ============================================================================
 * Hướng dẫn cài đặt nhanh:
 * 1. Mở Google Sheets chứa dữ liệu khách hàng.
 * 2. Chọn menu: Tiện ích mở rộng (Extensions) -> Apps Script.
 * 3. Xóa mã mặc định và dán toàn bộ nội dung file này vào.
 * 4. Đổi mật khẩu ADMIN_PIN bên dưới thành mật khẩu riêng của bạn.
 * 5. Nhấn Lưu (Ctrl+S), chọn Triển khai (Deploy) -> Tùy chọn triển khai mới:
 *    - Loại: Ứng dụng web (Web app)
 *    - Thực thi với tư cách: Tôi (Me)
 *    - Ai có quyền truy cập: Bất kỳ ai (Anyone)
 * 6. Sao chép URL ứng dụng web dán vào mục "Quản trị viên -> Kết nối Google Sheets".
 */

// ==================== CẤU HÌNH CẦN CHỈNH SỬA ====================
const ADMIN_PIN = 'agribank2026';          // ĐỔI MẬT KHẨU QUẢN TRỊ TẠI ĐÂY
const DATA_SHEET_NAME = 'KhachHang';       // Tên sheet dữ liệu (nếu không có sẽ tự lấy sheet đầu tiên)
const CONFIG_SHEET_NAME = 'CauHinhWebsite'; // Tự động tạo để lưu logo/banner đồng bộ
// ================================================================

const FIELD_MAP = [
  { key: 'maKhachHang', label: 'Mã khách hàng', aliases: ['ma khach hang', 'ma kh', 'makh', 'makhachhang', 'cif'] },
  { key: 'hoTen', label: 'Họ tên', aliases: ['ho ten', 'ho va ten', 'ten khach hang', 'hoten'] },
  { key: 'soTaiKhoan', label: 'Số tài khoản', aliases: ['so tai khoan', 'so tk', 'stk', 'sotaikhoan'] },
  { key: 'maGiaiNgan', label: 'Mã giải ngân', aliases: ['ma giai ngan', 'so ku', 'so khe uoc', 'khe uoc', 'magiaingan'] },
  { key: 'duNo', label: 'Dư nợ', aliases: ['du no', 'du no goc', 'duno'] },
  { key: 'laiDuKien', label: 'Lãi dự kiến', aliases: ['lai du kien', 'tien lai du kien', 'laidukien'] },
  { key: 'ngayGiaiNgan', label: 'Ngày giải ngân', aliases: ['ngay giai ngan', 'ngay vay', 'ngaygiaingan'] },
  { key: 'ngayLaiCuoi', label: 'Ngày lãi cuối', aliases: ['ngay lai cuoi', 'ngaylaicuoi'] },
  { key: 'ngayDenHanGoc', label: 'Ngày đến hạn gốc', aliases: ['ngay den han goc', 'han goc', 'ngay dao han', 'ngaydenhangoc'] },
  { key: 'ngayDenHanLai', label: 'Ngày đến hạn lãi', aliases: ['ngay den han lai', 'han lai', 'ngaydenhanlai'] },
  { key: 'diaChi', label: 'Địa chỉ', aliases: ['dia chi', 'diachi'] },
];

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function normalizeCode(val) {
  return String(val || '').trim().replace(/\s+/g, '').toUpperCase();
}

function normalizeHeader(val) {
  return String(val || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function formatCellValue(val, isDateField) {
  if (val === null || val === undefined || val === '') return '';
  if (val instanceof Date) {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), 'dd/MM/yyyy');
  }
  if (isDateField) {
    return String(val).trim();
  }
  return val;
}

function getDataSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(DATA_SHEET_NAME) || ss.getSheets()[0];
}

function resolveColumnIndexes(headerRow) {
  const normalized = headerRow.map(normalizeHeader);
  const indexes = {};
  const claimed = {};

  // Pass 1: exact alias match
  FIELD_MAP.forEach(function (field) {
    const exact = normalized.findIndex(function (h, idx) {
      return !claimed[idx] && field.aliases.indexOf(h) !== -1;
    });
    if (exact !== -1) {
      indexes[field.key] = exact;
      claimed[exact] = true;
    }
  });

  // Pass 2: partial match on unclaimed columns, then positional fallback
  FIELD_MAP.forEach(function (field, defaultIdx) {
    if (indexes[field.key] !== undefined) return;
    const partial = normalized.findIndex(function (h, idx) {
      if (claimed[idx]) return false;
      return field.aliases.some(function (a) {
        return h.indexOf(a) !== -1;
      });
    });
    if (partial !== -1) {
      indexes[field.key] = partial;
      claimed[partial] = true;
    } else {
      indexes[field.key] = defaultIdx;
    }
  });

  return indexes;
}

function readAllRecords() {
  const sheet = getDataSheet();
  const values = sheet.getDataRange().getValues();
  if (!values || values.length < 2) {
    return { sheetName: sheet.getName(), records: [], colIndexes: null };
  }

  const colIndexes = resolveColumnIndexes(values[0]);
  const records = [];

  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    var maKH = String(row[colIndexes.maKhachHang] || '').trim();
    if (!maKH) continue;

    records.push({
      id: 'row_' + (r + 1),
      rowNumber: r + 1,
      maKhachHang: maKH,
      hoTen: String(row[colIndexes.hoTen] || '').trim(),
      soTaiKhoan: String(row[colIndexes.soTaiKhoan] || '').trim(),
      maGiaiNgan: String(row[colIndexes.maGiaiNgan] || '').trim(),
      duNo: row[colIndexes.duNo] || 0,
      laiDuKien: row[colIndexes.laiDuKien] || 0,
      ngayGiaiNgan: formatCellValue(row[colIndexes.ngayGiaiNgan], true),
      ngayLaiCuoi: formatCellValue(row[colIndexes.ngayLaiCuoi], true),
      ngayDenHanGoc: formatCellValue(row[colIndexes.ngayDenHanGoc], true),
      ngayDenHanLai: formatCellValue(row[colIndexes.ngayDenHanLai], true),
      diaChi: String(row[colIndexes.diaChi] || '').trim(),
    });
  }

  return { sheetName: sheet.getName(), records: records, colIndexes: colIndexes };
}

function readBrandingConfig() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(CONFIG_SHEET_NAME);
  if (!sheet) return null;

  const values = sheet.getDataRange().getValues();
  const branding = {};
  for (var i = 1; i < values.length; i++) {
    var key = String(values[i][0] || '').trim();
    var rawVal = values[i][1];
    if (!key) continue;
    if (key === 'bannerEnabled') {
      branding[key] = rawVal === true || String(rawVal).toLowerCase() === 'true';
    } else {
      branding[key] = rawVal === null || rawVal === undefined ? '' : String(rawVal);
    }
  }
  return Object.keys(branding).length > 0 ? branding : null;
}

function writeBrandingConfig(branding) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(CONFIG_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(CONFIG_SHEET_NAME);
  }
  sheet.clearContents();
  const rows = [['Key', 'Value']];
  Object.keys(branding || {}).forEach(function (k) {
    rows.push([k, branding[k]]);
  });
  sheet.getRange(1, 1, rows.length, 2).setValues(rows);
}

/**
 * HTTP GET — Dùng cho tra cứu công khai (chỉ trả đúng mã khách hàng) & tải cấu hình giao diện
 */
function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const action = String(params.action || 'ping').toLowerCase();

    if (action === 'ping') {
      const data = readAllRecords();
      return jsonResponse({
        ok: true,
        sheetName: data.sheetName,
        totalRows: data.records.length,
      });
    }

    if (action === 'config') {
      return jsonResponse({
        ok: true,
        branding: readBrandingConfig(),
      });
    }

    if (action === 'lookup') {
      const targetCode = normalizeCode(params.code);
      if (!targetCode) {
        return jsonResponse({ ok: true, records: [] });
      }
      const data = readAllRecords();
      const matched = data.records.filter(function (rec) {
        return normalizeCode(rec.maKhachHang) === targetCode;
      });
      return jsonResponse({
        ok: true,
        records: matched,
      });
    }

    return jsonResponse({ ok: false, error: 'Yêu cầu GET không được hỗ trợ.' });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message || String(err) });
  }
}

/**
 * HTTP POST — Dùng cho các thao tác Quản trị viên (yêu cầu đúng ADMIN_PIN)
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const action = String(body.action || '').toLowerCase();
    const pin = String(body.pin || '').trim();

    if (pin !== ADMIN_PIN) {
      return jsonResponse({ ok: false, error: 'Mật khẩu quản trị không chính xác.' });
    }

    if (action === 'admin_verify') {
      return jsonResponse({ ok: true });
    }

    if (action === 'admin_list') {
      const data = readAllRecords();
      return jsonResponse({ ok: true, records: data.records });
    }

    if (action === 'admin_save_config') {
      writeBrandingConfig(body.branding || {});
      return jsonResponse({ ok: true });
    }

    if (action === 'admin_save') {
      const rec = body.record || {};
      const sheet = getDataSheet();
      const lastCol = Math.max(sheet.getLastColumn(), FIELD_MAP.length);
      const headerRow = sheet.getLastRow() >= 1
        ? sheet.getRange(1, 1, 1, lastCol).getValues()[0]
        : FIELD_MAP.map(function (f) { return f.label; });

      if (sheet.getLastRow() === 0) {
        sheet.appendRow(FIELD_MAP.map(function (f) { return f.label; }));
      }

      const colIndexes = resolveColumnIndexes(headerRow);
      const targetRowNum = Number(rec.rowNumber);
      var rowArray;

      if (targetRowNum >= 2 && targetRowNum <= sheet.getLastRow()) {
        rowArray = sheet.getRange(targetRowNum, 1, 1, lastCol).getValues()[0];
      } else {
        rowArray = new Array(lastCol).fill('');
      }

      FIELD_MAP.forEach(function (field) {
        var idx = colIndexes[field.key];
        if (idx >= 0 && idx < rowArray.length) {
          rowArray[idx] = rec[field.key] !== undefined ? rec[field.key] : '';
        }
      });

      if (targetRowNum >= 2 && targetRowNum <= sheet.getLastRow()) {
        sheet.getRange(targetRowNum, 1, 1, rowArray.length).setValues([rowArray]);
        rec.rowNumber = targetRowNum;
      } else {
        sheet.appendRow(rowArray);
        rec.rowNumber = sheet.getLastRow();
      }
      rec.id = 'row_' + rec.rowNumber;
      return jsonResponse({ ok: true, record: rec });
    }

    if (action === 'admin_delete') {
      const sheet = getDataSheet();
      const rowNum = Number(body.rowNumber);
      if (!rowNum || rowNum < 2 || rowNum > sheet.getLastRow()) {
        return jsonResponse({ ok: false, error: 'Không tìm thấy dòng cần xóa.' });
      }
      const headerRow = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), FIELD_MAP.length)).getValues()[0];
      const colIndexes = resolveColumnIndexes(headerRow);
      const existingRow = sheet.getRange(rowNum, 1, 1, headerRow.length).getValues()[0];

      // Safety verification against concurrent edits
      const sameCustomer = normalizeCode(existingRow[colIndexes.maKhachHang]) === normalizeCode(body.maKhachHang);
      if (!sameCustomer) {
        return jsonResponse({ ok: false, error: 'Dữ liệu bảng tính đã thay đổi. Vui lòng tải lại danh sách trước khi xóa.' });
      }

      sheet.deleteRow(rowNum);
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ ok: false, error: 'Thao tác quản trị không hợp lệ.' });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message || String(err) });
  } finally {
    try {
      lock.releaseLock();
    } catch (_) {
      // ignore
    }
  }
}
