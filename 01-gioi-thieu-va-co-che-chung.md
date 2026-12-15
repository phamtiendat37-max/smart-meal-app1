# Phần 1: Bếp Sinh Viên là gì & Cơ chế vận hành cốt lõi

## 1. Bếp Sinh Viên là gì và dành cho ai?
**Bếp Sinh Viên** là trang web hỗ trợ lập kế hoạch bữa ăn, tính toán giỏ đi chợ, quản lý nguyên liệu tồn trong tủ lạnh và theo dõi chi tiêu ăn uống hằng ngày dành riêng cho sinh viên hoặc người trẻ tự nấu ăn tại phòng trọ, ký túc xá.

Khẩu hiệu xuyên suốt của trang web là **"Ăn đủ bữa, vừa túi tiền"** và **"Dùng hết trước, mua thêm sau"**. Thay vì tách rời việc chọn món ăn với túi tiền và tủ lạnh, Bếp Sinh Viên kết nối cả ba yếu tố trong cùng một kế hoạch thống nhất: từ khoản ngân sách đầu kỳ, khẩu vị và dị ứng cá nhân, nguyên liệu đang còn ở nhà cho tới bữa cơm mỗi ngày.

## 2. Web giải quyết những vấn đề thực tế nào cho sinh viên?
- **Bớt đắn đo "Hôm nay ăn gì?"**: Không phải nghĩ lại từ đầu trước mỗi bữa ăn nhờ kho danh mục 77 món ăn sinh viên gần gũi, dễ chế biến kèm hướng dẫn nấu từng bước và 65 loại nguyên liệu phổ biến.
- **Đi chợ vừa đủ, tránh mua thừa hoặc thiếu**: Hệ thống tự động cộng gộp định lượng nguyên liệu cần dùng cho các bữa ăn trong đợt, trừ đi phần nguyên liệu còn hạn sử dụng trong tủ lạnh rồi mới tính ra lượng cần mua thêm tại cửa hàng.
- **Tránh bỏ quên đồ ăn hỏng trong tủ lạnh**: Theo dõi hạn dùng còn lại của từng lô nguyên liệu, ưu tiên dùng lô sắp hết hạn trước và phát cảnh báo nhắc dùng sớm.
- **Kiểm soát tiền ăn để không hụt ngân sách cuối kỳ**: Đối chiếu trực quan giữa số tiền đã chi và thời gian đã trôi qua, tính rõ định mức có thể chi cho mỗi ngày còn lại và lưu lại lịch sử từng lần đi chợ.
- **Duy trì động lực tự nấu ăn mỗi tuần**: Ghi nhận chuỗi ngày ghé thăm, chuỗi ngày tự nấu, tiến độ mục tiêu bữa ăn trong tuần và trao các huy hiệu thành tích khi người dùng giữ nhịp sinh hoạt đều đặn.

## 3. Nguyên lý cốt lõi: Kế hoạch *n* ngày — Đề xuất cuốn chiếu từng đợt 3 ngày
Đây là quy tắc vận hành quan trọng nhất của Bếp Sinh Viên:
- **Tổng độ dài kế hoạch (*n* ngày)**: Khi bắt đầu, người dùng tự quyết định tổng số ngày muốn lập kế hoạch (từ 1 đến 365 ngày, phổ biến là 7 ngày, 10 ngày, 14 ngày hoặc 30 ngày) và tổng số tiền dành cho cả kỳ đó.
- **Đề xuất thực đơn và giỏ mua sắm theo từng đợt tối đa 3 ngày**: Dù kế hoạch kéo dài bao nhiêu ngày, hệ thống chỉ sinh thực đơn chi tiết và kiểm chứng giỏ đi chợ cửa hàng cho **từng đợt tối đa 3 ngày một lần** (ví dụ: Đợt 1 gồm Ngày 1–3; sau khi đi qua Đợt 1 mới tiếp tục đề xuất Đợt 2 gồm Ngày 4–6; rồi Ngày 7–9…).
- **Vì sao chỉ đề xuất từng đợt 3 ngày?**:
  1. Thịt cá, đậu hũ và rau xanh bảo quản trong tủ lạnh nhỏ của sinh viên chỉ giữ độ tươi tốt nhất trong khoảng 2–3 ngày.
  2. Đi chợ theo từng chặng ngắn giúp hệ thống tận dụng chính xác phần nguyên liệu còn dư của đợt trước để khấu trừ cho đợt tiếp theo.
  3. Nếu một đợt lỡ chi nhiều hơn hoặc tiết kiệm hơn dự kiến, các đợt 3 ngày kế tiếp sẽ tự động cân đối lại theo số tiền thực tế còn lại trong quỹ.
- **Quy tắc 1 ngày — 1 nhóm nguyên liệu chính (xoay nhóm trong đợt 3 ngày)**:
  - Trong **cùng một ngày**, tất cả các bữa ăn (Bữa sáng, Bữa trưa, Bữa tối) đều sử dụng **chung 1 nhóm nguyên liệu chính** (ví dụ: ngày thịt heo, ngày gà, ngày cá, ngày trứng hoặc ngày đậu hũ). Cách sắp xếp này giúp sinh viên mua nguyên gói thực phẩm tươi và dùng gọn trong ngày, không bị dư thừa lẻ tẻ hay tốn tiền mua nhiều loại thịt cá cùng lúc.
  - Giữa **các ngày khác nhau trong cùng đợt 3 ngày**, hệ thống tự động xoay sang những nhóm nguyên liệu chính khác nhau để thực đơn đa dạng và không bị ngán.

## 4. Quy trình sử dụng trọn vẹn từ đầu tới cuối
1. **Bước 1 — Thiết lập kế hoạch**: Nhập tổng ngân sách, tổng số ngày (*n*), số bữa mỗi ngày (2 hoặc 3 bữa), mức dinh dưỡng, sở thích, nguyên liệu dị ứng, nguyên liệu sẵn có trong tủ lạnh và xác nhận địa chỉ nơi ở.
2. **Bước 2 — Duyệt đề xuất 3 ngày đầu**: Hệ thống tìm tổ hợp thực đơn và cửa hàng bán nguyên liệu quanh khu vực sao cho khớp khẩu vị, hạn bảo quản và ngân sách, sau đó người dùng bấm áp dụng.
3. **Bước 3 — Đi chợ & Ghi nhận thực chi**: Mở danh sách đi chợ của đợt 3 ngày, đi mua thực phẩm ngoài thực tế rồi quay lại xác nhận giỏ và nhập số tiền **Thực chi**. Nguyên liệu mua về tự động được nhập vào tủ lạnh trên web, còn tiền thực chi được trừ vào ngân sách.
4. **Bước 4 — Nấu ăn & Đánh giá mỗi ngày**: Xem công thức chế biến, đánh dấu món/bữa **Đã nấu** và chấm điểm từ 1 đến 5 sao để tăng tiến độ mục tiêu tuần và chuỗi tự nấu.
5. **Bước 5 — Chuyển sang đợt 3 ngày tiếp theo & Xem thống kê**: Khi sang chặng ngày mới của kỳ kế hoạch, tiếp tục bấm tìm phương án cho đợt 3 ngày kế tiếp và theo dõi biểu đồ chi tiêu ở phần Ngân sách / Lịch sử.
