# Quy tắc làm việc nhóm — Bếp Sinh Viên

Thành viên: **Dũng, Trí, Vĩ, Đạt, Phúc, Danh, Kiên**.

Áp dụng cho ứng dụng trong `Project AI Assistant/` và các thư mục con.

## Bắt đầu và bàn giao

- Đọc `Project AI Assistant/PROGESS.md` trước: trạng thái nhánh, tính năng đã tích hợp, dữ liệu, kiểm tra và phần còn dở. Chỉ đọc thêm source liên quan đến công việc; tài liệu bàn giao không thay thế việc kiểm tra đoạn code sắp sửa.
- Kiểm tra `git status`, nhánh hiện tại, HEAD và `git worktree list` trước khi sửa. Không ghi đè thay đổi chưa commit của người khác. Mỗi thành viên dùng nhánh riêng; dùng worktree khi cần xem hoặc thử nhánh khác.
- Sau MỖI lần thay đổi code, dữ liệu, cấu hình hoặc tài liệu, phải cập nhật PROGESS.md trong cùng lượt làm việc (kể cả thay đổi nhỏ, chưa hoàn thành hoặc bị chặn). Ghi rõ yêu cầu, file/phần đã sửa, tác động tới tính năng thành viên, kiểm tra thực tế, phần chưa kiểm tra/còn dở và trạng thái commit/push. Không đợi đến khi người dùng nhắc.
- Cuối việc cập nhật PROGESS.md: đã sửa gì, file nào, ai sở hữu tính năng, kiểm tra thực tế, giới hạn, còn gì chưa xong, đã commit/push hay chưa. Không ghi “đã kiểm tra” khi mới đọc code.
- README dành cho nhóm: cách chạy, cấu trúc, API/database cần dùng. Ghi chú cá nhân vào Notes.md hoặc docsm/; các thư mục này đang bị ignore. PROGESS.md và AGENTS.md nằm ở gốc Project AI Assistant/, là tài liệu chung cần theo dõi bằng Git và đưa lên GitHub. docs/, docsm/ và Notes.md vẫn giữ local.
- Chỉ sửa README.md khi người dùng yêu cầu rõ. Nếu README có thay đổi local từ phiên/người khác, giữ nguyên; không tự ghi đè hoặc đưa vào commit của công việc khác.

## Tôn trọng tính năng và gộp nhánh

- Khung ban đầu của Dũng có thể thay đổi theo tính năng thành viên. Giữ thuật toán và hành vi của người làm tính năng; ưu tiên adapter API/database ở ranh giới tích hợp. Không viết lại tính năng người khác chỉ để hết conflict.
- Trước khi gộp, trình bày khác biệt, phạm vi file và cách giữ tính năng. Chỉ thực hiện gộp khi đã được giao/duyệt; không xin lại xác nhận cho bước đã được cho phép.
- Không tự force-push, reset --hard, clean, xóa nhánh hoặc bỏ thay đổi của đồng đội. Không tự commit/push khi chỉ được yêu cầu kiểm tra hoặc sửa local.
- SQLite là file nhị phân: không chọn nguyên file ours/theirs một cách mù quáng. Sao lưu bằng SQLite backup, so sánh schema/dữ liệu, áp dụng migration có kiểm tra. Giữ dữ liệu tài khoản khác và dữ liệu danh mục hiện có.
- Vĩ sở hữu form thiết lập, bộ chọn và luồng lưu; Kiên sở hữu policy đề xuất cùng nhóm nguyên liệu chính theo ngày và xoay nhóm trong chu kỳ. Kiên đã được tích hợp lại theo yêu cầu, qua backend/meal_suggest.py và autoSuggest. Trí xử lý nguyên liệu/công thức theo sở thích; Phúc xử lý tài khoản/OTP; Danh xử lý ngân sách/lịch sử mua. Không chép đè khung/database từ nhánh Kiên cũ. Xem PROGESS để biết giới hạn tích hợp.

## Dữ liệu và hợp đồng tích hợp

- Stack hiện tại: HTML/CSS/JS thuần, Python stdlib, SQLite. Không tự chuyển framework hoặc thêm dependency/build system. Node đang phục vụ công cụ/kiểm tra, không phải database.
- `var/auth.sqlite3` lưu tài khoản/phiên; `var/application.sqlite3` lưu nghiệp vụ. Nhóm đã yêu cầu theo dõi cả hai trong Git: không ignore toàn bộ var hoặc thay bằng database trống.
- `backend/data/catalog.sqlite3` chỉ khởi tạo danh mục cho database mới. Dữ liệu đang chạy lấy từ application.sqlite3, không phụ thuộc Excel.
- Không nhúng tài khoản, mật khẩu hay dữ liệu cá nhân làm nguồn lưu chính trong HTML/CSS/JS. Không commit .env, khóa API hoặc session/token. Tài khoản dùng chung được nhóm công khai trong README là tài khoản thật trong SQLite.
- Mọi dữ liệu nghiệp vụ phải kiểm tra quyền theo account_id. Ghi qua API/backend, UI chỉ giữ trạng thái tạm và render kết quả đã được server xác nhận. Giữ version chống ghi đè; lỗi 409 cần tải lại trạng thái.
- ID món/nguyên liệu là số. Nguyên liệu chính/phụ dùng vai trò hiện có; sửa công thức cá nhân không làm mất công thức gốc của cả nhóm. Khi sửa schema phải cập nhật API, giao diện liên quan và tài liệu cùng lúc; dùng INSERT có tên cột.
- Nhịp mua mặc định **3 ngày khi có tủ lạnh**; chế độ không có tủ lạnh mua riêng **từng ngày**. Kế hoạch vẫn có 2 hoặc 3 bữa/ngày; cuối kỳ thiếu ngày chỉ tính ngày còn lại. Gom nhu cầu các món trong nhịp mua, trừ tồn kho một lần có xét hạn dùng khi có tủ lạnh, sau đó làm tròn gói mua. Chế độ không tủ lạnh bỏ qua tồn cũ và chỉ coi nguyên liệu của lần mua hôm nay là có sẵn trong ngày hôm đó.
- Mua chỉ cộng kho và ghi thực chi một lần; dùng nguyên liệu ghi riêng theo ngày. Không trừ ngân sách lần nữa lúc kết thúc ngày. Giữ nguyên thực đơn đã mua trong phạm vi hóa đơn đã bao phủ.
- Hóa đơn cũ không có coverage_end vẫn là dữ liệu mua theo ngày cũ; không tự suy diễn thành hóa đơn 3 ngày. Không sửa thuật toán đồng đội ngoài phạm vi được giao.
- Trang Lịch sử & Thống kê hiển thị trực tiếp các lần mua của toàn tài khoản (kỳ hiện tại và kỳ cũ), giữ 3 thẻ thống kê và bảng 5 cột; không giấu kỳ cũ sau nút mở kế hoạch lưu. Phần ngân sách vẫn tính riêng kỳ đang hoạt động. Lịch sử lấy từ API theo tài khoản, không lấy state của kỳ hiện tại để giả như đã có toàn bộ lịch sử.

## Giao diện chung

Nguồn chuẩn là `Project AI Assistant/css/style.css`; dùng CSS variables để trang mới hỗ trợ cả sáng và tối.

| Token | Sáng | Tối | Vai trò |
|---|---|---|---|
| --bg | #f7f8f4 | #142019 | Nền trang |
| --surface | #ffffff | #1d2c22 | Thẻ, form |
| --text | #203329 | #f0f5ee | Chữ chính |
| --muted | #526158 | #b4c6b7 | Chữ phụ |
| --green | #286342 | #9acda6 | CTA, link, nhấn |
| --green-hover | #1d4b31 | #b4dfbd | Hover CTA |
| --soft | #eaf2e8 | #2b4130 | Nền nhấn nhẹ |
| --line | #e2e7df | #3b5040 | Viền/phân cách |
| --amber / --amber-bg | #805218 / #fff4de | #f1cf8c / #493b23 | Cảnh báo |
| --red / --red-bg | #a13631 / #fcece8 | #f5b7b0 / #4e2b29 | Lỗi/nguy hiểm |

- Font: **Be Vietnam Pro**, file local trong assets/fonts; fallback Segoe UI, sans-serif. Không tải font mới cho từng trang. Body 14px, line-height 1.65; input/button kế thừa font.
- Thang chữ chung: h1 30px/650, tracking -0.035em; h2 20px/650, -0.02em; h3 16px/600; heading line-height 1.35; small 12px. Trang chủ có quy mô heading riêng trong home.css: không ép dashboard theo hero. Dùng `.number` cho số tiền để có tabular-nums.
- Vibe: bếp sinh viên Việt Nam, gần gũi, gọn, thực tế; nền trắng ngà và xanh lá trầm, ảnh món ăn, điểm vàng tiết chế. Tránh mỗi tính năng thành một template hoặc bảng màu riêng.
- Bo góc chuẩn `--radius:14px`; bóng `--shadow:0 12px 36px #163b2414`. Tái sử dụng `.panel`, `.btn`, `.btn.primary`, `.field`, `.table-wrap` và hệ icon SVG hiện có. CSS tính năng phải có phạm vi, không ghi đè toàn cục để sửa một trang.
- Phân cấp rõ, khoảng trắng đều, chỉ một CTA chính trong một nhóm thao tác. Lỗi đặt cạnh input hoặc vùng đang thao tác; không báo thành công trước khi API lưu xong.
- Bộ chọn nhiều món/nguyên liệu dùng ô tìm kiếm và danh sách gợi ý theo nội dung nhập; chỉ hiện thẻ đã chọn, có nút bỏ thẻ. Không trải toàn bộ danh mục thành bộ lọc dài. Hỗ trợ tìm không dấu, chọn nhiều mục, bàn phím và trạng thái không có kết quả; giữ ID/hợp đồng API hiện có.
- Kiểm tra desktop, tablet, mobile (gợi ý 1280/768/360px), chữ không bị cắt, bảng có cuộn ngang trong wrapper. Giữ focus bàn phím, label, contrast; vùng chạm đủ lớn. Hiệu ứng nhẹ, tôn trọng prefers-reduced-motion; không để parallax/hover chặn thao tác hay nội dung.

## Chạy và kiểm tra

Trong `Project AI Assistant`: `python -B run_local.py` rồi mở `http://127.0.0.1:8000`; cổng khác dùng `--port 8001`. Thay Python/backend cần khởi động lại server; reload trình duyệt không nạp lại module Python.

Các kiểm tra cá nhân ở tests/ đang được ignore, có thể không tồn tại trên máy thành viên khác. Bộ hiện tại gọn gồm 14 bài Python và 3 bài JavaScript; chạy chung bằng `python -B tests/run.py`, hoặc `--python-only` / `--ui-only`. Xem `tests/TESTING.md` để biết phạm vi. Tái sử dụng bài theo luồng tính năng, không thêm test trùng, kiểm tra chuỗi source hoặc cố định số dòng danh mục chỉ để tăng số lượng. Không lưu SQLite/JSON QA, script seed hoặc test bản cũ lẫn vào tests/. Database test phải ở thư mục tạm, khởi tạo từ catalog chung; không sao chép/ghi var/ và không nhận đường dẫn DB thật từ biến môi trường. Chọn kiểm tra phù hợp thay đổi; bổ sung integrity_check/foreign_key_check khi đổi SQLite, kiểm tra render khi đổi UI. Không tạo dữ liệu một tháng tự động lúc khởi động. Không chạy lại script seed lên dữ liệu đang dùng nếu chưa được yêu cầu.
