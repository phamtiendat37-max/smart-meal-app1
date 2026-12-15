# Phần 2: Giải thích chi tiết 8 khu vực chức năng chính trên Web

Sau khi đăng nhập, thanh điều hướng bên trái gồm 8 khu vực chức năng (riêng mục *Khám phá món ăn* có thể xem ngay từ trang chủ mà chưa cần đăng nhập):

## 1. Tổng quan
Màn hình trung tâm giúp nắm trọn nhịp sinh hoạt trong ngày qua 4 tầng thông tin:
- **Khối chào cá nhân hóa & Hành động ưu tiên**: Tự động chào theo tên người dùng và buổi trong ngày (Sáng, Trưa, Chiều, Tối), hiển thị đang ở ngày thứ mấy của kỳ kế hoạch, số bữa đã hoàn thành hôm nay và gợi ý đúng **1 việc cần làm tiếp theo** (ví dụ: lập kế hoạch mới, tìm phương án cho đợt 3 ngày, đi chợ, vào bếp nấu bữa kế tiếp hoặc xem tổng kết). Khi chưa có kế hoạch, trang hiển thị sẵn tối đa 3 món sinh viên dễ nấu kèm giá tham khảo để xem thử cách làm.
- **Nhịp bếp & Thói quen**:
  - **Chuỗi đăng nhập nổi lửa**: Ghi nhận số ngày liên tiếp người dùng mở web. Lần đầu truy cập mỗi ngày ngọn lửa sẽ bùng sáng chúc mừng và đổi màu theo 5 mốc: *Nhóm lửa* (1–2 ngày) → *Nổi lửa cam* (3–6 ngày) → *Lửa vàng* (7–29 ngày) → *Lửa đỏ rực* (30–99 ngày) → *Lửa huyền thoại* (từ 100 ngày trở lên). Hiệu ứng lửa này chỉ dành riêng cho chuỗi đăng nhập.
  - **Chuỗi tự nấu & Dải thói quen 7 ngày (Thứ 2 → Chủ Nhật)**: Tô sáng những ngày trong tuần hiện tại mà người dùng có đánh dấu bữa ăn tự nấu.
  - **Vòng tròn tiến độ Mục tiêu tuần**: Mặc định bằng **số bữa ăn mỗi ngày × 7** (kế hoạch 2 bữa/ngày tương ứng 14 bữa/tuần; 3 bữa/ngày tương ứng 21 bữa/tuần; cũng có thể nhờ Hỏi Bếp đặt mục tiêu tùy chỉnh từ 1 đến 28 bữa). Tiến độ tuần tự động làm mới vào đầu mỗi ngày Thứ Hai hằng tuần.
  - **5 Huy hiệu thành tích tự mở khóa**:
    1. *Khởi đầu vào bếp*: Hoàn thành bữa tự nấu đầu tiên.
    2. *Giữ lửa 3 ngày*: Duy trì chuỗi ngày tự nấu liên tiếp đạt từ 3 ngày.
    3. *Chạm mục tiêu tuần*: Đạt đủ số bữa tự nấu mục tiêu trong tuần.
    4. *Chi tiêu chuẩn chỉnh*: Có đợt đi chợ thực chi tiết kiệm hoặc bằng mức dự chi.
    5. *Đầu bếp đa dạng*: Tự nấu được nhiều món ăn phong phú khác nhau.
- **Tóm tắt ngân sách & Đừng quên trong tủ lạnh**: Xem nhanh tiền còn lại kèm vòng nhỏ *Tốc độ đốt tiền* và danh sách tối đa 3 nguyên liệu trong tủ lạnh sắp hết hạn hoặc đã hết hạn cần xử lý sớm.
- **Góc giữ chân, Tổng kết tuần & Thực đơn hôm nay**: Tôn vinh món ăn từng được người dùng chấm 4–5 sao (hoặc gợi ý món đổi gió hợp khẩu vị), kèm 3 con số tổng kết tuần (số bữa tự nấu, số món khác nhau đã nấu, số đợt đã đi chợ) và danh sách các bữa ăn hôm nay ở cuối trang.

## 2. Khám phá món ăn
- Cho phép tra cứu toàn bộ 77 món ăn sinh viên trong danh mục với hình ảnh, mô tả ngắn, chi phí ước tính cho một khẩu phần, danh sách nguyên liệu chính — nguyên liệu phụ kèm định lượng cụ thể và hướng dẫn các bước nấu chi tiết.

## 3. Thiết lập kế hoạch
Nơi khởi tạo kế hoạch ăn uống mới hoặc điều chỉnh thông số của kế hoạch đang chạy:
- **Ngân sách & Thời lượng**: Nhập tổng ngân sách cho cả kỳ và tổng số ngày thực hiện (*n* ngày). Nếu đang sửa kế hoạch dở dang, ngân sách mới không được thấp hơn số tiền đã chi và số ngày không được nhỏ hơn ngày hiện tại.
- **Số bữa mỗi ngày**: Chọn **2 bữa/ngày** (gồm *Bữa trưa* và *Bữa tối*) hoặc **3 bữa/ngày** (gồm *Bữa sáng*, *Bữa trưa* và *Bữa tối*).
- **Mức dinh dưỡng**: Chọn *Tiêu chuẩn*, *Tăng đạm +25%* hoặc *Tăng đạm +50%* tùy nhu cầu vận động.
- **Khẩu vị, Dị ứng & Món yêu thích**: Chọn ưu tiên *Ăn chay* hoặc *Nhiều rau*; đánh dấu các nguyên liệu bị dị ứng hoặc không ăn được (nếu món chứa nguyên liệu chính bị dị ứng sẽ được loại bỏ hoàn toàn; nếu nguyên liệu bị kiêng chỉ là thành phần phụ thì công thức món sẽ tự động lược bỏ thành phần phụ đó); đánh dấu các món yêu thích để được ưu tiên gợi ý.
- **Tủ lạnh ban đầu & Địa chỉ nơi ở**: Khai báo các nguyên liệu đang có sẵn ở phòng và xác nhận địa chỉ cư trú để hệ thống tìm cửa hàng thực phẩm phù hợp gần nơi ở cho đợt 3 ngày đầu tiên.

## 4. Thực đơn hôm nay
- Hiển thị thực đơn chi tiết của các ngày nằm trong đợt 3 ngày hiện tại; theo quy tắc chung, **các bữa trong cùng một ngày luôn dùng chung 1 nhóm nguyên liệu chính**.
- Người dùng có thể bấm xem cách nấu từng món, thả tim món yêu thích, hoặc bấm **Đổi món** cho các ngày chưa đi chợ và chưa tiêu thụ: chọn **1 nhóm nguyên liệu chính khả thi cho cả ngày đó** rồi chọn các món thuộc **đúng cùng 1 nhóm nguyên liệu chính đó** cho từng bữa trong ngày (không trộn hai nhóm nguyên liệu chính khác nhau trong cùng một ngày). Khi đổi món, hệ thống tự động kiểm tra lại giỏ hàng cửa hàng và ngân sách của đợt 3 ngày để đảm bảo vẫn mua đủ nguyên liệu trong tầm tiền.
- Hỗ trợ đánh dấu từng món hoặc cả bữa **Đã nấu**, chấm điểm hài lòng từ **1 đến 5 sao**, và ghi nhận sử dụng nguyên liệu trong ngày để khấu trừ vào tủ lạnh.

## 5. Đi chợ & Cửa hàng
- Lập danh sách nguyên liệu cần mua cho **đợt 3 ngày hiện tại** sau khi đã tự động trừ đi lượng nguyên liệu còn hạn trong tủ lạnh.
- Hiển thị phương án mua theo quy cách gói hàng tại cửa hàng gần nơi ở, cho biết rõ số gói cần lấy, tổng **Dự chi** của giỏ hàng và số tiền tối đa có thể chi cho đợt này.
- Có nút **Sao chép danh sách** hoặc **Tải danh sách đi chợ** thành tệp văn bản để tiện xem trên điện thoại lúc đi mua sắm.
- Sau khi mua xong ngoài đời, người dùng bấm xác nhận giỏ hàng và nhập số tiền **Thực chi**: hệ thống lưu lại giao dịch mua sắm, trừ tiền khỏi quỹ kế hoạch và tự động đưa các nguyên liệu vừa mua vào mục *Tủ lạnh tồn kho*.

## 6. Tủ lạnh tồn kho
- Liệt kê toàn bộ các lô nguyên liệu đang bảo quản kèm khối lượng/số lượng còn lại và số ngày còn sử dụng được.
- Có bộ lọc xem tất cả hoặc lọc riêng nhóm nguyên liệu sắp hết hạn / đã hết hạn. Khi trừ nguyên liệu theo ngày nấu, hệ thống luôn tự động ưu tiên dùng lô có hạn sử dụng ngắn hơn trước.
- Cho phép bấm **Thêm vào tủ lạnh** khi người dùng có thêm đồ ăn ở ngoài (tự nhập số lượng và số ngày dự kiến dùng hết) hoặc xóa bỏ lô nguyên liệu đã hỏng.

## 7. Quản lý ngân sách
- Cung cấp 8 thẻ chỉ số tài chính rõ ràng, bao gồm: *Ngân sách ban đầu*, *Đã chi*, *Ngân sách còn lại*, *Số ngày còn lại*, *Định mức ngày hôm nay* (lấy ngân sách còn lại chia đều cho số ngày còn lại trong kỳ), cùng các chỉ số theo dõi đợt hiện tại.
- **Biểu đồ vòng tròn đồng tâm "Tốc độ đốt tiền"**:
  - **Vòng ngoài**: Thể hiện tỷ lệ phần trăm ngân sách đã chi tiêu (kể cả khi vượt quá 100%), tự động đổi màu theo 3 ngưỡng cảnh báo: **An toàn** (chi tiêu cân đối), **Chú ý tốc độ chi** (tiêu hơi nhanh so với số ngày đã qua) và **Báo động vượt mức** (chi vượt quá nhanh hoặc lố ngân sách).
  - **Vòng trong**: Thể hiện tỷ lệ phần trăm thời gian đã trôi qua của kỳ kế hoạch.
  - Đặt hai vòng lồng vào nhau giúp sinh viên nhìn lướt qua là biết ngay tốc độ tiêu tiền đang nhanh hay chậm hơn tốc độ trôi qua của các ngày trong kế hoạch, kèm nhận xét gợi ý điều chỉnh.

## 8. Lịch sử & Thống kê
- Lưu giữ đầy đủ mọi chuyến đi chợ của tài khoản xuyên suốt cả kế hoạch hiện tại lẫn các kỳ kế hoạch cũ đã lưu trữ.
- **5 biểu đồ thống kê trực quan**:
  1. *Biểu đồ cột đôi Dự chi vs Thực chi*: Đối chiếu chi phí dự tính và số tiền thực trả qua tối đa 12 đợt đi chợ gần nhất, làm nổi bật những đợt chi vượt dự kiến.
  2. *Biểu đồ đường suy giảm ngân sách*: So sánh đường tiền còn lại thực tế qua từng ngày với đường tiêu chuẩn lý tưởng nếu chi đều mỗi ngày.
  3. *Biểu đồ tròn cơ cấu chi tiêu theo 4 nhóm thực phẩm*: Cho biết tổng tiền đi chợ đang tập trung bao nhiêu phần trăm vào **Đạm**, **Tinh bột**, **Rau củ** và **Gia vị & phụ trợ**, chỉ rõ nhóm chiếm tỷ trọng lớn nhất.
  4. *Biểu đồ chi phí trung bình theo bữa ăn*: So sánh mức chi bình quân giữa *Bữa sáng*, *Bữa trưa* và *Bữa tối* (tự thích ứng với kế hoạch 2 bữa hoặc 3 bữa).
  5. *Top 5 món ăn xuất hiện nhiều nhất*: Xếp hạng 5 món được người dùng nấu nhiều nhất (hoặc mua nhiều nhất nếu chưa đánh dấu nấu) kèm hình ảnh và giá tham khảo.
- **Bảng lịch sử mua sắm**: Sắp xếp giao dịch mới nhất lên đầu với nút **Xem chi tiết** ở từng dòng để mở bảng xem lại đợt ngày mua, dự chi, thực chi, khoản chênh lệch, danh sách món ăn của đợt và từng nguyên liệu đã mua.
