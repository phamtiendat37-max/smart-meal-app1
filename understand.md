# Cách hiểu yêu cầu đổi danh mục món ăn và chọn theo nguyên liệu cụ thể

Ngày ghi nhận: 08/12/2026; cập nhật quyết định quy cách bán ngày 09/12/2026.

**Trạng thái: đã bổ sung local 11 sạp bán lẻ bên cạnh 10 cửa hàng.** Nhánh `feature/ingredient-catalog-v2`; cả hai SQLite có 85 nguyên liệu, 250 món, 21 nơi bán và 1.023 hàng bán. Giữ 770 hàng bán siêu thị, thêm 253 hàng bán tại sạp. Phần bổ sung sạp chưa commit/push. Xem `PROGESS.md` để biết kiểm tra và giới hạn.

## 1. Yêu cầu tôi hiểu từ lời nhắn của bạn

Bạn muốn dùng bộ món ăn và nguyên liệu trong file `C:\Users\Admin\Downloads\mon_an.md` làm cơ sở thay đổi danh mục hiện tại của ứng dụng, đồng thời điều chỉnh luồng chọn/đổi món để:

1. Quản lý được từng loại nguyên liệu chính cụ thể trong một nhóm lớn.
2. Chọn món sử dụng đúng loại nguyên liệu đang có, giúp tận dụng phần còn lại sau các lần mua/nấu.
3. Giảm số tiền cần mua thêm bằng cách xét lượng tồn và nhu cầu của các món trong cùng đợt mua.
4. Cho người dùng chọn theo thứ tự **nhóm nguyên liệu → nguyên liệu chính cụ thể → món ăn**.

**Làm rõ từ phản hồi tiếp theo của bạn ngày 08/12/2026:** thay đổi áp dụng ngay vào bước **tự động tạo thực đơn ban đầu**. Đơn vị nguyên liệu chính mà hệ thống chọn là loại cụ thể như **thịt bò thăn, sườn bò**, thay cho nhóm rộng **Thịt bò**. Phần dưới đã được cập nhật theo cách hiểu này.

**Bổ sung về cửa hàng:** bạn cho phép tự đặt **giá, quy cách bán giả lập** từ bộ nguyên liệu mới. Theo quyết định cập nhật ngày 09/12/2026, các chi nhánh cùng chuỗi phải dùng chung danh mục nền **và quy cách bán**; từng chi nhánh vẫn có giá và tình trạng có hàng riêng. Các chuỗi khác nhau có thể bán quy cách khác nhau. Mỗi chuỗi bán một phần danh mục, phân bổ tương đối đều. Quyết định này thay thế cách chia mỗi nguyên liệu ở hai trong năm cửa hàng trước đó; chi tiết ở mục 3.2.

**Quyết định đã chốt về gạo:** bỏ gạo khỏi toàn bộ danh mục/công thức món ăn mới. Ứng dụng tập trung vào nguyên liệu chế biến món; phần cơm ăn kèm nằm ngoài phạm vi tính toán. Danh mục còn **85 nguyên liệu**; chi tiết xử lý công thức, ngân sách, khẩu phần và ba món thay thế nằm ở mục 3.3. File nguồn `mon_an.md` được giữ nguyên làm đối chiếu; dữ liệu SQLite mới đã bỏ gạo.

**Các lựa chọn bạn đã trả lời khi triển khai:** xoay nhóm cha giữa các ngày; thay ba món cơm chiên để giữ 250 món; dùng định lượng gốc sau khi bỏ gạo làm mức tiêu chuẩn của đồ án; xóa kế hoạch, kho và lịch sử nghiệp vụ cũ, giữ tài khoản và thông tin cửa hàng. Đã sao lưu trước khi chuyển dữ liệu.

Ví dụ, khi chọn **Thịt bò**, hệ thống hiển thị **Thịt bò thăn, Thịt bò bắp, Sườn bò, Ba chỉ bò, Thịt bò xay**. Người dùng chọn **Thịt bò thăn** rồi mới thấy các món có nguyên liệu chính là thịt bò thăn.

## 2. Đối chiếu với phiên bản trước thay đổi

Các thông tin dưới đây mô tả phiên bản cũ đã được đọc khi bắt đầu đợt ghi nhận yêu cầu. Danh mục mới hiện có 250 món, 85 nguyên liệu và 1.023 hàng bán tại 21 cửa hàng/sạp; những dòng dưới dùng để giải thích thay đổi:

- Trước chuyển đổi, `var/application.sqlite3` có **77 món, 65 nguyên liệu, 5 cửa hàng và 205 dòng giá/gói bán theo cửa hàng**. Nhóm bò chỉ có một nguyên liệu chung là **Thịt bò**, chưa tách thành năm loại như file bạn gửi.
- Luồng đổi món cũ chọn **một nhóm chung cho cả ngày**, sau đó chọn một món riêng cho từng bữa, chưa có bước chọn nguyên liệu con. Nhóm được xác định từ nguyên liệu có vai trò `main` trong công thức.
- Các thẻ món trong luồng đổi món được lọc theo điều kiện ăn uống; sau khi chọn, bước kiểm tra phương án mới kiểm tra nhu cầu, tồn kho, cửa hàng, gói mua và ngân sách. Việc xuất hiện trong danh sách chưa chứng minh món đó đủ nguyên liệu hoặc đủ tiền.
- Đề xuất tự động cũ giữ nhóm nguyên liệu chính chung trong ngày và xoay nhóm giữa các ngày trong đợt, theo nhóm rộng như bò/gà/heo.
- Hệ thống đã có phần trừ tồn theo ID nguyên liệu, hạn dùng và nhu cầu theo ngày; phần thiếu được làm tròn theo gói mua. Yêu cầu mới cần nối dữ liệu chi tiết và cách chọn món vào các phần này.

Các điểm đối chiếu chính nằm ở `backend/dish_replacement.py`, `js/dish-replacement.js`, `backend/meal_suggest.py`, `backend/suggestion_search.py`, `backend/cycle_needs.py` và `backend/cycle_finance.py`.

## 3. Tôi hiểu dữ liệu bạn gửi như thế nào

Đã đếm trong file đính kèm gốc: **10 nhóm cha, 50 nguyên liệu chính cụ thể, 250 món và 86 tên nguyên liệu có định lượng trong các công thức**. Mỗi nhóm có năm nguyên liệu chính; mỗi nguyên liệu chính có năm món được xếp vào nhánh đó. Theo quyết định bỏ gạo, danh mục mới còn **85 tên**, gồm 50 nguyên liệu chính và 35 nguyên liệu khác; thay ba món cơm chiên bằng công thức không dùng gạo để giữ đủ 250 món và năm món mỗi nhánh.

| Nhóm cha | Các nguyên liệu chính cụ thể trong file |
| --- | --- |
| Thịt heo | Ba chỉ heo; Sườn non heo; Thịt heo xay; Thịt nạc vai; Chân giò heo |
| Thịt gà | Ức gà phi lê; Đùi gà góc tư; Cánh gà; Lòng gà; Thịt gà xay |
| Thịt bò | Thịt bò thăn; Thịt bò bắp; Sườn bò; Ba chỉ bò; Thịt bò xay |
| Cá | Cá lóc; Cá nục; Cá basa; Cá thu; Cá diêu hồng |
| Tôm | Tôm sú; Tôm thẻ; Tôm khô; Tôm tích; Tôm càng xanh |
| Trứng | Trứng gà; Trứng vịt; Trứng cút; Trứng vịt muối; Trứng vịt bắc thảo |
| Đậu hũ | Đậu hũ trắng; Đậu hũ chiên; Đậu hũ non; Tàu hũ ky; Đậu hũ trứng |
| Hải sản khác | Mực ống; Mực lá; Bạch tuộc; Nghêu; Sò điệp |
| Thịt vịt / Gia cầm | Thịt vịt làm sạch; Ức vịt; Đùi vịt; Thịt ngan; Thịt chim cút |
| Chả / Nấm | Chả lụa heo; Chả cá thác lác; Nấm đùi gà; Nấm rơm; Nấm bào ngư |

Ngoài 50 nguyên liệu dùng để chia nhánh, 35 nguyên liệu còn lại sau khi bỏ gạo vẫn tham gia công thức, tồn kho và tính tiền, ví dụ rau, tỏi, cà chua, bún tươi, miến dong và bánh mì. Một nguyên liệu thuộc nhánh chính của món này vẫn có thể là thành phần phụ trong món khác. Quyết định hiện tại chỉ bỏ gạo, không tự loại toàn bộ nhóm tinh bột.

File gửi là tài liệu Markdown, đã được chuyển thành dữ liệu phù hợp với SQLite và API hiện có. Bộ mới dùng giá/gói và số ngày bảo quản mô phỏng; khối lượng cho đơn vị đếm là ước tính phục vụ tăng khẩu phần. Khẩu phần gốc sau bỏ gạo là mức tiêu chuẩn của đồ án theo lựa chọn bạn xác nhận; không coi đây là dữ liệu đã đo đạc/thẩm định ngoài đời.

Các ghi chú bên trong file được dùng để hiểu **quy ước của tài liệu nguồn**. Các quyết định bạn đã xác nhận ở mục 7 là căn cứ triển khai, gồm những điều chỉnh khác nguồn như bỏ gạo và thay ba món cơm chiên.

### 3.1. Tạo lại danh mục nguyên liệu và hàng bán — đã được yêu cầu

- Xóa bộ danh mục nguyên liệu cũ và dựng lại danh mục theo các nguyên liệu trong file gửi, **loại gạo theo quyết định đã chốt**. Bộ mới có **85 nguyên liệu**, gồm 50 nguyên liệu chính và 35 nguyên liệu còn lại; ba món thay thế không thêm nguyên liệu ngoài bộ này.
- Các tên có trong cả hai bộ cũng thuộc danh mục mới thống nhất; không giữ hai dòng trùng tên chỉ vì một dòng đến từ dữ liệu cũ.
- Xóa các dòng hàng bán cũ trong `store_items`, tạo lại theo ID nguyên liệu của bộ mới. Công thức, tồn kho và hàng bán phải đối chiếu cùng một danh tính nguyên liệu cụ thể.
- Giữ năm cửa hàng gốc, gồm tên, địa chỉ và tọa độ; thêm năm chi nhánh đã duyệt ở mục 3.4. Nội dung tạo lại trong đợt danh mục ban đầu là danh sách nguyên liệu mỗi nơi bán, quy cách gói và giá.
- Được tự đặt giá cho từng cặp chi nhánh–nguyên liệu và quy cách bán cho từng cặp chuỗi–nguyên liệu. Giá là **giá giả lập để chạy thử/demo**, không phải báo giá đã khảo sát hoặc xác nhận từ cửa hàng.
- Cùng một nguyên liệu ở các chi nhánh cùng chuỗi dùng cùng lượng trong một gói và đơn vị; giá có thể khác nhau. Kích thước gói có thể khác giữa các chuỗi. Mỗi dòng hàng bán lưu đúng nguyên liệu, lượng trong một gói, đơn vị và giá VNĐ cho cả gói đó.
- Quy cách bán phải tính được với đơn vị công thức/kho. Ví dụ công thức tính gram thì có thể bán gói 200 g hoặc 500 g; công thức tính quả/bìa/hộp thì dùng quy cách tương ứng. Việc tạo gói giả lập không tự xác định được khối lượng thật của một quả, bìa hoặc hộp.
- Giá/gói tham khảo trong danh mục nguyên liệu cũng phải được tạo nhất quán với bộ giả lập. Khi so phương án mua, dùng giá và quy cách của đúng cửa hàng, có làm tròn số gói cần mua.
- Dữ liệu giả lập cần được nhận diện rõ trong tài liệu và phần giao diện hiển thị giá/cửa hàng liên quan. Bộ giá đã tạo được lưu cố định trong database; không sinh lại ngẫu nhiên mỗi lần mở trang, khởi động server hoặc kiểm tra phương án.

### 3.2. Phân bổ nguyên liệu giữa các cửa hàng

**Quyết định mới đã được bạn đồng ý:** tách **chuỗi → chi nhánh**. Các chi nhánh Bách Hóa Xanh dùng cùng danh sách nguyên liệu nền và quy cách bán; không cố tình chia các nguyên liệu phổ biến hoặc tạo gói khác nhau giữa các chi nhánh chỉ để buộc đi nhiều điểm. Giá và tình trạng có hàng vẫn thuộc từng chi nhánh.

**Bộ giả lập đang áp dụng:** có 73 nguyên liệu chung cho cả ba chuỗi, cộng bốn nguyên liệu riêng của mỗi chuỗi. Mỗi chuỗi có 77/85 loại; mỗi chi nhánh của chuỗi có đủ 77 dòng hàng bán, dùng quy cách chung của chuỗi và giá riêng của chi nhánh. Toàn bộ 85 nguyên liệu đều có nguồn bán. Cách phân bổ này là dữ liệu demo của đồ án, không mô tả danh mục thực tế của các nhà bán lẻ.

| Loại nơi bán | Số cửa hàng/sạp | Nguyên liệu mỗi nơi | Dòng hàng bán |
| --- | ---: | ---: | ---: |
| Bách Hóa Xanh | 4 | 77 | 308 |
| WinMart+ | 3 | 77 | 231 |
| Co.opmart | 3 | 77 | 231 |
| Sạp thịt | 4 | 21 | 84 |
| Sạp hải sản | 4 | 16 | 64 |
| Sạp rau củ và trứng | 3 | 35 | 105 |
| Tổng | 21 | | 1.023 |

- Bốn loại riêng BHX: lòng gà, chân giò heo, cà pháo muối chua, mẻ. WinMart+: trứng vịt bắc thảo, đậu hũ trứng, kim chi cải thảo, tôm sú. Co.opmart: sườn bò, tôm càng xanh, sò điệp, ức vịt.
- Đậu que, cá nục, thịt bò thăn, xà lách và hành tím đều có trong danh mục BHX, gồm BHX 62 Trần Bình Trọng và BHX Nhiêu Tâm mới. Trạng thái hết hàng thuộc từng chi nhánh; chi nhánh mới khởi đầu kế thừa trạng thái nguồn.
- Quy cách chuẩn của các BHX lấy từ quy cách gốc của danh mục nguyên liệu (`ingredients.pack`), giống WinMart+. Ví dụ cà chua ở mọi BHX đều bán **1 quả/gói**, không còn chi nhánh bán 1 quả và chi nhánh bán 2 quả. Co.opmart thuộc chuỗi khác nên vẫn được giữ quy cách riêng; ví dụ gói tính gram lớn gấp 1,5 lần gói gốc.
- Cùng nguyên liệu và quy cách nhưng giá hoặc tình trạng có hàng giữa các chi nhánh có thể khác nhau, nên hệ thống vẫn có thể chọn hai chi nhánh cùng chuỗi nếu có lợi và thỏa ràng buộc. Không mặc định chỉ đi một cửa hàng hoặc ép đi nhiều chi nhánh.
- Database thêm `store_chains`, `chain_ingredients`, `stores.chain_id` và `store_items.available`. API trả `chainId`, `chainName` và `available`; solver bỏ qua dòng hết hàng. UI vẫn nhóm giỏ/tuyến theo chi nhánh cụ thể, có nhãn giải thích dữ liệu chung theo chuỗi và giá giả lập.
- Thuật toán xét nhu cầu cả đợt, trừ tồn, làm tròn gói, giới hạn ngân sách/khoảng cách và kiểm tra tuyến giữ nguyên. Thay đổi này sửa nguồn dữ liệu cửa hàng, không bảo đảm mọi địa chỉ hoặc ngân sách đều có phương án.
- Lần bổ sung chuỗi chỉ dựng lại danh mục hàng bán ở hai SQLite, không xóa kế hoạch, kho hoặc lịch sử đang có. Đề xuất cũ được đánh dấu hết hiệu lực; giỏ chưa mua cần kiểm tra lại. Giữ nguyên hóa đơn và snapshot của chuyến mua đang mở/tạm dừng.
- Lần thống nhất quy cách ngày 09/12/2026 cập nhật tại chỗ 77 dòng hàng của BHX 62 Trần Bình Trọng trong mỗi SQLite; không dựng lại hoặc đánh dấu có hàng trở lại. Giữ giá theo đơn giá quy đổi rồi làm tròn 500đ; ví dụ cà chua từ 2 quả/9.000đ thành 1 quả/4.500đ. `storePackagingModel=chain-shared-pack-v1` đánh dấu mô hình mới; bộ dựng danh mục cũng dùng cùng quy tắc để database mới không sinh lại quy cách khác giữa các BHX.

Ví dụ minh họa giá và quy cách **tự đặt** dưới đây giải thích cách tính. A và B là hai chi nhánh BHX giả định, dùng chung quy cách; Co.opmart thuộc chuỗi khác. Giá/gói thực tế dùng trong ứng dụng lấy từ bộ dữ liệu giả lập đã lưu ở SQLite, không coi bảng ví dụ này là toàn bộ dữ liệu đã nhập:

| Nguyên liệu | Cửa hàng | Quy cách bán | Giá giả lập / gói |
| --- | --- | --- | ---: |
| Thịt bò thăn | BHX — chi nhánh A | 200 g | 58.000đ |
| Thịt bò thăn | BHX — chi nhánh B | 200 g | 57.500đ |
| Thịt bò thăn | Co.opmart | 300 g | 84.000đ |
| Trứng gà | BHX — chi nhánh A | 6 quả | 20.000đ |
| Trứng gà | BHX — chi nhánh B | 6 quả | 19.500đ |

Ví dụ cần mua thêm 140 g bò thăn: BHX A yêu cầu mua một gói 200 g với 58.000đ; BHX B cũng một gói 200 g nhưng giá 57.500đ; Co.opmart yêu cầu một gói 300 g với 84.000đ. Giá theo kilogram thấp hơn chưa chắc làm số tiền phải trả cho lượng đang thiếu thấp hơn. Phương án cuối vẫn xét cả giỏ, tồn, gói và điều kiện đi mua.

### 3.3. Bỏ gạo khỏi danh mục món ăn — đã chốt

- Không đưa **Gạo tẻ** vào danh mục nguyên liệu mới hoặc bảng hàng bán giả lập. Bỏ gạo khỏi thành phần/định lượng, nhu cầu mua, phân bổ tồn, lượng sử dụng và dự chi của các công thức mới.
- Với món có cơm ăn kèm, bỏ phần tên “Cơm…” dùng để mô tả suất ăn và các bước nấu/dọn cơm. Ví dụ **“Cơm thịt bò thăn xào bông cải xanh” → “Thịt bò thăn xào bông cải xanh”**; giữ nguyên các thành phần và bước chế biến món còn lại.
- Ngân sách và chi phí phương án mới được hiểu là tiền nguyên liệu chế biến các món trong phạm vi ứng dụng, chưa gồm cơm ăn kèm. Dữ liệu nghiệp vụ cũ được xóa theo lựa chọn riêng của bạn sau khi sao lưu, không tính lại hóa đơn cũ bằng giá/công thức mới.
- Khẩu phần tiêu chuẩn và mức +25%/+50% được tính trên nguyên liệu còn lại của món, không gồm gạo. Không tự tăng thịt/rau để bù phần cơm đã bỏ; cần kiểm tra lại tăng khẩu phần và các trường hợp nguyên liệu theo đơn vị đếm khi triển khai. Câu hỏi gạo sống hay cơm chín không còn áp dụng.
- Bún, miến và bánh mì vẫn giữ khi thuộc công thức. Bỏ gạo không đồng nghĩa loại các nguyên liệu tinh bột khác.
- Quy tắc bỏ gạo áp dụng cho danh mục mới. Tồn gạo và các dữ liệu kế hoạch/kho/lịch sử cũ đã được xóa cùng đợt theo lựa chọn bạn xác nhận; bản sao trước thay đổi được giữ như mục 6.

Trong file gốc có ba món cơm chiên sử dụng cơm như thành phần tạo món:

| Mã món trong tài liệu nguồn | Tên món gốc | Công thức thay thế đã áp dụng |
| --- | --- | --- |
| 128 | Cơm chiên trứng gà, cà rốt & đậu que | Trứng gà xào cà rốt & đậu que. |
| 142 | Cơm chiên trứng vịt muối & đậu que cà rốt | Trứng vịt muối ăn kèm cà rốt & đậu que. |
| 149 | Cơm chiên trứng bắc thảo & đậu que | Trứng vịt bắc thảo trộn đậu que. |

**Đã chốt giữ 250 món bằng cách thay ba công thức trên.** Các món thay dùng đúng các nguyên liệu và lượng còn lại của nhánh sau khi bỏ gạo; không giữ tên/cách nấu cơm chiên. Công thức là dữ liệu mẫu cho đồ án, chưa được thử nấu thực tế.

### 3.4. Thêm năm chi nhánh thật — quyết định ngày 09/12/2026

Bạn đã duyệt thêm năm chi nhánh dưới đây, giữ năm chi nhánh hiện có. Đã chuyển cả hai SQLite có backup và mở rộng bộ tìm; đã kiểm clone dữ liệu, tính giỏ và tích hợp trên mô hình 10 cửa hàng.

| ID mới | Chi nhánh, địa chỉ thật tại TP.HCM | Tọa độ (vĩ độ, kinh độ) | Sao chép hàng bán từ |
| --- | --- | --- | --- |
| ST06 | WinMart+ — 331C Trần Hưng Đạo, phường Cầu Ông Lãnh | 10.7617002, 106.6901393 | ST05 — 440 Nguyễn Trãi |
| ST07 | WinMart+ — 37 Hồ Hảo Hớn, phường Cầu Ông Lãnh | 10.761201, 106.692315 | ST05 — 440 Nguyễn Trãi |
| ST08 | Co.opmart Hùng Vương — 96 Hùng Vương, phường An Đông | 10.7595226, 106.6714696 | ST04 — Co.opmart Cống Quỳnh |
| ST09 | Co.opmart Lý Thường Kiệt — 497 Hòa Hảo, phường Diên Hồng | 10.7598125, 106.6614522 | ST04 — Co.opmart Cống Quỳnh |
| ST10 | Bách Hóa Xanh — 10–12 Nhiêu Tâm, phường An Đông | 10.7521134, 106.676099 | ST01 — 102–104 Nguyễn Trãi |

Mỗi chi nhánh mới sao chép 77 dòng hàng bán, gồm ID nguyên liệu, quy cách, đơn vị, giá, trạng thái có hàng và thời điểm giá của nguồn; bản ghi mới có store_id riêng. Không thay giá/gói hoặc hàng bán của năm cửa hàng cũ. Địa chỉ và tọa độ là dữ liệu địa điểm đã tra cứu; giá, danh mục và trạng thái có hàng được kế thừa làm demo, không phải khảo sát tồn kho thực tế của chi nhánh mới.

Nguồn địa chỉ: [WinCommerce công bố hai địa điểm trong tin tuyển dụng](https://www.careerlink.vn/tim-viec-lam/nhan-vien-ban-hang-winmart-_-quan-1-quan-3/3685870), [Co.opmart Hùng Vương](https://co-opmart.com.vn/he-thong-sieu-thi/co-opmart-hung-vuong), [Co.opmart Lý Thường Kiệt](https://co-opmart.com.vn/he-thong-sieu-thi/co-opmart-ly-thuong-kiet), [BHX Nhiêu Tâm](https://www.bachhoaxanh.com/he-thong-sieu-thi/bhx-10-12-nhieu-tam-10-12-nhieu-tam-phuong-an-dong-thanh-pho-ho-chi-minh-viet-nam-4823). Tọa độ dùng ghim địa điểm/bản đồ và API locator BHX đã đối chiếu, không lấy tâm khung nhìn bản đồ làm ghim.

Kết quả sau chuyển: 10 cửa hàng, 770 hàng bán; bốn BHX, ba WinMart+, ba Co.opmart; vẫn 85 nguyên liệu/250 món. Hai DB integrity=ok/FK=0; clone khớp mọi cột dữ liệu nguồn. Backup app/seed/jobs và báo cáo ở `var/private/verified-branches-20261209-bc67de36/`. Giữ nguyên năm cửa hàng/hàng bán cũ, tài khoản, kế hoạch/kho/lịch sử và các snapshot đã mua; năm đề xuất chưa áp dụng được đánh stale, tăng version thiết lập. Giỏ đang cần kiểm tra lại vẫn giữ trạng thái đó. Chạy lặp không chèn trùng hoặc tăng version lần nữa. Bộ dựng danh mục và kiểm tra nhận đúng mô hình 10 cửa hàng, không tự seed khi khởi động.

### 3.5. Bổ sung 11 sạp bán lẻ — quyết định ngày 09/12/2026

Người dùng đã duyệt tên và yêu cầu triển khai bốn sạp thịt, bốn sạp hải sản, ba sạp rau củ và trứng. Mỗi sạp bán toàn bộ nguyên liệu thuộc nhóm của mình: 21 loại thịt (gồm gia cầm và chả lụa), 16 loại hải sản (gồm cá, tôm khô, chả cá), hoặc 35 loại rau củ/gia vị tươi/nấm/trứng. Không thay hàng bán và giá của 10 chi nhánh siêu thị.

| ID | Tên sạp mô phỏng | Địa điểm chợ thật |
| --- | --- | --- |
| ST11 | Sạp thịt Cô Ba | Chợ Bàu Sen |
| ST12 | Sạp thịt Chú Tư | Chợ Hòa Bình |
| ST13 | Sạp thịt Dì Sáu | Chợ Thái Bình |
| ST14 | Sạp thịt Anh Hùng | Chợ Bàn Cờ |
| ST15 | Hải sản Cô Năm | Chợ Bàu Sen |
| ST16 | Hải sản Chú Bảy | Chợ Hòa Bình |
| ST17 | Hải sản Anh Hải | Chợ Thái Bình |
| ST18 | Hải sản Chị Thủy | Chợ Bàn Cờ |
| ST19 | Rau củ & Trứng Cô Lan | Chợ Bàu Sen |
| ST20 | Rau củ & Trứng Dì Hoa | Chợ Hòa Bình |
| ST21 | Rau củ & Trứng Chị Hạnh | Chợ Thái Bình |

Địa chỉ chợ được tra cứu ngày 09/12/2026:

- [Chợ Bàu Sen](https://timduongdi.xim.tv/tin-tuc/cho-bau-sen-381-an-duong-vuong-phuong-3-quan-5-tphcm-new72268.html): 381 An Dương Vương, phường Chợ Quán; tọa độ xấp xỉ 10.75812, 106.67848.
- [Chợ Hòa Bình](https://vovgiaothong.vn/newsaudio/cho-hoa-binh--noi-luu-giu-phan-hon-cho-lon-d54653.html): 37 Bạch Vân, phường An Đông; 10.75205, 106.67565.
- [Chợ Thái Bình](https://tanitour.vn/cho-thai-binh-phuong-pham-ngu-lao/): đường Cống Quỳnh, phường Bến Thành; 10.76676, 106.68887.
- [Chợ Bàn Cờ](https://dantri.com.vn/thoi-su/tu-vung-lom-chinh-tri-den-dien-mao-moi-sau-sap-nhap-cua-phuong-ban-co-20250704001147051.htm): cổng vào 664 Nguyễn Đình Chiểu, phường Bàn Cờ; 10.76857, 106.68041.

Tọa độ tham khảo từ [danh mục địa điểm HCMC City Lens](https://viz.hapri.org/hcmc-diorama/reading.html). Các chợ đều trong bán kính 5km từ 227 Nguyễn Văn Cừ. Sạp cùng chợ dùng chung vị trí xấp xỉ của chợ, không bịa số sạp hoặc tọa độ riêng. Các tên người bán, danh mục, giá và tình trạng có hàng là dữ liệu mô phỏng, không xác nhận sự tồn tại của các sạp có tên này tại chợ.

Quy cách đã chốt:

- Thịt, hải sản, rau củ bán cân: tối thiểu **50g**, tăng từng **1g**. Có thể mua 51g, 52g hoặc 137g; không buộc mua bội số 50g. Mức tối thiểu áp riêng từng dòng tại từng sạp.
- Trứng: tối thiểu **1 quả**, tăng từng **1 quả**, không mua nửa quả hoặc cân theo gram.
- Giá cơ sở hàng cân là **50g**. Lấy đơn giá cao nhất của nguyên liệu trong 10 siêu thị, quy về 50g, cộng **1.000/1.500/2.000đ** tùy sạp rồi làm tròn lên đến đồng. Trứng quy về một quả rồi cộng mức tương ứng. Tiền hàng cân mỗi dòng = làm tròn lên `(số gram mua × giá 50g / 50)`, không làm tròn lên thành gói 50g.
- Giá sạp cao hơn khi so cùng lượng nhưng mua ít có thể rẻ hơn tổng tiền mua nguyên gói. Bộ chọn vẫn so tiền cả chuyến theo thứ tự mục 5.1, không mặc định ưu tiên sạp hay siêu thị.
- Công thức/kho giữ đơn vị gốc. Rau hiện tính bằng quả hoặc chim cút tính bằng con được quy đổi từ gram bằng khối lượng mỗi đơn vị đã có trong danh mục (ước lượng demo), lưu tỷ lệ chính xác trong snapshot giỏ/hóa đơn để lịch sử không đổi khi danh mục thay đổi.
- Giao diện, điều chỉnh giỏ, theo dõi mua, nhập kho, hóa đơn và dùng nguyên liệu phải cùng hiểu lượng gram/quả. Khi nhập 52g thì lưu và tính đúng 52g; trừ tiền/nhập kho một lần như luồng hiện tại.

Đã chuyển cả hai SQLite với backup app/seed/jobs tại `var/private/retail-stalls-20261209-c441ba6e/`, giữ tài khoản và dữ liệu nghiệp vụ cũ. Sáu đề xuất chưa áp dụng được đánh stale; giỏ đã mua/chuyến đi được giữ theo snapshot. Ví dụ dữ liệu thực trong danh mục demo: ba chỉ bò tại Sạp thịt Cô Ba **11.625đ/50g**, mua **52g trả 12.090đ**. Đây là giá mô phỏng theo công thức trên.

## 4. Tạo thực đơn ban đầu và đổi món

### 4.1. Tự động tạo thực đơn ban đầu — đã được làm rõ

Tôi hiểu hệ thống tiếp tục chọn một nguyên liệu chính chung cho các bữa trong ngày, nhưng nguyên liệu đó phải là **một loại cụ thể**. Ví dụ, hệ thống chọn **Thịt bò thăn** cho ngày 1 rồi chọn hai hoặc ba món khác nhau có nguyên liệu chính là thịt bò thăn, tùy số bữa đã thiết lập.

Luồng mong muốn:

1. Đọc thiết lập, điều kiện ăn uống, tồn còn dùng được và ngân sách của người dùng.
2. Xét các nguyên liệu chính cụ thể phù hợp để tạo phương án, ví dụ thịt bò thăn, sườn bò hoặc ức gà phi lê. Việc chọn này do hệ thống thực hiện trong luồng tự động.
3. Với một nguyên liệu cụ thể được chọn cho ngày, chọn các món khác nhau trong đúng nhánh đó cho các bữa. Chỉ cùng nhóm bò chưa đủ để coi thăn bò và sườn bò là cùng nguyên liệu chính.
4. Tính nhu cầu chung của cả đợt, phân bổ tồn theo đúng nguyên liệu/hạn dùng, tính phần phải mua và chi phí. Nếu tổ hợp chưa phù hợp, tiếp tục xét tổ hợp món hoặc nguyên liệu cụ thể khác trong quá trình tìm phương án.
5. Đưa ra thực đơn cùng phương án mua đã được kiểm tra để người dùng xem và lưu theo luồng hiện có.

Ví dụ ngày có ba bữa, hệ thống chọn **Thịt bò thăn** và sinh ba món từ file gửi, với tên dự kiến đã bỏ phần cơm ăn kèm:

- Thịt bò thăn xào bông cải xanh.
- Bò thăn lúc lắc & xà lách cà chua.
- Thịt bò thăn xào cần tây & cà chua.

Nhóm cha **Thịt bò** dùng để tổ chức danh mục và hỗ trợ các quy tắc liên quan; danh tính dùng để chọn các món có chung nguyên liệu trong ngày là **Thịt bò thăn**. Nội dung này cần thay đổi logic sinh thực đơn, đồng thời thống nhất với kho, công thức và luồng đổi món.

**Đã chốt xoay nhóm cha trong đợt tự động:** ví dụ ngày 1 thăn bò, ngày 2 ức gà, ngày 3 ba chỉ heo. Thăn bò ngày 1 → sườn bò ngày 2 vẫn cùng nhóm cha bò nên không được coi là xoay nhóm trong luồng tự động. Tồn được ưu tiên trong các lựa chọn đáp ứng quy tắc này, không tự phá ràng buộc xoay nhóm để dùng tồn. Giữ hợp đồng thực đơn người dùng tự chọn riêng như hệ thống hiện có; luồng đổi món mới vẫn bắt các bữa cùng ngày có chung một nguyên liệu cụ thể.

### 4.2. Người dùng chọn/đổi món

1. Người dùng mở phần chọn/đổi món cho một ngày còn được phép chỉnh.
2. Chọn nhóm cha, ví dụ **Thịt bò**.
3. Chọn nguyên liệu chính cụ thể, ví dụ **Thịt bò thăn**.
4. Hệ thống hiển thị các món trong nhánh đó, tiếp tục áp dụng điều kiện dị ứng, nguyên liệu loại trừ và chế độ ăn.
5. Người dùng chọn món cho từng bữa rồi kiểm tra phương án. Hệ thống tính lại phần tồn có thể dùng, nguyên liệu cần mua thêm và chi phí của cả đợt trước khi lưu.

Ví dụ, nhánh **Thịt bò → Thịt bò thăn** có thể hiện món **Thịt bò thăn xào bông cải xanh** và **Bò thăn lúc lắc & xà lách cà chua**, là các món từ file gửi với tên dự kiến đã bỏ phần cơm ăn kèm. Món có bò thăn chỉ là thành phần phụ không tự được xếp vào nhánh này.

Luồng đổi món dùng cùng khái niệm nguyên liệu chính cụ thể như luồng tạo ban đầu: một loại chung cho ngày, món từng bữa có thể khác nhau. Nếu đổi nguyên liệu cụ thể, các lựa chọn món trong ngày cần được kiểm tra/chọn lại.

Tầng phân nhóm phục vụ chọn món cần tách khỏi thông tin dùng để lọc chế độ ăn. Ví dụ nhóm **Chả / Nấm** chứa cả chả thịt, chả cá và nấm; chọn nhóm này không có nghĩa tất cả món đều ăn chay. Đậu hũ trứng cũng phải được nhận diện có trứng.

API hiện bổ sung `allergenGroups` cho thành phần xác định rõ như trứng trong đậu hũ trứng; backend và client đều dùng khi lọc dị ứng. Thông tin này độc lập với nhóm cha/ID nguyên liệu chính, nên không làm món đổi sang nhánh Trứng.

## 5. Tận dụng nguyên liệu tồn và tối ưu chi phí

Tôi hiểu mục tiêu là tận dụng **đúng nguyên liệu còn dùng được**, gồm cả nguyên liệu chính và phụ, để giảm tiền mua bổ sung cho thực đơn.

- Kho, công thức và giá mua cần cùng trỏ tới ID của nguyên liệu cụ thể. Tồn **thịt bò thăn** được đối chiếu với món dùng **thịt bò thăn**; cùng thuộc nhóm bò chưa đủ để tự thay cho bắp bò hoặc sườn bò.
- Một loại nguyên liệu xuất hiện ở nhiều món cần được cộng nhu cầu trong đợt mua, phân bổ tồn theo ngày/hạn dùng và chỉ trừ mỗi phần tồn một lần.
- Sau khi trừ tồn mới tính phần thiếu và làm tròn theo gói bán. Cần xét tiền của toàn bộ giỏ mua thêm, cùng chi phí đi mua theo cơ chế hiện có, thay vì chỉ so giá tham khảo từng món.
- Đề xuất món ưu tiên nguyên liệu sắp hết hạn, phần nguyên liệu chính/phụ có sẵn và phần tiền mua thêm trong các lựa chọn hợp lệ. Hạn dùng, ngân sách và xoay nhóm cha của luồng tự động vẫn là điều kiện phải thỏa mãn.
- Dữ liệu giá/gói bán giả lập của loại mới phải gắn đúng loại đó và cửa hàng tương ứng. Giá của “Thịt bò” chung trong bộ cũ không tự trở thành giá cho mọi phần thịt bò; trường hợp thiếu dữ liệu cần được thể hiện rõ khi kiểm tra phương án.

**Ví dụ minh họa, các số sau không phải giá/gói đã có trong database:** còn 400 g bò thăn dùng được cho các ngày cần nấu; ba món trong đợt cần tổng 540 g. Phần thiếu là 140 g. Nếu cửa hàng bán gói 200 g thì phương án mua một gói, còn dư dự kiến 60 g sau khi nấu đủ. Rau và các nguyên liệu phụ còn trong công thức vẫn được tính riêng theo cùng nguyên tắc; không tính gạo.

Đề xuất tự động phải dùng nguyên liệu chính cụ thể ngay khi tạo thực đơn như mục 4.1, và đánh giá tổ hợp món theo phần tồn thực dùng được cùng tiền mua bổ sung. Mức tiết kiệm còn phụ thuộc công thức, giá/gói mua và cách xếp hạng phương án. Tôi chưa hiểu yêu cầu này là cam kết tìm được mức giá thấp nhất tuyệt đối trong mọi trường hợp.

### 5.1. Xếp hạng cả giỏ và tuyến mua — quyết định ngày 09/12/2026

Bạn đã đồng ý hạ ưu tiên “ít gói nhất” xuống cuối và triển khai thử cách so giỏ mua thuận tiện hơn. Đã triển khai local theo thứ tự:

1. Giữ điều kiện bắt buộc: đủ lượng, hạn dùng, nguồn bán hợp lệ/còn hàng, khoảng cách và tiền mua hàng trong ngân sách.
2. So **tiền hàng thực trả + chi phí đi lại quy đổi** của cả chuyến mua. Chi phí đi lại quy đổi dùng để xếp hạng, không tự cộng vào hóa đơn hoặc trừ thêm ngân sách thực phẩm.
3. Nếu chi phí cả chuyến bằng nhau, ưu tiên ít cửa hàng thực sự cần ghé hơn.
4. Nếu vẫn bằng nhau, ưu tiên ít nguyên liệu bị chia sang nhiều nguồn mua hơn.
5. Tiếp tục ưu tiên ít phần dư khó dùng hơn; lượng dư được chuẩn hóa theo nhu cầu từng nguyên liệu và hệ số bảo quản để không cộng trực tiếp gram với quả.
6. Cuối cùng mới ưu tiên ít gói hơn, sau đó dùng thứ tự mã ổn định.

Với thực đơn cố định, bộ chọn xét các tập nơi bán thực sự có mua, giữ các phương án gói/cân/quả cần thiết cho từng tập rồi so cả tuyến. Danh mục mới có 21 nơi bán tại 14 địa điểm: sạp cùng chợ có ID/giá riêng nhưng quãng đường giữa chúng bằng 0 trong mô hình vị trí xấp xỉ. Tuyến dùng Held–Karp theo địa điểm; đi bộ giữ đồng thời chi phí và quãng đường để xét đúng giới hạn tổng. Cache và cận dưới tiền hàng/tuyến loại sớm các nhánh không thể thắng; các phương án cân đáp ứng mức tối thiểu/bước 1g và làm tròn tiền mỗi dòng. Không trả giỏ thử đầu tiên chỉ vì đã đủ và trong ngân sách, không ngầm bỏ nơi bán để giữ giới hạn 10 cũ. Nếu vượt phạm vi địa điểm hoặc chạm giới hạn nguồn lực thì báo chưa hoàn tất, không dùng giới hạn đó để kết luận thiếu tiền.

Ví dụ cà chua cần 3 quả: nếu mua 3 gói một quả tại BHX và mua 1 gói tại BHX + 1 gói hai quả tại Co.opmart đều 13.500đ, số gói thấp hơn không còn tự thắng việc gom nguồn mua. Với bò thăn, tiết kiệm 1.000đ ở một chi nhánh khác phải được so cùng phần chi phí đi lại tăng thêm trước khi chọn.

Phạm vi này đổi cách chọn giỏ cho nhu cầu của một thực đơn đã xét; luồng tự động vẫn giữ chính sách nguyên liệu cụ thể/ngày, xoay nhóm cha và ưu tiên tồn. Không cam kết tìm thực đơn rẻ nhất trong toàn bộ mọi tổ hợp món. Giỏ thủ công được kiểm đúng số gói người dùng nhập; hóa đơn, kho và chuyến mua cũ không bị tự sửa. Snapshot đề xuất mới có nhãn chính sách `whole-trip-1` để phân biệt kết quả thuật toán cũ.

**Kết quả thử đúng thực đơn từ ảnh:** tiền hàng vẫn 281.500đ, từ ba điểm xuống hai điểm — BHX 62 Trần Bình Trọng rồi Co.opmart Cống Quỳnh. Cà chua và tỏi được gom về một nguồn; đậu que và cá nục vẫn chia nguồn do ghép gói giảm tiền hàng. Tổng gói tăng từ 22 lên 23, phù hợp việc xét số gói sau các tiêu chí khác. Solve và verify giỏ mới đạt; riêng bước chọn giỏ mất khoảng 0,0675 giây, không phải thời gian tìm toàn bộ thực đơn. Các bài kiểm tra chọn lọc và trình duyệt đạt theo `PROGESS.md`; server local đã được nạp lại. Giỏ đang lưu được giữ nguyên cho tới khi người dùng kiểm tra/chấp nhận giỏ mới.

**Sau khi thêm năm chi nhánh:** cùng thực đơn/vị trí đã lưu, giỏ thử vẫn 281.500đ, đi Co.opmart Hùng Vương → BHX 62 Trần Bình Trọng; khoảng cách ước tính giảm từ 4,774km xuống 3,239km. Riêng tính giỏ nguội khoảng 0,046 giây. Đã thử thêm tại điểm trường 227 Nguyễn Văn Cừ, có/không tủ lạnh và có xe/đi bộ; đó là QA trong RAM/TEMP, không áp giỏ vào tài khoản thật. Server đã nạp lại để ứng dụng sử dụng danh mục và bộ tìm mới.

## 6. Phạm vi dữ liệu và các hành vi cần giữ

**Phạm vi bạn đã xác nhận trong đợt thay bộ món ban đầu:** tạo lại danh mục nguyên liệu, món/công thức và hàng bán; xóa kế hoạch, thực đơn, kho, hóa đơn/lịch sử mua, đánh giá/ghi nấu và các chuyến mua cũ để dùng bộ mới từ đầu. Món yêu thích gắn danh mục cũ cũng được xóa khi bỏ liên kết món cũ. Giữ nguyên database tài khoản/phiên, thông tin năm cửa hàng, settings, nơi ở, chat và lượt đăng nhập. Đợt thêm chi nhánh ở mục 3.4 chỉ thêm cửa hàng/hàng bán, không lặp lại việc xóa nghiệp vụ này.

Khi triển khai, cần lưu ý:

- `var/application.sqlite3` là dữ liệu nghiệp vụ đang chạy; `backend/data/catalog.sqlite3` là danh mục khởi tạo cho database mới. Cả hai cần được xử lý nhất quán để máy đang dùng và máy khởi tạo mới nhận đúng danh mục.
- Nguyên liệu mới dùng ID từ 1001, món mới dùng 1000 + mã trong tài liệu nguồn; không tái sử dụng ID cũ cho đối tượng khác. Các liên kết cũ được xóa theo thứ tự FK trong transaction trên bản chuẩn bị trước khi nhập danh mục mới.
- Không suy diễn tồn **Thịt bò** chung thành thăn/bắp. Theo lựa chọn xóa dữ liệu cũ, kho bắt đầu trống; các bản sao SQLite trước chuyển dữ liệu giữ nguyên thông tin cũ để phục hồi khi cần.
- Giữ dữ liệu tài khoản/phiên trong `var/auth.sqlite3`, dữ liệu từng tài khoản và việc kiểm tra quyền/version khi lưu.
- Giữ nhịp mua ba ngày khi có tủ lạnh, theo từng ngày khi không có tủ lạnh. Chế độ không tủ lạnh tiếp tục chỉ dùng nguyên liệu mua cho ngày đó theo chính sách hiện tại.
- Giữ quy tắc ghi mua/cộng kho/trừ tiền một lần, ghi dùng nguyên liệu riêng và khóa phần thực đơn đã mua/đã dùng hoặc đang trong chuyến mua sắm.
- Đã sao lưu SQLite trước khi chuyển, kiểm tra candidate và integrity/FK sau áp dụng. Bản sao cũ và báo cáo chuyển dữ liệu nằm tại `var/private/catalog-v2-20261208-0c1e8d14/` (ignored). Database tài khoản có SHA-256 không đổi sau chuyển.

Phạm vi có thể liên quan danh mục của Đạt; bộ chọn và lưu của Vĩ; policy đề xuất của Kiên; công thức, sở thích và chế độ ăn của Trí; mua sắm/ngân sách/lịch sử của Danh. Dữ liệu tài khoản của Phúc cần được bảo toàn. Thay đổi phải nối qua các hợp đồng tích hợp hiện có.

## 7. Các quyết định đang áp dụng

| Nội dung | Quyết định triển khai |
| --- | --- |
| Bộ món | Dùng 250 món mới; thay toàn bộ danh mục cũ. |
| Ba món cơm chiên | Thay bằng ba món không dùng gạo tại mục 3.3. |
| Xoay giữa các ngày | Luồng tự động xoay nhóm cha; trong ngày dùng chung nguyên liệu cụ thể. |
| Ưu tiên tồn | Ưu tiên trong các phương án thỏa quy tắc xoay ngày, dị ứng, hạn dùng và ngân sách. |
| Khẩu phần | Dùng định lượng gốc sau khi bỏ gạo làm tiêu chuẩn cho đồ án; +25%/+50% tiếp tục theo policy hiện có. Đây không phải khẩu phần dinh dưỡng đã thẩm định. |
| Chia cửa hàng | 73 loại chung + bốn loại riêng mỗi chuỗi; 77 loại mỗi chi nhánh, 770 dòng hàng tại 10 cửa hàng. Thêm 11 sạp chuyên nhóm với 253 dòng bán cân/quả; tổng 21 nơi bán/1.023 dòng. Cùng chuỗi dùng chung danh mục nền và quy cách bán; giá/tình trạng có hàng theo chi nhánh. |
| Giá/gói/hạn mẫu và đơn vị | Giá/gói và hạn ngày là dữ liệu mô phỏng được đánh dấu. Khối lượng quy đổi theo đơn vị đếm chỉ là ước tính để tính tăng khẩu phần; lượng kho/mua vẫn giữ quả/bìa/hộp/cây/con. |
| Dữ liệu người dùng | Đợt thay bộ món ban đầu đã xóa nghiệp vụ cũ sau backup theo lựa chọn của bạn. Đợt bổ sung chuỗi giữ dữ liệu đang có; chỉ làm cũ đề xuất và yêu cầu kiểm lại giỏ chưa mua. |
| Gia vị | Dùng các thành phần có định lượng trong file sau khi bỏ gạo; dầu ăn/gia vị nêm chung ngoài danh sách chưa tính vào tiền mua. Tổng chi phí được hiểu trong phạm vi dữ liệu đó. |

Các lựa chọn đã xác nhận được ghi tại đây để không hỏi lại khi triển khai. Bạn có thể chỉnh khi muốn đổi phạm vi; kiểm thử và các giới hạn thực tế được ghi trong `PROGESS.md`.

## 8. Dấu hiệu hoàn thành mong muốn sau khi đã chốt và triển khai

- Chọn **Thịt bò → Thịt bò thăn** chỉ ra các món thuộc nhánh bò thăn và phù hợp điều kiện ăn uống.
- Ngay khi tự động tạo thực đơn ban đầu, hệ thống chọn một nguyên liệu cụ thể cho ngày rồi sinh hai hoặc ba món khác nhau cùng nhánh cho các bữa; không dùng chung nhóm bò để thay cho điều kiện cùng loại cụ thể.
- Tồn kho được đối chiếu đúng loại; hệ thống không gộp các phần thịt chỉ vì cùng nhóm cha.
- Khi chọn/đổi món, phương án phản ánh nhu cầu của cả đợt, phần tồn thực dùng được, phần cần mua và tiền mua sau làm tròn gói.
- Luồng tự động và luồng đổi món dùng cùng danh mục chi tiết; quy tắc theo ngày áp dụng đúng quyết định bạn đã chốt.
- Nghiệp vụ cũ đã xóa theo lựa chọn có backup, tài khoản và cửa hàng giữ nguyên; các lần mua mới không bị ghi/trừ tiền lặp.
- Trường hợp thiếu giá, quy đổi hay dữ liệu khẩu phần được báo đúng; kết quả tối ưu được đánh giá trên dữ liệu đã có.
- Danh mục nguyên liệu và hàng bán cũ được thay bằng bộ mới; hàng bán ở từng cửa hàng trỏ đúng ID mới, giá/gói giả lập được lưu ổn định và có nhận diện rõ.
- Danh mục/công thức mới không còn gạo; tên và cách nấu phù hợp món sau khi bỏ cơm ăn kèm. Ba món cơm chiên đã được thay hoặc loại theo quyết định tiếp theo, không giữ công thức thiếu thành phần tạo món.
- Ngân sách, nhu cầu mua và tăng khẩu phần của danh mục mới không tính gạo; bản sao dữ liệu cũ không bị sửa ngược.
- Tổng danh mục có đủ nơi bán; 10 chi nhánh có 77 loại mỗi nơi, 770 dòng; 11 sạp có thêm 253 dòng, tổng 1.023 dòng tại 21 nơi bán. Các BHX có cùng tập nguyên liệu nền và quy cách bán; giá/tình trạng có hàng vẫn theo chi nhánh. Dòng hết hàng không được dùng để lập giỏ mới. Quy cách mới không sửa ngược quy cách, giá hoặc lượng mua đã chụp trong hóa đơn/chuyến mua được bảo vệ.

## 9. Tìm và lưu trước đợt tiếp theo — quyết định ngày 09/12/2026

- Trong **Thiết lập kế hoạch**, vùng hành động có thêm nút **Tìm phương án cho đợt tiếp theo — ngày 4–6** sau khi phương án đợt hiện tại đã được chấp nhận và lưu. Không bắt buộc phải ghi mua mới thấy nút.
- Nút luôn hiện nhưng làm mờ, không bấm được khi chưa tới thời điểm. Với tủ lạnh, ngày 1–2 chưa được tìm đợt 4–6; tới ngày 3 thì bật. Sau khi lưu đợt 4–6, nút chuyển tới đợt 7–9 và đợi ngày 6. Có lời nhắc ngày mở; hết đợt trong kỳ thì không hiện nút.
- Giữ nhịp mua ba ngày khi có tủ lạnh, từng ngày khi không có tủ lạnh; đợt cuối chỉ gồm ngày còn lại. Không có tủ lạnh có thể tìm ngày tiếp theo ngay trong ngày hiện tại sau khi đã chốt phương án hôm nay.
- Tìm trước dùng thiết lập đã lưu. Nếu đang sửa thiết lập hoặc địa chỉ chưa lưu, nút tạm khóa và nhắc hoàn tất/hoàn tác nháp trước.
- Chấp nhận phương án tương lai chỉ bổ sung thực đơn và giỏ **Dự kiến** vào cùng kế hoạch. Ngày hiện tại, thực đơn đợt cũ, giỏ đang mua, tồn kho, hóa đơn và thực chi được giữ nguyên; không tự ghi mua hay trừ tiền.
- Dự toán giữ riêng lượng tồn còn cần dùng trước đợt mới và dự chi các đợt đã chốt nhưng chưa mua. Không coi hàng chưa mua là tồn kho sẵn có. Số dự kiến có thể thay đổi theo giá, hạn dùng, tồn và thực chi thực tế.
- Khi tới đợt đã lưu trước, phải kiểm tra lại **đúng các món đã lưu**, tính lại tồn/giá/hạn mức rồi chấp nhận trước khi mua hoặc ghi nấu. Người dùng có thể chủ động chọn tìm phương án khác nếu muốn đổi.
- Phần **Thực đơn hôm nay** giữ các nút ngày đã lưu trước đó và bổ sung ngày mới. Ví dụ lưu đợt 4–6 thì có thể xem lại ngày 1–3 và xem trước ngày 4–6; thanh ngày cuộn ngang trên màn hình hẹp. Xem trước không chuyển ngày thực tế. Các nút ghi nấu/đánh giá của đợt dự kiến bị khóa.

Phạm vi này bổ sung lịch tìm/lưu trước, không thay bộ chọn nguyên liệu chính cụ thể, xoay nhóm cha hay thuật toán chọn giỏ/cửa hàng đã thống nhất. Kiểm thử và trạng thái triển khai được ghi trong `PROGESS.md`.

**Trạng thái thực hiện:** hai SQLite hiện có 85 nguyên liệu/250 món/21 cửa hàng-sạp/1.023 hàng bán, gồm gói siêu thị, hàng cân tối thiểu 50g bước 1g và trứng từng quả. Các lần mở rộng danh mục giữ dữ liệu nghiệp vụ hiện có và tài khoản; giỏ chưa mua cần kiểm tra lại. Backup thêm sạp ở `var/private/retail-stalls-20261209-c441ba6e/`; các backup giai đoạn trước được ghi trong `PROGESS.md`. Không sửa file nguồn `mon_an.md` hoặc README; phần bổ sung 11 sạp chưa commit/push.

Giới hạn tăng khẩu phần đang giữ nguyên: ba món sau không tăng được +25%/+50% vì thực phẩm đều theo đơn vị đếm, phần hành lá là gia vị. Ứng dụng báo không đáp ứng khẩu phần, không tự tăng lượng đếm để né lỗi:

| ID món | Tên món |
| --- | --- |
| 1134 | Canh khổ qua nấu trứng vịt & hành lá |
| 1155 | Bánh mì đậu hũ trắng chiên giòn & dưa leo |
| 1159 | Canh khổ qua nấu đậu hũ chiên |
