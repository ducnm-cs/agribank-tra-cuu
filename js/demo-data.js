/**
 * Realistic Vietnamese Agribank Sample Dataset (Demo Mode)
 * Uses relative dates from today so status badges (Đang trong hạn / Sắp đến hạn / Quá hạn)
 * always display meaningfully during preview and testing.
 */

function offsetDateVN(daysFromToday) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
}

export function createInitialDemoRecords() {
  return [
    {
      id: 'demo_1',
      maKhachHang: 'KH001234',
      hoTen: 'Nguyễn Văn Minh',
      soTaiKhoan: '1400205123456',
      maGiaiNgan: 'GN2026-00108',
      duNo: 350000000,
      laiDuKien: 2625000,
      ngayGiaiNgan: offsetDateVN(-180),
      ngayLaiCuoi: offsetDateVN(-15),
      ngayDenHanGoc: offsetDateVN(185),
      ngayDenHanLai: offsetDateVN(15),
      diaChi: 'Số 45 đường Trần Phú, Phường Điện Biên, Quận Ba Đình, Hà Nội',
    },
    {
      id: 'demo_2',
      maKhachHang: 'KH001234',
      hoTen: 'Nguyễn Văn Minh',
      soTaiKhoan: '1400205123456',
      maGiaiNgan: 'GN2026-00492',
      duNo: 120000000,
      laiDuKien: 960000,
      ngayGiaiNgan: offsetDateVN(-60),
      ngayLaiCuoi: offsetDateVN(-25),
      ngayDenHanGoc: offsetDateVN(305),
      ngayDenHanLai: offsetDateVN(5),
      diaChi: 'Số 45 đường Trần Phú, Phường Điện Biên, Quận Ba Đình, Hà Nội',
    },
    {
      id: 'demo_3',
      maKhachHang: 'KH005678',
      hoTen: 'Trần Thị Thu Hương',
      soTaiKhoan: '3100205789012',
      maGiaiNgan: 'GN2025-08821',
      duNo: 850000000,
      laiDuKien: 6375000,
      ngayGiaiNgan: offsetDateVN(-340),
      ngayLaiCuoi: offsetDateVN(-26),
      ngayDenHanGoc: offsetDateVN(25),
      ngayDenHanLai: offsetDateVN(4),
      diaChi: 'Thôn Đông Mỹ, Xã Đông Anh, Huyện Đông Anh, Hà Nội',
    },
    {
      id: 'demo_4',
      maKhachHang: 'KH009012',
      hoTen: 'Lê Hoàng Nam',
      soTaiKhoan: '6220205345678',
      maGiaiNgan: 'GN2025-04115',
      duNo: 210000000,
      laiDuKien: 1890000,
      ngayGiaiNgan: offsetDateVN(-390),
      ngayLaiCuoi: offsetDateVN(-34),
      ngayDenHanGoc: offsetDateVN(90),
      ngayDenHanLai: offsetDateVN(-3),
      diaChi: '128 Nguyễn Huệ, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh',
    },
    {
      id: 'demo_5',
      maKhachHang: 'KH003456',
      hoTen: 'Phạm Quốc Bảo',
      soTaiKhoan: '2000205998877',
      maGiaiNgan: 'GN2026-01230',
      duNo: 500000000,
      laiDuKien: 3750000,
      ngayGiaiNgan: offsetDateVN(-45),
      ngayLaiCuoi: offsetDateVN(-15),
      ngayDenHanGoc: offsetDateVN(320),
      ngayDenHanLai: offsetDateVN(16),
      diaChi: 'Số 18 Lê Lợi, Phường Thạch Thang, Quận Hải Châu, Đà Nẵng',
    },
  ];
}
