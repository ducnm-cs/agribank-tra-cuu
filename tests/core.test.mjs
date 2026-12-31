import assert from 'node:assert/strict';
import test from 'node:test';
import {
  escapeHtml,
  extractSheetInfo,
  formatDateVN,
  formatVND,
  getDueStatus,
  mapSheetRowsToRecords,
  normalizeCustomerCode,
  parseAmount,
  parseCSV,
  parseDateValue,
  recordsToCSV,
  summarizeCustomerLoans,
} from '../js/formatters.js';

test('normalizeCustomerCode handles whitespace and case forgivingly', () => {
  assert.equal(normalizeCustomerCode('  kh 001234 '), 'KH001234');
  assert.equal(normalizeCustomerCode('KH005678'), 'KH005678');
  assert.equal(normalizeCustomerCode(''), '');
});

test('parseAmount handles Vietnamese, English, and currency-suffixed numbers', () => {
  assert.equal(parseAmount(350000000), 350000000);
  assert.equal(parseAmount('350.000.000'), 350000000);
  assert.equal(parseAmount('350,000,000 ₫'), 350000000);
  assert.equal(parseAmount('1.250.500,50'), 1250500.5);
  assert.equal(parseAmount('1,250,500.50'), 1250500.5);
  assert.equal(parseAmount(''), 0);
});

test('formatVND outputs Vietnamese Dong currency formatting', () => {
  assert.match(formatVND(350000000), /^350[.,]000[.,]000 ₫$/);
});

test('parseDateValue and formatDateVN handle VN, ISO, and GViz dates', () => {
  assert.equal(formatDateVN('15/07/2026'), '15/07/2026');
  assert.equal(formatDateVN('2026-07-15'), '15/07/2026');
  assert.equal(formatDateVN('2026-07-15T00:00:00.000Z'), '15/07/2026');
  assert.equal(formatDateVN('Date(2026, 6, 15)'), '15/07/2026');
  assert.equal(formatDateVN(''), '—');
  assert.equal(parseDateValue('invalid'), null);
});

test('getDueStatus accurately classifies ok, warning, today, and overdue states', () => {
  const ref = new Date(2026, 6, 10); // 10/07/2026

  const overdue = getDueStatus('10/12/2026', '07/07/2026', ref);
  assert.equal(overdue.level, 'danger');
  assert.equal(overdue.daysRemaining, -3);

  const dueToday = getDueStatus('10/12/2026', '10/07/2026', ref);
  assert.equal(dueToday.level, 'warning');
  assert.equal(dueToday.daysRemaining, 0);

  const soon = getDueStatus('10/12/2026', '15/07/2026', ref);
  assert.equal(soon.level, 'warning');
  assert.equal(soon.daysRemaining, 5);

  const ok = getDueStatus('10/12/2026', '30/07/2026', ref);
  assert.equal(ok.level, 'ok');
  assert.equal(ok.daysRemaining, 20);
});

test('extractSheetInfo parses standard Google Sheets URLs with or without gid', () => {
  const info1 = extractSheetInfo('https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUv/edit#gid=987654');
  assert.deepEqual(info1, { spreadsheetId: '1AbCdEfGhIjKlMnOpQrStUv', gid: '987654' });

  const info2 = extractSheetInfo('https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUv/edit?usp=sharing');
  assert.deepEqual(info2, { spreadsheetId: '1AbCdEfGhIjKlMnOpQrStUv', gid: '0' });

  assert.equal(extractSheetInfo('https://example.com/not-a-sheet'), null);
});

test('parseCSV and mapSheetRowsToRecords handle quoted addresses and all 11 fields', () => {
  const csv = [
    'Mã khách hàng,Họ tên,Số tài khoản,Mã giải ngân,Dư nợ,Lãi dự kiến,Ngày giải ngân,Ngày lãi cuối,Ngày đến hạn gốc,Ngày đến hạn lãi,Địa chỉ',
    'KH001234,Nguyễn Văn Minh,1400205123456,GN2026-00108,"350.000.000","2.625.000",15/01/2026,15/06/2026,15/01/2027,15/07/2026,"Số 45 Trần Phú, Ba Đình, Hà Nội"',
    'KH001234,Nguyễn Văn Minh,1400205123456,GN2026-00492,120000000,960000,2026-05-01,2026-06-10,2027-05-01,2026-07-12,"Số 45 Trần Phú, Ba Đình, Hà Nội"',
  ].join('\r\n');

  const rows = parseCSV(csv);
  assert.equal(rows.length, 3);

  const records = mapSheetRowsToRecords(rows);
  assert.equal(records.length, 2);
  assert.equal(records[0].duNo, 350000000);
  assert.equal(records[0].laiDuKien, 2625000);
  assert.equal(records[0].diaChi, 'Số 45 Trần Phú, Ba Đình, Hà Nội');
  assert.equal(records[1].ngayGiaiNgan, '01/05/2026');

  const summary = summarizeCustomerLoans(records, new Date(2026, 6, 10));
  assert.equal(summary.loanCount, 2);
  assert.equal(summary.totalDuNo, 470000000);
  assert.equal(summary.totalLaiDuKien, 3585000);
  assert.equal(summary.totalObligation, 473585000);
  assert.equal(summary.overallStatus.level, 'warning');
});

test('recordsToCSV round-trips cleanly with UTF-8 BOM and escapeHtml blocks XSS', () => {
  const csv = recordsToCSV([
    {
      maKhachHang: 'KH1',
      hoTen: 'Trần Văn "B"',
      soTaiKhoan: '123',
      maGiaiNgan: 'GN1',
      duNo: 1000000,
      laiDuKien: 50000,
      ngayGiaiNgan: '01/01/2026',
      ngayLaiCuoi: '01/02/2026',
      ngayDenHanGoc: '01/01/2027',
      ngayDenHanLai: '01/03/2026',
      diaChi: 'Hà Nội, Việt Nam',
    },
  ]);
  assert.ok(csv.startsWith('\uFEFF'));
  const parsed = mapSheetRowsToRecords(parseCSV(csv));
  assert.equal(parsed[0].hoTen, 'Trần Văn "B"');
  assert.equal(parsed[0].diaChi, 'Hà Nội, Việt Nam');

  assert.equal(escapeHtml('<script>alert("xss")</script>'), '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
});
