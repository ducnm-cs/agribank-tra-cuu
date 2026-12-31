# Hướng Dẫn Cài Đặt Google Sheets & Triển Khai GitHub Pages

Tài liệu này hướng dẫn từng bước để kết nối file Google Sheets thật của bạn với **Cổng Tra Cứu Thông Tin Khách Hàng Agribank** và đưa website lên **GitHub Pages** miễn phí.

---

## Phần 1: Chuẩn bị cấu trúc file Google Sheets

Tạo một bảng tính Google Sheets (tên trang tính gợi ý: `KhachHang`) với **hàng đầu tiên (Row 1)** gồm 11 cột:

| Cột | Tiêu đề chuẩn | Ví dụ dữ liệu |
|---|---|---|
| A | `Mã khách hàng` | `KH001234` |
| B | `Họ tên` | `Nguyễn Văn Minh` |
| C | `Số tài khoản` | `1400205123456` |
| D | `Mã giải ngân` | `GN2026-00108` |
| E | `Dư nợ` | `350000000` |
| F | `Lãi dự kiến` | `2625000` |
| G | `Ngày giải ngân` | `15/01/2026` |
| H | `Ngày lãi cuối` | `15/06/2026` |
| I | `Ngày đến hạn gốc` | `15/01/2027` |
| J | `Ngày đến hạn lãi` | `15/07/2026` |
| K | `Địa chỉ` | `Số 45 Trần Phú, Ba Đình, Hà Nội` |

> **Lưu ý:**
> - Nếu một khách hàng có **nhiều mã giải ngân**, chỉ cần thêm nhiều dòng có cùng `Mã khách hàng`. Hệ thống sẽ tự động gộp tổng dư nợ, tổng lãi dự kiến và hiển thị chi tiết từng khoản vay rõ ràng.
> - Website tự nhận diện linh hoạt tên cột (không phân biệt hoa/thường hay dấu cách thừa) và hỗ trợ nhiều định dạng số tiền (`350000000` hoặc `350.000.000`) và ngày tháng (`dd/mm/yyyy` hoặc `yyyy-mm-dd`).

---

## Phần 2: Kết nối Google Sheets (Chọn 1 trong 2 cách)

### Cách 1: Google Apps Script (**Khuyến nghị — Bảo mật cao & Admin đồng bộ**)

Ưu điểm:
- **Bảo mật dữ liệu khách hàng**: Khách chỉ nhận đúng thông tin của mã họ nhập; toàn bộ danh sách bảng tính **không bao giờ** bị tải về trình duyệt khách.
- **Quản trị toàn diện**: Có thể thêm/sửa/xóa bản ghi và cập nhật Logo/Banner ngay trên tab **Quản trị viên**, tự động đồng bộ tới tất cả khách hàng qua sheet `CauHinhWebsite`.

Các bước thực hiện:
1. Mở file Google Sheets của bạn.
2. Chọn menu **Tiện ích mở rộng (Extensions) → Apps Script**.
3. Xóa mã mặc định, mở file [`gas/Code.gs`](../gas/Code.gs) trong dự án này và dán toàn bộ vào trình soạn thảo Apps Script.
4. Sửa dòng `const ADMIN_PIN = 'agribank2026';` thành mật khẩu quản trị riêng của bạn.
5. Nhấn **Lưu (Ctrl + S)**.
6. Nhấn nút **Triển khai (Deploy) → Tùy chọn triển khai mới (New deployment)**:
   - Chọn loại (biểu tượng bánh răng): **Ứng dụng web (Web app)**.
   - **Thực thi với tư cách (Execute as)**: `Tôi (Me)`.
   - **Ai có quyền truy cập (Who has access)**: `Bất kỳ ai (Anyone)`.
7. Nhấn **Triển khai**, cấp quyền truy cập cho Google Sheet của bạn, sau đó sao chép **URL ứng dụng web** (có dạng `https://script.google.com/macros/s/.../exec`).
8. Mở website → vào tab **Quản trị viên** → tab **Kết nối Google Sheets** → chọn **Google Apps Script** → dán URL vừa sao chép → nhấn **Kiểm tra kết nối** → **Lưu cấu hình kết nối**.

### Cách 2: Link Google Sheets công khai (Chỉ đọc — Cài trong 10 giây)

> Chỉ nên dùng khi test nhanh hoặc dữ liệu không yêu cầu che giấu giữa các dòng.

1. Trong Google Sheets, nhấn nút **Chia sẻ (Share)** → chọn **Bất kỳ ai có đường liên kết → Người xem (Viewer)**.
2. Sao chép đường link của Google Sheets.
3. Vào tab **Quản trị viên → Kết nối Google Sheets** → chọn **Link Google Sheets công khai** → dán link → nhấn **Kiểm tra kết nối** → **Lưu cấu hình kết nối**.

---

## Phần 3: Triển khai lên GitHub Pages

1. Sau khi cấu hình xong kết nối và giao diện (Logo/Banner) trên tab **Quản trị viên**, nhấn nút **Tải `site-config.json`** ở góc trên bảng quản trị.
2. Ghi đè file `site-config.json` tải về vào thư mục gốc của dự án (file này **không chứa mật khẩu quản trị**, an toàn để đưa lên GitHub công khai).
3. Đẩy toàn bộ mã nguồn lên một kho (Repository) trên GitHub:
   ```bash
   git init
   git add .
   git commit -m "Deploy Agribank customer lookup portal"
   git branch -M main
   git remote add origin https://github.com/<ten-tai-khoan>/<ten-repo>.git
   git push -u origin main
   ```
4. Trên GitHub, vào **Settings → Pages**:
   - **Source**: `Deploy from a branch`
   - **Branch**: `main` / thư mục `/ (root)`
   - Nhấn **Save**.
5. Sau khoảng 1 phút, website sẽ hoạt động tại địa chỉ `https://<ten-tai-khoan>.github.io/<ten-repo>/`.

> Từ thời điểm này, nếu bạn dùng chế độ **Google Apps Script**, mọi thay đổi về dữ liệu khách hàng hay Logo/Banner thực hiện trên tab **Quản trị viên** sẽ tự động có hiệu lực ngay với tất cả khách hàng mà không cần đẩy lại code lên GitHub!
