# Bộ Tri Thức Sản Phẩm — Bếp Sinh Viên

## Phần 1: Cơ chế Kế hoạch n ngày, Nhịp mua Có/Không Tủ Lạnh & Quy tắc Thực đơn

**Bếp Sinh Viên** là trang web hỗ trợ sinh viên và người ở trọ lập kế hoạch bữa ăn theo túi tiền, tính giỏ đi chợ sát nhu cầu, quản lý nguyên liệu tồn trong tủ lạnh và theo dõi chi tiêu ăn uống hằng ngày với phương châm **"Ăn đủ bữa, vừa túi tiền"** và **"Dùng hết trước, mua thêm sau"**.

### 1. Kế hoạch tổng *n* ngày & ngân sách cả kỳ
- Khi tạo kế hoạch, bạn tự chọn **tổng số ngày *n*** (từ **1 đến 365 ngày**, phổ biến là 3, 7, 10, 14 hoặc 30 ngày), **tổng ngân sách cho cả kỳ**, và **số bữa mỗi ngày** (**2 bữa/ngày** gồm Bữa trưa & Bữa tối, hoặc **3 bữa/ngày** gồm Bữa sáng, Bữa trưa & Bữa tối).
- Thay vì bắt sinh viên lên thực đơn và mua đồ một lần cho cả tháng dễ hỏng thực phẩm, hệ thống chia kỳ kế hoạch thành các **đợt đi chợ cuốn chiếu** tùy theo điều kiện bảo quản của phòng trọ.

### 2. Chế độ Có tủ lạnh (mặc định) — Cuốn chiếu từng đợt tối đa 3 ngày
- Hệ thống đề xuất thực đơn chi tiết và giỏ đi chợ theo **từng đợt tối đa 3 ngày một lần** (Đợt 1 là Ngày 1–3, tiếp theo là Ngày 4–6, Ngày 7–9…).
- Trong mỗi đợt, hệ thống tự động **cộng gộp tổng nguyên liệu cần dùng cho cả 3 ngày**, **trừ đi lượng nguyên liệu còn hạn sử dụng trong tủ lạnh trước**, sau đó mới tính phần còn thiếu cần mua thêm theo **số gói nguyên** bán tại các cửa hàng thực phẩm gần nơi ở của bạn.
- Phần nguyên liệu mua theo gói dùng chưa hết trong đợt sẽ được lưu lại trong tủ lạnh kèm hạn bảo quản để tự động khấu trừ tiếp cho các đợt sau.

### 3. Chế độ Không có tủ lạnh & Tùy chọn phương tiện di chuyển
- **Chế độ Không có tủ lạnh**: Dành cho phòng trọ chưa có tủ lạnh. Hệ thống chuyển nhịp mua sang **đi chợ riêng từng ngày 1** (mỗi đợt chỉ gồm đúng 1 ngày), **bỏ qua tồn kho cũ** và **tự động ẩn mục Tủ lạnh tồn kho** trên thanh điều hướng. Nguyên liệu mua trong ngày nào chỉ tính để nấu gọn trong ngày hôm đó, tránh để qua đêm bị ôi thiu.
- **Lưu ý khi chuyển đổi**: Bạn chỉ có thể đổi qua lại giữa chế độ *Có tủ lạnh* và *Không có tủ lạnh* **trước lần ghi nhận mua sắm đầu tiên** của kế hoạch đang chạy.
- **Phương tiện di chuyển**: Hỗ trợ tùy chọn **Có phương tiện cá nhân** hoặc **Đi bộ (không có phương tiện)** để hệ thống ưu tiên tìm các cửa hàng thực phẩm trong bán kính đi lại phù hợp quanh chỗ ở.

### 4. Quy tắc 1 ngày — 1 nhóm nguyên liệu chính (xoay nhóm giữa các ngày)
- **Trong cùng 1 ngày**: Tất cả các bữa ăn trong ngày đó đều sử dụng **chung 1 nhóm nguyên liệu chính** (ví dụ: ngày thịt gà, ngày thịt heo, ngày thịt bò, ngày cá, ngày tôm, ngày trứng hoặc ngày đậu hũ). Quy tắc này giúp bạn mua gọn gói thực phẩm tươi và nấu hết trong ngày, không bị dư lẻ tẻ nhiều loại thịt cá làm tốn tiền.
- **Giữa các ngày trong đợt**: Hệ thống tự động **xoay vòng sang các nhóm nguyên liệu chính khác nhau** giữa Ngày 1, Ngày 2 và Ngày 3 để bữa cơm phong phú, đổi vị và không bị ngán.

## Phần 2: Chuyện gì xảy ra khi sang Ngày thứ 4 (qua chu kỳ mới) & Đợt lẻ cuối kỳ

### 1. Cách tăng ngày tự động theo lịch thực tế
- Ngày thứ mấy trong kế hoạch **tự động tăng theo lịch ngày thực tế giờ Việt Nam** mỗi khi qua ngày mới. Trên web không có nút bấm nhảy ngày thủ công để đảm bảo tiến độ ăn uống và hạn dùng thực phẩm khớp với đời thực.

### 2. Khi bước sang Ngày thứ 4 (chuyển sang chu kỳ mới)
Khi kế hoạch của bạn dài hơn 3 ngày (ví dụ 7, 10 hoặc 14 ngày ở chế độ Có tủ lạnh) và lịch thực tế bước sang **Ngày thứ 4**:
- Bạn **vẫn nằm trong cùng kỳ kế hoạch hiện tại**: tổng số ngày *n* và tổng ngân sách gốc ban đầu giữ nguyên, toàn bộ thực đơn và hóa đơn đi chợ đã mua của Đợt 1 (Ngày 1–3) được giữ nguyên vẹn.
- Hệ thống tự động tính lại **hạn mức chi tiêu cho đợt mới (Ngày 4–6)** bằng cách lấy **số tiền thực tế còn lại trong quỹ** chia theo tỷ lệ cho số ngày chưa mua sắm còn lại của kỳ (nếu Đợt 1 bạn chi tiết kiệm hơn dự kiến thì các đợt sau sẽ dư dả hơn; nếu Đợt 1 lỡ chi lố thì các đợt sau tự co lại vừa túi tiền).
- Các nguyên liệu mua từ Đợt 1 còn dư và **còn hạn dùng trong tủ lạnh** tiếp tục được giữ lại để trừ bớt lượng phải mua của Đợt 2.
- Trên trang **Tổng quan** và **Đi chợ & Cửa hàng** sẽ xuất hiện nút **"Tìm phương án đợt này"** để bạn bấm nhận thực đơn & giỏ đi chợ cho Ngày 4–6 (hoặc bạn có thể nhắn trực tiếp cho trợ lý **Hỏi Bếp** tìm đề xuất đợt 3 ngày mới giúp mình).

### 3. Đợt lẻ cuối kỳ (ví dụ *n* = 10 ngày) & Khi kết thúc kế hoạch *n* = 3 ngày
- **Khi tổng số ngày không chia hết cho 3 (ví dụ *n* = 10 ngày)**:
   - 3 đợt đầu tiên vẫn chạy đủ mỗi đợt 3 ngày: **Đợt 1 (Ngày 1–3)**, **Đợt 2 (Ngày 4–6)**, **Đợt 3 (Ngày 7–9)**.
   - Bước sang Ngày 10, **Đợt 4 cuối cùng tự động cắt gọn đúng 1 ngày còn lại (`Ngày 10–10`)**, chỉ lên thực đơn và tính lượng nguyên liệu cần mua cho riêng Ngày 10, đồng thời được phép sử dụng trọn vẹn phần ngân sách còn lại của kỳ kế hoạch. (Tương tự, nếu lập *n* = 8 ngày thì đợt cuối tự cắt gọn 2 ngày là `Ngày 7–8`).
   - Những nguyên liệu mua theo gói nguyên còn dư sau Ngày 10 **vẫn nằm lại an toàn trong Tủ lạnh tồn kho** để bạn tận dụng tiếp khi mở kỳ kế hoạch mới.
- **Nếu ngay từ đầu bạn lập kế hoạch đúng *n* = 3 ngày**: Khi đi hết Ngày 3 và bước sang ngày thứ 4 ngoài đời thực, kế hoạch 3 ngày đó sẽ tự động chuyển sang trạng thái **Hoàn tất**, lưu kết quả vào lịch sử để bạn sẵn sàng tạo kế hoạch mới khi cần.

## Phần 3: Hướng dẫn 8 khu vực chức năng chính

Thanh điều hướng bên trái gồm 8 khu vực chức năng gắn kết chặt chẽ với nhau:

### 1. Tổng quan
- **Lời chào theo buổi & Việc ưu tiên tiếp theo**: Tự động chào tên hiển thị của bạn theo buổi Sáng / Trưa / Chiều / Tối, báo đang ở ngày mấy của kế hoạch, hôm nay đã nấu mấy bữa và gợi ý đúng **1 thao tác quan trọng nhất cần làm tiếp theo**.
- **Chuỗi đăng nhập nổi lửa (5 mốc đổi màu)**: Ghi nhận số ngày liên tiếp bạn ghé thăm web với hiệu ứng ngọn lửa đổi màu qua 5 cấp độ: **1–2 ngày** (*Nhóm lửa*), **3–6 ngày** (*Nổi lửa cam*), **7–29 ngày** (*Lửa vàng*), **30–99 ngày** (*Lửa đỏ rực*) và **từ 100 ngày trở lên** (*Lửa huyền thoại*).
- **Chuỗi tự nấu & Dải thói quen tuần**: Tăng lên khi bạn thực sự nấu ăn và đánh dấu *Đã nấu*, tô sáng các ngày từ Thứ Hai đến Chủ Nhật có vào bếp.
- **Mục tiêu tuần**: Vòng tròn đếm số bữa tự nấu trong tuần (mặc định bằng số bữa mỗi ngày × 7, tức 14 hoặc 21 bữa/tuần; có thể tùy chỉnh từ 1–28 bữa qua Hỏi Bếp) và **tự động làm mới về 0 vào mỗi đầu Thứ Hai hằng tuần**.
- **5 huy hiệu thành tích**: *Khởi đầu vào bếp* (bữa tự nấu đầu tiên), *Giữ lửa 3 ngày* (chuỗi tự nấu từ 3 ngày), *Chạm mục tiêu tuần* (đạt đủ bữa mục tiêu tuần), *Chi tiêu chuẩn chỉnh* (có đợt đi chợ thực chi không vượt dự chi) và *Đầu bếp đa dạng* (tự nấu nhiều món khác nhau).

### 2. Khám phá món ăn
- Kho tra cứu **77 món ăn sinh viên** gần gũi, hỗ trợ **gõ tìm kiếm nhanh cả có dấu lẫn không dấu** (xem được ngay từ trang chủ mà chưa cần đăng nhập), hiển thị rõ ảnh món, chi phí ước tính một khẩu phần, danh sách nguyên liệu chính/phụ kèm định lượng và các bước chế biến.

### 3. Thiết lập kế hoạch
- Khởi tạo kế hoạch mới hoặc chỉnh sửa kế hoạch đang chạy: ngân sách, tổng số ngày *n*, 2 hoặc 3 bữa/ngày, khẩu phần (*Tiêu chuẩn*, *Lớn hơn khoảng 25%*, *Lớn hơn khoảng 50%*), chế độ Có/Không tủ lạnh, phương tiện đi lại, chế độ ăn (*Mặc định* hoặc *Ăn chay*, chọn một), món yêu thích, nguyên liệu sẵn có và xác nhận địa chỉ nơi ở.
- **Chế độ ăn**: *Mặc định* dùng các món đủ điều kiện theo ngân sách, dị ứng và sở thích. *Ăn chay* là thuần chay: không thịt, cá, hải sản, trứng, sữa, mật ong hoặc gia vị nguồn động vật. Bộ lọc kiểm nguyên liệu và gia vị được lưu trong danh mục, mô tả và công thức; món chứa thành phần không phù hợp hoặc gia vị chưa xác định là loại chay được loại khỏi đề xuất chay. Kết quả dựa trên dữ liệu đã lưu, không xác nhận thành phần ngoài database. Hệ thống không tự sửa công thức hay database để biến một món thành món chay.
- **Cách tăng khẩu phần mới**: lấy tổng khối lượng thực phẩm của cả bữa theo công thức gốc làm mốc; giữ lượng nguyên liệu tính theo quả/trái/bó/chiếc/ổ/miếng/củ và gia vị. Phần tăng chỉ phân bổ vào thực phẩm theo g/kg, theo tỷ lệ khối lượng gốc. Đơn vị đếm dùng khối lượng quy đổi ước tính để tính tổng bữa, không dùng để tự tăng số lượng. Bữa không có thực phẩm theo g/kg cần thêm hoặc đổi món để đạt mức tăng. Đây là tăng lượng thực phẩm, không cam kết tăng tương ứng đạm, năng lượng hoặc tiền mua. Ngày đã mua theo cách tính cũ giữ nguyên định lượng đã lưu.
- **Định lượng đồng bộ**: phương án, công thức theo ngày/bữa, nhu cầu mua và lượng dùng kho cùng dùng định lượng đã điều chỉnh. Hướng dẫn nấu không tự nhân thời gian hoặc nhiệt độ. Công thức gốc và những ngày đã mua/đã dùng giữ nguyên; kế hoạch cũ cần tìm và chấp nhận phương án cập nhật để áp dụng cách tính mới.
- **Làm tròn để dễ đọc**: bảng nhu cầu và định lượng trong hướng dẫn nấu hiển thị làm tròn lên, có dấu gần đúng nếu khác lượng tính toán; khi xem theo kg làm tròn đến 1g rồi quy đổi, không biến một lượng nhỏ thành cả 1kg. Hệ thống vẫn tính bằng lượng chính xác, không tự sửa lượng tồn/ghi dùng hoặc số tiền do làm tròn hiển thị; lượng mua theo quy cách bán được tính riêng.
- **Xử lý dị ứng / kiêng nguyên liệu thông minh**: Nếu bạn dị ứng với **nguyên liệu chính** của món ăn (ví dụ dị ứng tôm đối với món tôm rim), hệ thống sẽ **loại bỏ hoàn toàn món đó**. Nếu nguyên liệu bạn kiêng chỉ là **nguyên liệu phụ** (ví dụ hành lá hoặc ớt cay), hệ thống vẫn giữ món ăn nhưng **tự động lược bỏ thành phần phụ đó khỏi danh sách nguyên liệu lẫn lời hướng dẫn cách nấu**.

### 4. Thực đơn hôm nay
- Xem thực đơn và công thức nấu từng bữa trong đợt hiện tại, thả tim món yêu thích.
- **Đổi món trước khi mua**: Với ngày chưa ghi mua sắm và chưa ghi dùng nguyên liệu, bạn có thể bấm *Đổi món* — chọn **1 nhóm nguyên liệu chính khả thi cho cả ngày đó** rồi chọn các món cùng nhóm cho từng bữa; hệ thống sẽ tự kiểm tra lại giỏ hàng cửa hàng và hạn mức tiền của đợt.
- **Đánh dấu Đã nấu & Chấm sao**: Bấm xác nhận món/bữa **Đã nấu** và chấm điểm hài lòng từ **1 đến 5 sao** để cập nhật tiến độ tuần và khấu trừ nguyên liệu.

### 5. Đi chợ & Cửa hàng
- Hiển thị giỏ hàng cần mua theo **số gói nguyên** tại cửa hàng gần nơi ở, đối chiếu rõ lượng cần dùng, lượng đã có trong tủ lạnh, lượng cần mua thêm và tổng **Dự chi**.
- Có nút **Sao chép danh sách** và **Tải danh sách đi chợ (tệp `.txt`)** để lưu vào điện thoại mang ra chợ hoặc siêu thị.
- **Quy tắc trừ tiền 1 lần — trừ kho theo hạn dùng**: Sau khi đi mua về, bạn bấm **"Xác nhận giỏ mua cả đợt"** rồi nhập số tiền **Thực chi** một lần duy nhất. Lúc này tiền mới trừ vào quỹ kế hoạch và nguyên liệu được nhập vào tủ lạnh. Những ngày sau khi bạn bấm nấu ăn, hệ thống **chỉ trừ dần nguyên liệu trong kho theo nguyên tắc lô hết hạn trước dùng trước**, tuyệt đối **không trừ tiền ngân sách lần thứ hai**.

### 6. Tủ lạnh tồn kho
- Quản lý từng lô nguyên liệu đang có kèm khối lượng/số lượng còn lại và số ngày còn hạn sử dụng; lọc xem nhanh đồ sắp hết hạn hoặc đã quá hạn; cho phép thêm đồ có sẵn bên ngoài vào tủ lạnh hoặc xóa bỏ lô đã hỏng (mục này ẩn đi khi dùng chế độ Không có tủ lạnh).

### 7. Quản lý ngân sách
- Theo dõi **8 chỉ số tài chính** (Ngân sách ban đầu, Đã chi, Ngân sách còn lại, Số ngày còn lại, Định mức chi mỗi ngày còn lại, cùng các chỉ số dự chi/hạn mức của đợt hiện tại).
- **Biểu đồ 2 vòng tròn đồng tâm "Tốc độ đốt tiền"**:
  - **Vòng ngoài**: Phần trăm tiền ngân sách đã chi tiêu, tự đổi màu theo 3 mức cảnh báo là **An toàn** (chi cân đối), **Chú ý tốc độ chi** (chi hơi nhanh so với thời gian) và **Báo động vượt mức** (chi quá nhanh hoặc vượt quỹ).
  - **Vòng trong**: Phần trăm thời gian của kỳ kế hoạch đã trôi qua. Nhìn hai vòng đồng tâm giúp bạn biết ngay mình đang tiêu tiền nhanh hay chậm hơn lịch ngày thực tế.

### 8. Lịch sử & Thống kê
- Hiển thị trực tiếp toàn bộ lịch sử các đợt đi chợ của tài khoản (bao gồm **cả kỳ kế hoạch hiện tại lẫn tất cả các kỳ kế hoạch cũ** đã kết thúc), không giấu dữ liệu kỳ cũ.
- Gồm **3 thẻ thống kê tổng hợp**, **5 biểu đồ trực quan** (*Dự chi so với Thực chi*, *Đường suy giảm ngân sách*, *Cơ cấu chi tiêu 4 nhóm Đạm – Tinh bột – Rau củ – Gia vị & phụ trợ*, *Chi phí trung bình theo bữa*, *Top 5 món ăn xuất hiện nhiều nhất*) và **bảng lịch sử 5 cột** có nút xem chi tiết từng lần mua.

## Phần 4: Chế độ Khách, Bảng trợ giúp người mới (9 bước) & Tài khoản / Cài đặt

### 1. Chế độ Khách (Dùng thử nhanh)
- Ngay từ trang đầu, người dùng chưa muốn đăng ký có thể bấm dùng thử ở **Chế độ Khách** để trải nghiệm lập kế hoạch thật.
- **Giới hạn của phiên Khách**: Phiên dùng thử có thời hạn, cho phép tối đa **5 lượt tra cứu xác nhận địa chỉ** và **5 lượt chạy tìm đề xuất thực đơn**, đồng thời tạm khóa tính năng gửi Phản hồi cũng như khóa chức năng Đổi mật khẩu / xác thực OTP.
- **Giữ lại dữ liệu đang thử**: Khi muốn lưu giữ lâu dài toàn bộ kế hoạch, thực đơn và tủ lạnh vừa thiết lập, bạn mở mục **Tài khoản** ở góc trên bên phải rồi chọn **"Tạo tài khoản & lưu kế hoạch"** để chuyển nguyên vẹn dữ liệu sang tài khoản chính thức.

### 2. Bảng trợ giúp người mới (Hướng dẫn 9 bước)
- Khi một tài khoản chính thức đăng nhập lần đầu và **chưa từng có kế hoạch nào**, trang *Tổng quan* tự động mở **Bảng trợ giúp người mới** dẫn dắt từng bước từ Bước 1 đến Bước 9:
  - Làm quen giao diện → **Bước 2: bắt buộc nhập và xác nhận địa chỉ nơi ở** → **Bước 3: chọn tổng ngân sách, tổng số ngày và số bữa mỗi ngày** → chọn chế độ tủ lạnh & phương tiện → chọn sở thích & nguyên liệu dị ứng → khai báo đồ sẵn có trong tủ lạnh → **Bước 7: chạy tìm phương án thực đơn & giỏ đi chợ** (nếu ngân sách quá thấp không đủ mua gói nguyên tối thiểu, bảng sẽ tự động quay về **Bước 3** kèm lời nhắc gợi ý bạn tăng ngân sách hoặc giảm số ngày cho hợp lý) → xem lại thực đơn → **Bước 9: hoàn tất lưu kế hoạch kèm hộp thông báo chúc mừng có hiệu ứng pháo hoa**.

### 3. Tài khoản cá nhân, Đặt lại mật khẩu OTP & Ngăn Cài đặt
- **Ngăn Tài khoản cá nhân (góc trên bên phải)**:
  - Đổi **Tên hiển thị** dùng trong lời chào trên trang Tổng quan.
  - **Đặt lại mật khẩu ngay trong ngăn Tài khoản cá nhân** với **2 cách lựa chọn**:
    1. Nhập **mật khẩu hiện tại** rồi đặt mật khẩu mới.
    2. Bấm nhận và xác thực **mã OTP 6 chữ số gửi qua email** (rất tiện khi bạn đăng nhập sẵn nhưng quên mật khẩu cũ).
  - Ngay sau khi đổi mật khẩu thành công trong ngăn Tài khoản, hệ thống **tự động giữ nguyên phiên đăng nhập trên máy bạn đang dùng và đăng xuất ngay lập tức khỏi mọi thiết bị khác** để bảo vệ tài khoản. Ngoài ra, ở màn hình Đăng nhập bên ngoài cũng có mục **Quên mật khẩu** cho phép khôi phục bằng mã OTP 6 chữ số qua email (hiệu lực 5 phút).
- **Ngăn Cài đặt (biểu tượng bánh răng — tự động lưu tức thì)**:
  - Chuyển đổi giao diện **Sáng / Tối** dịu mắt.
  - Chọn đơn vị hiển thị khối lượng nguyên liệu là **`g`** hoặc **`kg`**.
  - Công tắc bật/tắt **Nhắc nhở nguyên liệu** sắp hết hạn trên chuông thông báo.
  - Công tắc bật/tắt **Âm thanh hiệu ứng** khi bấm thao tác và hoàn thành nhiệm vụ.
  - Nút **Kết thúc kế hoạch hiện tại**: Đóng kế hoạch đang chạy để lưu vào mục *Lịch sử & Thống kê*, trong khi **vẫn giữ nguyên toàn bộ nguyên liệu trong tủ lạnh và danh sách món yêu thích** cho kế hoạch tiếp theo.

## Phần 5: Gỡ rối các vướng mắc thường gặp

### 1. Vì sao nút *"Ghi mua cho đợt này"* bị mờ hoặc khóa không bấm được?
Hãy kiểm tra lần lượt 3 điều kiện bắt buộc tại trang *Đi chợ & Cửa hàng*:
1. **Đã có phương án hợp lệ**: Đợt hiện tại phải có thực đơn và giỏ mua cửa hàng khả thi (nếu vừa sang đợt mới hoặc vừa sửa thiết lập, hãy bấm *"Tìm phương án đợt này"* trước).
2. **Đã xác nhận giỏ hàng**: Bạn phải bấm nút **"Xác nhận giỏ mua cả đợt"** trước để mở khóa bước ghi thực chi.
3. **Số tiền Thực chi hợp lệ**: Ô **Thực chi** cần nhập số tiền không âm và **không được vượt quá số tiền ngân sách còn lại** của kế hoạch. (Ngoài ra, nếu đợt này bạn đã bấm ghi mua trước đó rồi thì hệ thống cũng khóa nút lại để tránh ghi trùng hóa đơn hai lần).

### 2. Vì sao không bấm *"Đổi món"* được trong Thực đơn hôm nay?
- **Đợt hoặc ngày đó đã khóa**: Nếu đợt hiện tại **đã ghi nhận mua sắm** hoặc ngày hôm đó **đã ghi nhận nấu / dùng nguyên liệu**, hệ thống sẽ khóa đổi món để giữ khớp với lượng thực phẩm thực tế bạn đã mua về.
- **Khác nhóm nguyên liệu chính hoặc vượt hạn mức**: Trong cùng 1 ngày, các bữa bắt buộc thuộc chung 1 nhóm nguyên liệu chính; nếu chọn món lệch nhóm hoặc làm tổng chi phí gói mua của cả đợt vượt quá số tiền cho phép, hệ thống sẽ báo không thể áp dụng.

### 3. Vì sao hệ thống báo *"Không tìm được phương án"* thực đơn & giỏ mua?
Nguyên nhân thường nằm ở 1 trong 4 điểm sau:
1. **Ngân sách đợt thấp hơn chi phí mua gói nguyên tối thiểu**: Dù một bữa ăn tính lẻ khá rẻ, khi ra cửa hàng bạn vẫn phải mua nguyên vỉ trứng, nguyên khay thịt hoặc nguyên bó rau; hãy thử tăng thêm ngân sách hoặc rút ngắn tổng số ngày kế hoạch.
2. **Hạn bảo quản thực phẩm tươi không đủ tới ngày nấu**: Một số nguyên liệu tươi chỉ để được 1–2 ngày nên không thể mua từ đầu đợt để đợi tới ngày cuối đợt mới nấu.
3. **Bộ lọc dị ứng / ăn chay chặn hết món**: Đánh dấu kiêng quá nhiều nhóm đạm hoặc nguyên liệu phổ biến khiến không còn đủ món hợp lệ xoay vòng cho các bữa.
4. **Địa chỉ nơi ở chưa xác nhận hoặc đã hết hạn xác minh**: Hãy mở lại mục *Thiết lập kế hoạch*, kiểm tra và bấm xác nhận lại địa chỉ chỗ ở để hệ thống tra cứu cửa hàng quanh bạn.

## Phần 6: Phạm vi & Giới hạn thực tế

- **Không đặt hàng hộ và không giao thực phẩm tận nơi**: Bếp Sinh Viên lập thực đơn, tính số gói cần mua và gợi ý cửa hàng thực tế gần nơi bạn ở; bạn tự đi mua sắm ngoài đời rồi quay lại nhập số tiền **Thực chi** lên web.
- **Hoàn toàn miễn phí & không kết nối ngân hàng / ví điện tử**: Tất cả tính năng lập kế hoạch, thống kê và trợ lý AI **Hỏi Bếp** đều miễn phí 100%. Trang web không thu phí, không liên kết tài khoản ngân hàng hay ví điện tử; mọi số liệu tiền tệ chỉ phục vụ việc ghi chép quỹ tiền ăn cá nhân.
- **Giá trên danh mục là giá ước tính tham khảo, số dư thật tính theo Thực chi**: Đơn giá món ăn và gói hàng trên web giúp ước tính **Dự chi** sát mặt bằng sinh viên, nhưng giá chợ thực tế có thể chênh lệch theo ngày; vì thế ngân sách còn lại của bạn luôn được tính chuẩn theo con số **Thực chi** bạn tự nhập.
- **Hạn dùng trong tủ lạnh là lời nhắc quản lý kho**: Số ngày còn hạn giúp bạn ưu tiên mang ra nấu sớm tránh lãng phí, không thay thế việc tự kiểm tra độ tươi ngon thực tế của thực phẩm trước khi chế biến.
