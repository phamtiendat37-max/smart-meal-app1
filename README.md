# Bếp Sinh Viên

Website gồm giao diện HTML/CSS/JavaScript, API Python và hai database SQLite riêng: xác thực và dữ liệu nghiệp vụ.

## Chạy website

Cần Python 3.9 trở lên, không cần cài thêm thư viện. Mở terminal trong thư mục `Project AI Assistant` rồi chạy:

```powershell
python run_local.py
```

Mở **http://127.0.0.1:8000**. Nếu cổng 8000 đã được dùng:

```powershell
python run_local.py --port 8001
```

Sau đó mở **http://127.0.0.1:8001**. Dùng đúng địa chỉ `127.0.0.1` và cổng đã chọn.

### Tài khoản đăng nhập dùng chung

- Email: `demo@example.com`
- Mật khẩu: `demo123456`

Repository có sẵn database trong `var/`. Sau khi clone và chạy server, nhóm có thể đăng nhập bằng tài khoản trên. Nếu cần tài khoản khác, xem mục “Tài khoản”.

## Cấu trúc thư mục

```text
Project AI Assistant/
├── assets/
│   ├── fonts/
│   ├── images/
│   └── favicon.svg
├── backend/
│   ├── data/
│   │   └── catalog.sqlite3
│   ├── accounts.py
│   ├── application.py
│   ├── catalog_import.py
│   ├── manage_account.py
│   ├── ingredient_catalog.py
│   └── migrations.py
├── css/
├── js/
├── var/
│   ├── auth.sqlite3
│   └── application.sqlite3
├── index.html
├── login.html
├── dashboard.html
├── run_local.py
└── README.md
```

### Chức năng từng thư mục

| Thư mục | Chứa gì và dùng để làm gì? |
| --- | --- |
| `assets/` | Tài nguyên hiển thị của website: hình ảnh, font chữ và favicon (biểu tượng trên tab trình duyệt). Không chứa thông tin tài khoản. |
| `assets/fonts/` | Font Be Vietnam Pro dùng cho giao diện, giúp website hiển thị chữ thống nhất mà không cần tải font từ dịch vụ bên ngoài. |
| `assets/images/` | Ảnh trang chủ và ảnh bữa ăn. Thêm hoặc thay ảnh tại đây rồi cập nhật đường dẫn tương ứng. |
| `backend/` | Code Python chạy trên server. Xác thực người dùng, kiểm tra dữ liệu và quyền truy cập, xử lý kế hoạch/ngân sách, đọc và ghi SQLite. Trình duyệt không được tải trực tiếp thư mục này. |
| `backend/data/` | Database danh mục dùng chung `catalog.sqlite3`, chỉ chứa món, nguyên liệu, công thức và cửa hàng; không chứa tài khoản hay dữ liệu cá nhân. Dùng để khởi tạo database ứng dụng mới cho thành viên trong nhóm. Khi `application.sqlite3` đã có món, website không đọc lại database khởi tạo. Không phụ thuộc Excel hoặc JSON. |
| `css/` | Code định dạng giao diện: màu sắc, font, bố cục, khoảng cách, responsive và hiệu ứng. `style.css` là phần chung; `home.css`, `dashboard.css`, `menu.css`, `chatbot.css` phục vụ từng khu vực. |
| `js/` | Code chạy trong trình duyệt: xử lý thao tác, hiệu ứng, gọi API và hiển thị dữ liệu server trả về. `account.js`, `login.js` phụ trách đăng nhập; `api.js` gọi API; `catalog.js` giữ dữ liệu danh mục vừa tải để hiển thị; `app.js`, `planner-ui.js`, `menu-ui.js`, `menu-planner.js` phục vụ dashboard; `chat.js` phục vụ chat; `home.js`, `home-effects.js` phục vụ trang chủ. Dữ liệu tải về có thể tồn tại trong bộ nhớ khi mở trang, nhưng database mới là nơi lưu chính. |
| `var/` | Database SQLite được chia sẻ trong repository để nhóm có sẵn dữ liệu khi clone. `auth.sqlite3` chứa tài khoản và phiên đăng nhập; `application.sqlite3` chứa danh mục, kế hoạch, kho và lịch sử theo tài khoản. Server không phục vụ các file này trực tiếp qua HTTP. Thay đổi trên mỗi máy không tự đồng bộ; thống nhất trước khi cập nhật database lên Git. |

### Các file nằm ngoài thư mục

| File | Vai trò |
| --- | --- |
| `index.html` | Trang chủ giới thiệu website. |
| `login.html` | Giao diện đăng nhập bằng email và mật khẩu. |
| `dashboard.html` | Khung giao diện ứng dụng sau đăng nhập; dữ liệu được tải qua API. |
| `run_local.py` | Điểm khởi chạy server cục bộ, phục vụ tài nguyên frontend và các API, kết nối hai database. |
| `README.md` | Hướng dẫn cấu trúc, chạy website, quản lý tài khoản và kiểm tra dự án. |
| `.gitignore` | Bỏ qua thông tin cấu hình riêng, ghi chú cá nhân, file test và bộ nhớ đệm. Các file `var/*.sqlite3` được đưa lên Git; file nhật ký SQLite vẫn được bỏ qua. |

Luồng hoạt động: **HTML/CSS/JS trong trình duyệt → API Python → database SQLite → API trả dữ liệu về giao diện**. Muốn sửa giao diện thì vào `css/`, `js/` hoặc HTML; muốn sửa quy tắc xử lý và cách lưu dữ liệu thì vào `backend/`; muốn xem dữ liệu đang lưu thì mở file trong `var/` bằng DB Browser for SQLite.


## Database

- `var/auth.sqlite3`: tài khoản, mật khẩu đã băm và phiên đăng nhập.
- `var/application.sqlite3`: danh mục và dữ liệu riêng của từng tài khoản.
- `backend/data/catalog.sqlite3`: danh mục chung để khởi tạo máy mới, được đưa lên Git. Có 77 món và 65 nguyên liệu, không chứa tài khoản.
- Excel và JSON không được dùng làm nguồn dữ liệu khi chạy. Khi database ứng dụng đã có món, server không nhập lại danh mục khởi tạo.

Mở DB Browser → Open Database → `var/application.sqlite3` → Browse Data. Để xem món, chọn `dishes`. Database nghiệp vụ có **14 bảng ứng dụng**, một view tự tính và bảng `sqlite_sequence` của SQLite.

### Các bảng phục vụ chức năng thật

| Bảng | Tác dụng |
| --- | --- |
| `dishes` | 77 món: ID số, tên, chi phí tham khảo, ảnh, hướng dẫn nấu, mô tả, hai cột nguyên liệu chính/phụ kèm lượng. |
| `ingredients` | 65 nguyên liệu: tên, đơn vị tồn kho, lượng mỗi gói, giá gói, hạn dùng, trạng thái có giá và nhóm thực phẩm dùng lọc món. |
| `recipe_ingredients` | Nguyên liệu của từng món, vai trò chính/phụ, số lượng và lượng quy đổi để mua/trừ kho. Đây là nơi sửa công thức chi tiết. |
| `stores` | Điểm mua, khu vực, khoảng cách và hệ số giá dùng trong màn hình so sánh nơi mua. Chưa phải dữ liệu khảo sát thực tế. |
| `account_settings` | Cài đặt tài khoản và phiên bản dữ liệu. Phiên bản giúp phát hiện hai tab sửa cùng dữ liệu cũ. |
| `favorites` | Các món yêu thích của từng tài khoản. |
| `plans` | Ngân sách, ngày hiện tại, sở thích, nguyên liệu không thích/dị ứng và các ngày đã chốt. `completed_at` lưu thời điểm hoàn tất; NULL là chưa hoàn tất. |
| `plan_meals` | Món đã chọn theo ngày và bữa. `slot=0/1/2` tương ứng sáng/trưa/tối. |
| `inventory_lots` | Tồn kho theo lô, số lượng và hạn dùng; ưu tiên dùng lô sắp hết hạn. |
| `purchases` | Dự chi, thực chi và món tại thời điểm mua, để tính tiền còn lại và xem lịch sử. |
| `purchase_items` | Các nguyên liệu và lượng thực mua của mỗi giao dịch. Ghi mua tăng kho. |
| `day_consumptions` | Lượng đã dùng theo lô trong mỗi ngày; trừ kho và ngăn xác nhận dùng hai lần. |
| `chat_messages` | Lịch sử chat riêng từng tài khoản. Phản hồi hiện theo quy tắc, chưa kết nối AI. |
| `feedback` | Phản hồi người dùng đã gửi. Chưa gửi qua email/Zalo. |

### Các cột công thức cần dùng

`recipe_ingredients` có 8 cột:

| Cột | Dùng để làm gì? |
| --- | --- |
| `dish_id` | ID món. |
| `ingredient_id` | ID nguyên liệu. |
| `position` | Thứ tự hiển thị trong món; cùng `dish_id` tạo khóa chính. |
| `role` | `main` là chính, `secondary` là phụ. Một món có thể có nhiều nguyên liệu chính. |
| `name` | Tên dùng trong công thức, giữ được cách gọi như hành hoa/hành lá. |
| `quantity` | Lượng dùng cho một khẩu phần. |
| `unit` | Đơn vị của lượng dùng. |
| `stock_quantity` | Lượng quy đổi về đơn vị trong `ingredients.unit` để tính mua và trừ kho. Ví dụ 1 nhánh hành tương ứng 5 g. |

Hai cột `dishes.main_ingredients` và `dishes.secondary_ingredients` tự cập nhật bằng trigger khi sửa dòng công thức. Không sửa trực tiếp các cột tổng hợp này.

`dish_ingredients` là **view tự tính** tổng `stock_quantity` theo món/nguyên liệu. Khi công thức thay đổi, nhu cầu đi chợ cập nhật theo. Không chỉnh dữ liệu trực tiếp trong view.

`sqlite_sequence` do SQLite quản lý ID tăng dần. Không xóa hoặc sửa bằng tay. Các index khóa chính/duy nhất bảo đảm không lặp dữ liệu; `one_active_plan` bảo đảm mỗi tài khoản chỉ có một kế hoạch đang hoạt động.

## Tài khoản

Tạo hoặc đặt lại tài khoản bằng lệnh sau; mật khẩu được nhập kín trong terminal:

```powershell
python -B -m backend.manage_account --email tenban@example.com --name "Tên của bạn"
```

Email và mật khẩu được quản lý ở backend. Tài khoản mới chưa có kho, ngân sách hoặc lịch sử.

### Khôi phục mật khẩu (Quên mật khẩu qua email Resend OTP)

Tính năng khôi phục mật khẩu được tích hợp trực tiếp trên giao diện [login.html](file:///D:/Hoc/KHTN/TDTT/LAB/ProjectWebsite/Family-guy-private/Project%20AI%20Assistant/login.html):
- **Luồng hoạt động**: Quên mật khẩu → Nhập email → Nhận mã OTP 6 chữ số qua Resend → Xác minh mã → Đặt mật khẩu mới.
- **Bảo mật**:
  - Mã OTP 6 chữ số sinh bằng `secrets`, băm SHA-256 kèm salt ngẫu nhiên, hạn 5 phút.
  - Giới hạn: Tối đa 5 lần thử sai cho mỗi mã, thời gian chờ gửi lại (cooldown) 60 giây.
  - Quyền reset ngắn hạn (15 phút), chỉ dùng 1 lần, tự động thu hồi toàn bộ phiên đăng nhập cũ sau khi đổi mật khẩu thành công.
  - Chống dò quét tài khoản (Anti-enumeration) trả phản hồi nhất quán.
- **Cấu hình (.env)**:
  - `RESEND_API_KEY`: API Key lấy từ dashboard Resend.
  - `RESEND_FROM_EMAIL`: Địa chỉ email người gửi (mặc định: `Bếp Sinh Viên <onboarding@resend.dev>`).
  - `RESEND_TEST_EMAIL`: Email dùng thử trong chế độ Sandbox của Resend.
- **Kiểm thử tự động**:
  ```powershell
  python test_password_reset.py
  python test_auth_integrity.py
  ```
