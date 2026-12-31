# Cổng Tra Cứu Thông Tin Khách Hàng — Agribank

Website tĩnh tối giản, chuẩn hệ thống ngân hàng theo nhận diện màu đỏ đô Agribank (`#AE1C3F`), giúp khách hàng tra cứu nhanh thông tin khoản vay từ Google Sheets chỉ bằng **Mã khách hàng**, đi kèm **Tab Quản trị viên** để quản lý dữ liệu và tùy biến Logo / Banner trực quan.

## Tính năng chính

- **Màn hình tra cứu tối giản**: Tập trung duy nhất vào ô nhập `Mã khách hàng`, hỗ trợ chuẩn hóa mã thông minh (không phân biệt chữ hoa/thường, khoảng trắng thừa), tổng hợp tự động khi một khách hàng có nhiều mã giải ngân, hiển thị cảnh báo kỳ hạn (đang trong hạn / sắp đến hạn / quá hạn) và hỗ trợ **In phiếu tra cứu chuẩn A4**.
- **Hiển thị đầy đủ 11 trường thông tin**: Mã khách hàng, Họ tên, Số tài khoản, Mã giải ngân, Dư nợ, Lãi dự kiến, Ngày giải ngân, Ngày lãi cuối, Ngày đến hạn gốc, Ngày đến hạn lãi, Địa chỉ.
- **Tab Quản trị viên bảo mật**:
  - Quản lý danh sách khách hàng (Tìm kiếm, Thêm mới, Chỉnh sửa, Xóa, Xuất CSV).
  - Tùy chỉnh **Logo**, **Banner** (tải ảnh trực tiếp từ máy hoặc dán URL, bật/tắt, chỉnh chiều cao & chữ phủ), tông màu đỏ Agribank, tiêu đề hệ thống và đường dây nóng.
  - Cấu hình kết nối 3 chế độ: **Google Apps Script** (khuyến nghị, bảo mật & đồng bộ thời gian thực), **Link Google Sheets công khai** và **Dữ liệu mẫu (Demo)**.
- **Triển khai GitHub Pages tức thì**: Viết bằng HTML5, CSS3, JavaScript ES Modules thuần — siêu nhẹ, không cần bước build phức tạp, dễ đọc và dễ tùy biến.
- **Tương thích mọi thiết bị**: Responsive mượt mà từ điện thoại (`375px`) đến máy tính bảng và màn hình lớn (`1440px+`), đạt chuẩn tương phản WCAG AA+.

## Cấu trúc thư mục

```text
agribank-tra-cuu/
├── index.html                 # Trang chính (Tab Tra cứu & Tab Quản trị viên)
├── site-config.json           # Cấu hình mặc định khi deploy lên GitHub Pages
├── .nojekyll                  # Đảm bảo GitHub Pages phục vụ file tĩnh nguyên vẹn
├── assets/
│   └── agribank-logo.svg      # Logo vector mặc định
├── css/
│   ├── tokens.css             # Design tokens màu đỏ Agribank, typography, spacing
│   ├── base.css               # Reset, accessibility focus, print A4 stylesheet
│   ├── layout.css             # Header, banner, container, footer responsive
│   └── components.css         # Khung tra cứu, thẻ khoản vay, bảng quản trị, modal
├── js/
│   ├── app.js                 # Khởi tạo ứng dụng & điều hướng tab
│   ├── lookup-view.js         # Giao diện và luồng tra cứu khách hàng
│   ├── admin-view.js          # Giao diện quản trị dữ liệu, logo/banner & kết nối
│   ├── api.js                 # Lớp kết nối Google Apps Script / Sheets CSV / Demo
│   ├── config.js              # Quản lý cấu hình, áp dụng giao diện & nén ảnh
│   ├── formatters.js          # Định dạng tiền VNĐ, ngày tháng, CSV & trạng thái hạn
│   └── demo-data.js           # Dữ liệu mẫu thử nghiệm
├── gas/
│   └── Code.gs                # Mã Google Apps Script sẵn sàng dán vào Google Sheets
├── tests/
│   └── core.test.mjs          # Bộ kiểm thử tự động (Node.js)
└── docs/
    └── HUONG_DAN_CAI_DAT.md   # Hướng dẫn kết nối Google Sheets & deploy GitHub Pages
```

## Chạy thử trên máy & Kiểm thử

Vì sử dụng ES Modules, hãy mở bằng máy chủ tĩnh bất kỳ (VS Code Live Server, Python, hoặc Node):

```bash
# Chạy máy chủ xem trước
python -m http.server 8080

# Chạy bộ kiểm thử tự động
node --test tests/core.test.mjs
```

Mật khẩu mặc định của Tab Quản trị viên ở chế độ Demo: `agribank2026`.

Xem hướng dẫn chi tiết kết nối Google Sheets thật và đưa lên GitHub Pages tại [`docs/HUONG_DAN_CAI_DAT.md`](docs/HUONG_DAN_CAI_DAT.md).
