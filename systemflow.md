# Luồng sử dụng MVP — Bếp Sinh Viên

Bếp Sinh Viên giúp sinh viên lên thực đơn theo ngân sách, đi chợ, tận dụng nguyên liệu và theo dõi chi tiêu. Giao diện dùng HTML/CSS/JavaScript; phần xử lý dùng Python và lưu dữ liệu trong SQLite. Các bước dưới đây mô tả luồng hiện tại, kèm dữ liệu và cách xử lý của từng chức năng.

1. **Đăng nhập và xem Tổng quan**

   Người dùng đăng nhập để tiếp tục kế hoạch cá nhân, xem tình trạng hiện tại và việc cần làm tiếp theo.

   **Dùng gì, xử lý thế nào:** dùng tài khoản và phiên đăng nhập. Mật khẩu được kiểm tra bằng **PBKDF2-HMAC-SHA256 có salt** (giá trị ngẫu nhiên riêng cho từng mật khẩu); phiên xác định dữ liệu thuộc người dùng nào. Tổng quan tổng hợp trạng thái kế hoạch, kho và ngân sách, không có thuật toán đề xuất riêng.

2. **Thiết lập kế hoạch**

   Người dùng nhập ngân sách, số ngày, 2 hoặc 3 bữa/ngày, mức dinh dưỡng, món yêu thích, chế độ ăn, dị ứng, chế độ có/không có tủ lạnh và nguyên liệu sẵn có. Chức năng này cung cấp điều kiện cá nhân cho việc tìm phương án.

   **Dùng gì, xử lý thế nào:** dùng biểu mẫu và danh mục món/nguyên liệu. Hệ thống kiểm tra kiểu dữ liệu, giới hạn ngân sách/ngày, lựa chọn hợp lệ và lượng/hạn dùng của nguyên liệu. Đây là **kiểm tra theo quy tắc**, chưa phải bước sinh thực đơn; phần Món không ưu tiên đã được bỏ.

3. **Xác định và xác nhận nơi ở**

   Người dùng nhập địa chỉ, bấm **Xác định vị trí**, chọn kết quả đúng rồi xác nhận. Vị trí này làm điểm xuất phát khi xét nơi mua.

   **Dùng gì, xử lý thế nào:** dùng dịch vụ **Nominatim/OpenStreetMap** để đổi địa chỉ thành tọa độ (geocoding). Hệ thống lọc kết quả địa chỉ/công trình đủ chi tiết tại Việt Nam và kiểm tra tọa độ; người dùng quyết định kết quả đúng. Xác nhận mới chốt lựa chọn, địa chỉ được lưu cùng kế hoạch ở bước 5.

4. **Tìm phương án thực đơn**

   Người dùng yêu cầu tìm phương án cho kỳ mua hiện tại: tối đa 3 ngày nếu có tủ lạnh, hoặc riêng ngày hôm nay nếu không có tủ lạnh. Kết quả gồm món ăn, nhu cầu nguyên liệu, giỏ mua và dự chi để người dùng cân nhắc.

   **Dùng gì:** dùng điều kiện thiết lập, công thức, nhóm nguyên liệu chính, giá/quy cách bán và hạn mức của kỳ mua. Chỉ chế độ có tủ lạnh mới tính các lô tồn kho còn hạn; chế độ không có tủ lạnh không khấu trừ tồn kho cũ.

   **Thuật toán:** dùng **quay lui (backtracking)** để thử tổ hợp món theo ngày và bữa; lọc món theo chế độ ăn/dị ứng, áp dụng quy tắc món yêu thích, không trùng món trong ngày, có nhóm nguyên liệu chính chung trong ngày và xoay nhóm giữa các ngày. Hệ thống **cắt nhánh** khi không thể đáp ứng ràng buộc; với tổ hợp hoàn chỉnh, kiểm nhu cầu và giỏ mua ở bước 7. Tìm được phương án hợp lệ thì có thể dừng, không bảo đảm đó là thực đơn rẻ nhất. Nếu thiếu dữ liệu hoặc chưa tìm xong, hệ thống báo riêng.

5. **Chấp nhận và lưu phương án**

   Người dùng xem thực đơn, dự chi và nơi mua rồi bấm **Chấp nhận và lưu phương án**. Phương án trở thành kế hoạch để sử dụng tiếp, chưa ghi nhận đã mua.

   **Dùng gì, xử lý thế nào:** dùng kết quả tìm đã chọn và **giao dịch SQLite** để lưu kế hoạch, kho khai báo, thực đơn, giỏ và nơi ở cùng nhau. Hệ thống kiểm lại dữ liệu/phiên bản trước khi lưu, đồng thời nhận diện lần lưu để tránh áp dụng trùng khi gửi lại. Đây là cơ chế đảm bảo dữ liệu nhất quán, không sinh ngẫu nhiên món khác khi lưu.

6. **Xem Thực đơn hôm nay và Cách nấu**

   Người dùng bấm **Xem thực đơn đã lưu**, chọn ngày, xem ảnh món và mở **Cách nấu** để biết nguyên liệu, lượng và hướng dẫn thực hiện. Không cần xác nhận lại thực đơn từng ngày.

   **Dùng gì, xử lý thế nào:** tra món bằng ID trong thực đơn đã lưu và hiển thị công thức từ danh mục. Công thức cá nhân được điều chỉnh bằng **quy tắc nguyên liệu chính/phụ** theo điều kiện còn hỗ trợ: nguyên liệu chính bị tránh làm món không hợp lệ; nguyên liệu phụ được phép bỏ thì loại khỏi nhu cầu và nội dung hướng dẫn bằng quy tắc văn bản. Chức năng không tự sinh công thức bằng AI; đổi ngày đang xem không làm thay đổi kế hoạch hoặc trừ kho.

7. **Xem danh sách đi chợ, chọn cửa hàng và ghi mua**

   Người dùng xem lượng cần mua, số gói, nơi mua và dự chi; xác nhận giỏ trước mua. Có tủ lạnh thì một lần mua có thể bao phủ tối đa 3 ngày. Không có tủ lạnh thì mua riêng cho ngày hiện tại, không dùng tồn kho cũ và nguyên liệu mới mua chỉ được tính cho ngày đó. Sau khi đi chợ, nhập thực chi và ghi mua để cập nhật chi phí.

   **Dùng gì:** dùng tổng nguyên liệu của các món trong kỳ mua, các lô tồn kho/hạn dùng khi có tủ lạnh, tọa độ cửa hàng, giá và kích thước gói.

   **Thuật toán:** cộng nhu cầu trong kỳ mua và phân bổ kho một lần, xét từng ngày sử dụng để tránh dùng hàng đã hết hạn. Chế độ không có tủ lạnh chỉ tính nhu cầu của ngày hiện tại và không trừ tồn kho cũ. Bộ chọn giỏ thử **tham lam (greedy)**, ưu tiên cửa hàng bán nhiều loại còn thiếu, rồi khoảng cách và chi phí gói. Nếu giỏ đó không đạt, dùng **quy hoạch động có ghi nhớ** để tìm cách mua đủ từng nguyên liệu với chi phí gói thấp nhất trên các nguồn bán hợp lệ. Lượng mua là số gói nguyên, không tính tiền theo phần lẻ cần dùng.

   Thứ tự ghé cửa hàng dùng quy tắc độ phủ nguyên liệu → khoảng cách → chi phí. Khoảng cách tính bằng **công thức Haversine**, là đường chim bay giữa tọa độ, không phải tìm đường giao thông ngắn nhất. Khi ghi mua, hệ thống kiểm lại giỏ và lưu thực chi; nguyên liệu được ghi thành lô tồn kho nếu có tủ lạnh, còn chế độ không tủ lạnh chỉ cho dùng lượng mua trong ngày.

8. **Nấu và ghi dùng nguyên liệu**

   Người dùng nấu theo hướng dẫn rồi ghi sử dụng nguyên liệu của ngày hiện tại. Khi có tủ lạnh, hệ thống cập nhật lượng còn lại theo hạn dùng; khi không có tủ lạnh, chỉ nguyên liệu mua trong ngày được dùng để đối chiếu nhu cầu. Không trừ ngân sách thêm lần nữa.

   **Dùng gì, xử lý thế nào:** dùng nhu cầu món trong ngày và các lô kho còn hạn. Áp dụng **FEFO (hết hạn trước, dùng trước)** để trừ nguyên liệu từ lô sớm hết hạn; kiểm đủ lượng và chặn ghi dùng lại cùng ngày.

9. **Theo dõi Tủ lạnh tồn kho**

   Người dùng có tủ lạnh xem lượng tồn, lọc theo hạn dùng, thêm nguyên liệu hoặc loại bỏ phần không còn sử dụng. Chức năng này được ẩn khi chọn chế độ không có tủ lạnh; tồn kho cũ vẫn được lưu nhưng không dùng để tính mua/nấu trong chế độ đó.

   **Dùng gì, xử lý thế nào:** ở chế độ có tủ lạnh, dùng từng lô nguyên liệu gồm số lượng và hạn dùng. **Lọc theo ngày kế hoạch** để phân loại còn mới, sắp hết hạn hoặc đã hết hạn; lượng còn dùng được trở thành đầu vào cho lần đề xuất sau. Đây là quản lý và lọc dữ liệu, không dự đoán hạn bảo quản bằng AI.

10. **Xem Quản lý ngân sách và Lịch sử & Thống kê**

    Người dùng xem tiền còn lại, phân bổ cho lần đi chợ tiếp theo và các khoản đã mua để kiểm soát chi tiêu. Hạn mức được chia theo kỳ tối đa 3 ngày nếu có tủ lạnh, hoặc theo từng ngày nếu không có tủ lạnh.

    **Dùng gì, xử lý thế nào:** dùng ngân sách và hóa đơn thực tế. Tiền còn lại = ngân sách ban đầu − tổng thực chi của kỳ. Khoản phân bổ tiếp theo = tiền còn lại × số ngày của kỳ tiếp theo / số ngày chưa được bao phủ, làm tròn xuống; kỳ dài tối đa 3 ngày khi có tủ lạnh và 1 ngày khi không có. Hạn mức kỳ đang xét còn được giới hạn bởi ngân sách còn lại và khoản đã chi trong kỳ. Đây là **phân bổ theo tỷ lệ và cộng tổng dữ liệu**, không dự báo chi tiêu. Lịch sử lấy các lần mua của toàn tài khoản, kể cả kỳ cũ; ngân sách tính riêng kỳ đang hoạt động.

11. **Tiếp tục đợt kế tiếp**

    Khi đến kỳ mua mới, người dùng yêu cầu tìm và lưu phương án mới, rồi lặp lại việc xem món, mua và ghi dùng. Kỳ dài tối đa 3 ngày nếu có tủ lạnh và 1 ngày nếu không có tủ lạnh.

    **Dùng gì, xử lý thế nào:** dùng ngày hiện tại, ngân sách còn lại và kho còn hạn khi có tủ lạnh. Hệ thống chia kế hoạch thành các kỳ tối đa 3 ngày nếu có tủ lạnh, hoặc từng ngày nếu không có tủ lạnh; kỳ cuối chỉ lấy số ngày còn lại, rồi chạy lại quy trình tìm ở bước 4. Thực đơn đã mua được giữ nguyên trong các ngày hóa đơn bao phủ.

12. **Khám phá món ăn — dùng bổ trợ khi cần**

    Người dùng tìm món hoặc nguyên liệu để tham khảo danh mục và có thêm ý tưởng ăn uống. Chức năng này có thể dùng độc lập với luồng lập kế hoạch.

    **Dùng gì, xử lý thế nào:** dùng tên món và tên nguyên liệu trong danh mục. **Tìm kiếm chuỗi sau chuẩn hóa tiếng Việt**: chuyển về chữ thường, bỏ dấu, tách từ khóa và giữ món khớp tất cả từ khóa. Đây là tìm kiếm văn bản, không phải tìm kiếm ngữ nghĩa bằng mô hình AI.
