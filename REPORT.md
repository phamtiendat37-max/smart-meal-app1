# BÁO CÁO DỰ ÁN: BẾP SINH VIÊN (STUDENT KITCHEN ASSISTANT)

> **Môn học**: Tư duy tính toán (Computational Thinking) — Đại học Khoa học Tự nhiên, ĐHQG-HCM (HCMUS)  
> **Nhóm thực hiện**: Family Guy  
> **Thành viên**: Dũng, Trí, Vĩ, Đạt, Phúc, Danh, Kiên  
> **Ngày hoàn thành**: 20/11/2026  
> **Tài liệu tham chiếu mã nguồn**: [systemflow.md](file:///d:/HCMUS/Family-guy-private/Project%20AI%20Assistant/systemflow.md), [AGENTS.md](file:///d:/HCMUS/Family-guy-private/Project%20AI%20Assistant/AGENTS.md), [PROGESS.md](file:///d:/HCMUS/Family-guy-private/Project%20AI%20Assistant/PROGESS.md)

---

## MỤC LỤC
1. [Project Analysis (Phân tích Dự án & Ứng dụng Tư duy tính toán)](#1-project-analysis-phân-tích-dự-án--ứng-dụng-tư-duy-tính-toán)
2. [Feature Specification (Đặc tả Tính năng Hệ thống)](#2-feature-specification-đặc-tả-tính-năng-hệ-thống)
3. [System Design (Thiết kế Hệ thống & Quyết định Kiến trúc)](#3-system-design-thiết-kế-hệ-thống--quyết-định-kiến-trúc)
4. [MVP Feature Selection (Lựa chọn Tính năng MVP theo MoSCoW)](#4-mvp-feature-selection-lựa-chọn-tính-năng-mvp-theo-moscow)
5. [Testing (Kế hoạch Kiểm thử, Bộ ca thử & Kết quả Thực tế)](#5-testing-kế-hoạch-kiểm-thử-bộ-ca-thử--kết-quả-thực-tế)
6. [Computational Thinking Synthesis (Tổng hợp Ứng dụng Tư duy tính toán)](#6-computational-thinking-synthesis-tổng-hợp-ứng-dụng-tư-duy-tính-toán)

---

## 1. Project Analysis (Phân tích Dự án & Ứng dụng Tư duy tính toán)

### 1.1. Bối cảnh và Phân tích Vấn đề (Problem Analysis)
Sinh viên sống xa nhà tại các đô thị lớn phải đối mặt với bài toán tối ưu hóa chi tiêu và dinh dưỡng hàng ngày:
- **Ngân sách cố định và eo hẹp**: Định mức ăn uống thường dao động từ $40.000$đ đến $60.000$đ/ngày. Một sai lệch nhỏ trong việc mua sắm có thể dẫn đến thâm hụt tài chính cuối tháng.
- **Lãng phí thực phẩm do quy cách đóng gói và hạn bảo quản**: Siêu thị và cửa hàng tiện lợi thường bán thực phẩm theo gói nguyên (ví dụ: khay thịt 300g–500g, túi rau 300g), trong khi một bữa ăn cá nhân chỉ cần lượng nhỏ (ví dụ: 100g thịt, 80g rau). Sinh viên không có kế hoạch gom nhu cầu sẽ mua thừa, dẫn đến thực phẩm hư hỏng trước khi dùng hết.
- **Thiếu kỹ năng lên thực đơn cân đối**: Dễ lặp lại món ăn gây ngán, hoặc chọn món có nguyên liệu không tương thích với những gì đang có sẵn trong tủ lạnh.
- **Khoảng cách và giá cả phân tán giữa các điểm bán**: Việc đi nhiều cửa hàng để gom đủ nguyên liệu giá rẻ có thể phát sinh chi phí di chuyển hoặc tốn quá nhiều thời gian nếu không được tối ưu theo vị trí nơi ở.

### 1.2. Phân tích Yêu cầu (Requirements Analysis)
- **Yêu cầu chức năng cốt lõi**:
  - Hỗ trợ cá nhân hóa: Nhập ngân sách, thời gian, số bữa (2 hoặc 3 bữa/ngày), mức dinh dưỡng (Tiêu chuẩn, +25%, +50%), dị ứng/chế độ ăn và tồn kho tủ lạnh ban đầu.
  - Tự động tìm kiếm tổ hợp thực đơn thỏa mãn ngân sách chu kỳ và các ràng buộc về nhóm đạm, sở thích, hạn bảo quản.
  - Tối ưu hóa giỏ đi chợ theo từng cửa hàng: Làm tròn theo gói nguyên, tận dụng tối đa tồn kho, chọn điểm bán gần nơi ở có tổng chi phí nhỏ nhất.
  - Quản lý kho theo nguyên tắc hạn dùng và cập nhật ngân sách theo chi tiêu thực tế (không trừ tiền hai lần).
- **Yêu cầu phi chức năng**:
  - **Hiệu năng & Khởi chạy**: Kiến trúc thuần (Vanilla HTML/CSS/JS + Python stdlib + SQLite), không yêu cầu build tools hay database server độc lập; khởi chạy nội bộ nhanh chóng.
  - **Tính toàn vẹn dữ liệu**: Kiểm soát xung đột phiên bản (Optimistic Locking với trường `version`), đảm bảo tính nhất quán qua các transaction SQLite.
  - **Bảo mật**: Mật khẩu băm an toàn, mã hóa phiên làm việc, không lưu trữ dữ liệu nhạy cảm trên mã nguồn mở.

### 1.3. Ứng dụng các Kỹ thuật Tư duy Tính toán (Computational Thinking Techniques)
Dự án áp dụng chặt chẽ 4 trụ cột của Tư duy tính toán để giải quyết triệt để bài toán:

```mermaid
flowchart TD
    Problem["Bài toán: Tối ưu Bữa ăn & Chi tiêu Sinh viên"]
    
    Problem --> Dec["1. Phân rã (Decomposition)"]
    Problem --> Pat["2. Nhận diện mẫu (Pattern Recognition)"]
    Problem --> Abs["3. Trừu tượng hóa (Abstraction)"]
    Problem --> Alg["4. Thiết kế thuật toán (Algorithm Design)"]
    
    Dec --> D1["Tài khoản & Xác thực"]
    Dec --> D2["Lập kế hoạch & Vị trí"]
    Dec --> D3["Sinh thực đơn & Kiểm tra ngân sách"]
    Dec --> D4["Chọn cửa hàng & Tối ưu giỏ hàng"]
    Dec --> D5["Quản lý kho tủ lạnh & Tài chính"]
    
    Pat --> P1["Chu kỳ đi chợ 3 ngày cố định"]
    Pat --> P2["Xoay vòng nhóm đạm theo ngày"]
    Pat --> P3["Quy cách gói đóng sẵn tại cửa hàng"]
    
    Abs --> A1["Mô hình hóa món: ID, Needs, Main Protein"]
    Abs --> A2["Kho: Lô hàng với Hạn dùng (Lots & Expiry)"]
    Abs --> A3["Vị trí: Tọa độ phẳng & Khoảng cách Haversine"]
    
    Alg --> AL1["Quay lui & Cắt nhánh (Backtracking)"]
    Alg --> AL2["Tham lam & Quy hoạch động (Greedy + DP)"]
    Alg --> AL3["Trừ kho FEFO (First-Expired-First-Out)"]
```

1. **Phân rã vấn đề (Decomposition)**:
   - Thay vì giải quyết một bài toán khổng lồ (quản lý cuộc sống sinh viên trong cả tháng), hệ thống chia nhỏ thành 5 mô-đun độc lập có giao tiếp chặt chẽ:
     - *Mô-đun Quản lý Tài khoản & Phiên*: Xác thực, lưu trữ hồ sơ, quản lý vị trí nơi ở.
     - *Mô-đun Lập kế hoạch*: Tiếp nhận ràng buộc dinh dưỡng, chi phí, sở thích và kho ban đầu.
     - *Mô-đun Giải thuật Thực đơn & Ngân sách*: Tổ hợp món và phân bổ tài chính theo chu kỳ ngắn hạn.
     - *Mô-đun Tối ưu Đi chợ*: Khớp nhu cầu nguyên liệu với quy cách đóng gói và vị trí cửa hàng.
     - *Mô-đun Vận hành Bếp & Theo dõi*: Trừ kho khi nấu theo ngày, cập nhật thực chi khi mua sắm.

2. **Nhận diện mẫu (Pattern Recognition)**:
   - *Mẫu chu kỳ 3 ngày*: Nhận thấy thực phẩm tươi sống (thịt, cá, rau xanh) ở điều kiện tủ lạnh sinh viên thường có hạn bảo quản tối ưu từ 2–3 ngày; sinh viên thường đi chợ cách nhật hoặc 3 ngày/lần. Do đó, kế hoạch tổng thể (ví dụ: 9 ngày, 30 ngày) được chia thành các đợt 3 ngày cố định.
   - *Mẫu xoay vòng nguyên liệu chính*: Người dùng có xu hướng ngán nếu ăn liên tục cùng một loại đạm. Nhận diện mẫu này giúp định hình quy tắc: *Trong cùng một ngày, các bữa dùng chung một nhóm đạm chính (tiết kiệm việc mua lẻ và chế biến), nhưng giữa các ngày trong chu kỳ 3 ngày phải đổi nhóm đạm* (ví dụ: Ngày 1 - Đậu phụ, Ngày 2 - Gà, Ngày 3 - Trứng).
   - *Mẫu bán lẻ gói cố định*: Cửa hàng không bán lẻ theo gram cần dùng mà bán theo gói (pack size). Bài toán mua sắm thực chất là bài toán tìm bội số nguyên của các gói bán.

3. **Trừu tượng hóa (Abstraction)**:
   - Loại bỏ các yếu tố ngoại cảnh gây nhiễu: tắc đường, thời tiết, cảm xúc nấu nướng, loại phương tiện cá nhân.
   - Trừu tượng hóa thực thể:
     - **Món ăn**: Thu gọn thành tập hợp `needs` (ID nguyên liệu $\to$ định lượng cần), nhóm nguyên liệu chính (`main_groups`), chi phí ước tính, và vai trò nguyên liệu (chính/phụ).
     - **Tồn kho tủ lạnh**: Mô hình hóa thành các lô hàng (`inventory_lots`: `id`, `key`, `qty`, `expiry`).
     - **Cửa hàng**: Mô hình hóa thành tọa độ địa lý $(\text{lat}, \text{lon})$, danh mục gói hàng (`pack`, `price`, `life`).
     - **Khoảng cách**: Trừu tượng hóa thành khoảng cách đường chim bay tính bằng công thức Haversine.

4. **Thiết kế thuật toán (Algorithm Design)**:
   - Thiết kế các thuật toán tối ưu hóa tổ hợp chính xác: Backtracking cắt nhánh để chọn món; Greedy kết hợp DP memoization để chọn gói mua; FEFO để quản lý tồn kho; PBKDF2-HMAC-SHA256 để mã hóa mật khẩu; Nominatim Geocoding để chuẩn hóa vị trí.

---

## 2. Feature Specification (Đặc tả Tính năng Hệ thống)

| Mã | Tên tính năng | Mô tả chức năng | Hành vi & Kết quả kỳ vọng |
|---|---|---|---|
| **F01** | **Xác thực & Bảo mật Tài khoản** | Quản lý đăng ký, đăng nhập, bảo vệ phiên và khôi phục mật khẩu qua OTP. | - Mật khẩu được băm bằng muối với PBKDF2-HMAC-SHA256.<br>- Session cookie an toàn định danh tài khoản, kiểm tra chống CSRF qua header `X-Bep-Request`. |
| **F02** | **Thiết lập Kế hoạch & Xác định Nơi ở** | Biểu mẫu nhập ngân sách, số ngày (1–365), số bữa (2–3), mức dinh dưỡng, món thích, dị ứng, tủ lạnh có sẵn và geocoding địa chỉ nơi ở. | - Kiểm tra ràng buộc hợp lệ: ngân sách $\ge 40.000$đ/ngày.<br>- Tích hợp OpenStreetMap/Nominatim đổi địa chỉ thành tọa độ $(\text{lat}, \text{lon})$.<br>- Thẻ xem nhanh tính toán chi phí tối thiểu và cảnh báo tức thì. |
| **F03** | **Đề xuất Thực đơn Chu kỳ 3 ngày** | Tìm tổ hợp món ăn khả thi cho đợt 3 ngày hiện tại, thỏa mãn khẩu vị, dị ứng và hạn mức ngân sách đợt. | - Áp dụng thuật toán Quay lui cắt nhánh.<br>- Đảm bảo chung nhóm đạm trong ngày, xoay nhóm đạm trong 3 ngày.<br>- Ưu tiên món thích vào ngày đầu chu kỳ.<br>- Giữ nguyên các ngày đã thanh toán khi cập nhật. |
| **F04** | **Chọn Cửa hàng & Tối ưu Giỏ hàng** | Tính toán danh sách mua sắm, chọn cửa hàng gần nơi ở và xác định số gói nguyên cần mua với chi phí thấp nhất. | - Tích hợp giải thuật Tham lam & Quy hoạch động chọn gói.<br>- Tính khoảng cách Haversine từ nơi ở đến các điểm bán.<br>- Làm tròn theo gói nguyên (`pack`), từ chối phương án nếu tổng tiền gói vượt hạn mức đợt. |
| **F05** | **Xem Thực đơn & Hướng dẫn Nấu ăn** | Màn hình hiển thị thực đơn dạng chỉ xem (Read-only) với ảnh món ăn và nút mở modal "Cách nấu". | - Hiển thị ảnh chụp trực quan của từng món theo từng bữa.<br>- Điều chỉnh công thức cá nhân hóa (loại nguyên liệu phụ người dùng dị ứng mà không đổi công thức gốc). |
| **F06** | **Đi chợ & Ghi nhận Mua hàng** | Xác nhận giỏ hàng, ghi nhận chi phí thực tế (thực chi) và tự động nhập nguyên liệu vào kho tủ lạnh. | - Tách biệt Dự chi (`planned`) và Thực chi (`actual`).<br>- Hóa đơn bao phủ chu kỳ (`coverageEnd`), bảo vệ thực đơn các ngày này không bị ghi đè. |
| **F07** | **Nấu ăn & Trừ Kho Tủ lạnh (FEFO)** | Ghi nhận hoàn thành bữa ăn trong ngày và cập nhật số lượng nguyên liệu tồn kho. | - Áp dụng chiến lược FEFO (First-Expired-First-Out): ưu tiên trừ các lô hàng có hạn dùng gần nhất.<br>- Chỉ trừ kho, tuyệt đối không trừ thêm ngân sách. |
| **F08** | **Quản lý Ngân sách & Thống kê Lịch sử** | Bảng điều khiển tài chính hiển thị 3 chỉ số chính và bảng lịch sử chi tiêu 5 cột cho toàn bộ tài khoản. | - 3 thẻ chỉ số: Ngân sách ban đầu, Đã chi tiêu, Còn lại.<br>- Tính toán định mức phân bổ cho đợt tiếp theo dựa trên số ngày còn lại.<br>- Lưu trữ và hiển thị lịch sử mua sắm của cả các kỳ kế hoạch cũ. |
| **F09** | **Khám phá Danh mục Món ăn** | Trang tra cứu danh mục món ăn và nguyên liệu hỗ trợ ý tưởng ẩm thực độc lập với luồng kế hoạch. | - Tìm kiếm văn bản toàn diện sau khi chuẩn hóa tiếng Việt không dấu.<br>- Hiển thị nguyên liệu, vai trò chính/phụ và hướng dẫn nấu chuẩn. |

---

## 3. System Design (Thiết kế Hệ thống & Quyết định Kiến trúc)

### 3.1. Kiến trúc Tổng thể (System Architecture)
Hệ thống tuân thủ mô hình **Client-Server kiến trúc tinh gọn (Zero-Build Pure Web Stack)**:
- **Giao diện Client (Frontend)**: HTML5 ngữ nghĩa, CSS3 với CSS Variables hỗ trợ theme Sáng/Tối, JavaScript thuần (Vanilla ES6+). Sử dụng cơ chế Single Page State Rendering, không cần bundler/webpack.
- **Máy chủ Ứng dụng (Backend)**: Python Standard Library (Module `http.server`, `urllib`, `sqlite3`, `hashlib`, `json`). Không phụ thuộc framework ngoài nặng nề, đảm bảo tính di động cao.
- **Tầng Lưu trữ (Persistence Layer)**: Cơ sở dữ liệu quan hệ nhị phân SQLite với 2 tệp cơ sở dữ liệu độc lập:
  - `var/auth.sqlite3`: Lưu trữ tài khoản, mật khẩu băm, token phiên và mã OTP.
  - `var/application.sqlite3`: Lưu danh mục món, nguyên liệu, cửa hàng, kế hoạch cá nhân, giỏ mua, tồn kho và lịch sử tài chính.

```mermaid
sequenceDiagram
    autonumber
    actor User as Sinh viên (Client UI)
    participant App as Web Frontend (setup-extra.js / planner-ui.js)
    participant Server as Application Dispatcher (application.py)
    participant Solver as Meal & Store Solver (meal_suggest.py / store_solver.py)
    participant DB as SQLite (application.sqlite3)

    User->>App: Nhập form kế hoạch & Xác nhận địa chỉ
    App->>Server: POST /api/commands {action: 'setup_plan', autoSuggest: true}
    Server->>DB: BEGIN IMMEDIATE Transaction & Kiểm tra version
    Server->>Solver: Yêu cầu tìm phương án chu kỳ 3 ngày
    Solver->>Solver: Backtracking tổ hợp món + Quy hoạch động chọn gói mua
    Solver-->>Server: Trả về thực đơn khả thi & Giỏ mua tối ưu
    Server->>DB: Ghi plans, plan_meals, inventory_lots, setup_json
    Server->>DB: COMMIT Transaction (version = version + 1)
    Server-->>App: Trả về trạng thái state mới
    App->>User: Thông báo thành công & Chuyển sang tab Thực đơn hôm nay
```

### 3.2. Thiết kế Cơ sở Dữ liệu & Mô hình Dữ liệu (Data Model)
Các bảng dữ liệu trọng yếu trong `var/application.sqlite3`:
- `plans`: Quản lý kỳ kế hoạch (`id`, `account_id`, `active`, `budget`, `days`, `day`, `meals`, `nutrition`, `setup_json`, `created_at`).
- `plan_meals`: Lưu trữ thực đơn chi tiết (`plan_id`, `day`, `slot`, `dish_id`, `pos`).
- `inventory_lots`: Quản lý kho tủ lạnh theo lô (`id`, `account_id`, `key`, `qty`, `expiry`, `origin`).
- `purchases` & `purchase_items`: Hóa đơn đi chợ (`id`, `plan_id`, `day`, `planned`, `actual`, `coverage_end`).
- `dishes`, `ingredients`, `recipe_ingredients`: Danh mục món ăn, nguyên liệu chuẩn và định lượng kèm vai trò chính/phụ.
- `stores` & `store_products`: Danh mục điểm bán, vị trí tọa độ và bảng giá kèm quy cách đóng gói (`pack`, `price`, `life`).

### 3.3. Các Quyết định Thiết kế Trọng yếu (Key Design Decisions)

> [!IMPORTANT]
> **Quyết định 1: Đề xuất theo chu kỳ 3 ngày cố định thay vì sinh cả tháng**  
> *Lý do*: Sinh viên thường xuyên có biến động (về quê, ăn ngoài đột xuất, thay đổi lịch học) và thực phẩm tươi không để được cả tháng. Thuật toán gom nhu cầu 3 ngày giúp bài toán tối ưu hóa gói mua hội tụ nhanh, kiểm soát hạn dùng chính xác và giảm thiểu rủi ro sinh viên bỏ dở kế hoạch.

> [!NOTE]
> **Quyết định 2: Tách biệt Dự chi (`planned`) và Thực chi (`actual`)**  
> *Lý do*: Giá thực tế tại chợ hoặc siêu thị thường xuyên có chênh lệch nhỏ (khuyến mãi, làm tròn tiền). Việc lưu lại ảnh chụp (`snapshot`) dự chi lúc lên phương án và cho phép người dùng nhập thực chi giúp hệ thống phản ánh đúng dòng tiền mà không làm hỏng tính toán của thuật toán.

> [!TIP]
> **Quyết định 3: Tách rời thao tác Lưu phương án, Ghi mua và Ghi dùng kho**  
> *Lý do*: Khi người dùng chấp nhận phương án, tiền chưa mất và kho chưa tăng. Chỉ khi đi chợ về và bấm **Ghi mua**, tiền mới được trừ vào ngân sách và nguyên liệu mới nhập kho. Khi nấu bữa ăn và bấm **Ghi dùng**, kho mới được trừ theo FEFO và tuyệt đối không trừ thêm ngân sách lần nữa.

> [!WARNING]
> **Quyết định 4: Đơn giản hóa UX - Bỏ "Món không ưu tiên" và chuyển Thực đơn sang Chỉ xem (Spec 003/004)**  
> *Lý do*: Nghiên cứu hành vi người dùng cho thấy trường "Món không ưu tiên" gây rối rắm và trùng lặp với cơ chế Dị ứng/Sở thích. Đồng thời, việc cho phép đổi món tùy tiện ở trang Thực đơn làm mất hiệu lực giỏ hàng đã tối ưu ngân sách trước đó. Do đó, trang Thực đơn được tinh gọn thành chế độ xem ảnh và công thức nấu.

---

## 4. MVP Feature Selection (Lựa chọn Tính năng MVP theo MoSCoW)

Phương pháp MoSCoW được áp dụng để phân loại và xác định ranh giới rõ ràng giữa **Bản phát hành MVP (Hiện tại)** và **Bản báo cáo Hoàn thiện (Tuần 10)**:

```mermaid
pie title Phân bổ Tính năng theo MoSCoW
    "Must-Have (MVP Cốt lõi)" : 55
    "Should-Have (MVP Nâng cao)" : 25
    "Could-Have (Tuần 10)" : 15
    "Won't-Have (Ngoài phạm vi)" : 5
```

### 4.1. Bảng Phân loại MoSCoW

| Phân loại | Tính năng | Mục tiêu triển khai | Lý do & Căn cứ quyết định |
|---|---|---|---|
| **Must-Have** *(Bắt buộc)* | **F01**: Đăng ký, Đăng nhập, Quản lý tài khoản | **MVP** | Nền tảng phân tách dữ liệu và bảo mật thông tin cá nhân của từng sinh viên. |
| **Must-Have** *(Bắt buộc)* | **F02**: Thiết lập kế hoạch cơ bản & Geocoding nơi ở | **MVP** | Đầu vào bắt buộc để xác định bài toán tối ưu (ngân sách, ngày, dị ứng, vị trí). |
| **Must-Have** *(Bắt buộc)* | **F03**: Đề xuất thực đơn chu kỳ 3 ngày (Backtracking) | **MVP** | Giá trị cốt lõi: giải phóng sinh viên khỏi việc phải nghĩ hôm nay ăn gì trong ngân sách. |
| **Must-Have** *(Bắt buộc)* | **F04**: Tối ưu giỏ hàng & Cửa hàng theo quy cách gói | **MVP** | Đảm bảo tính khả thi đi chợ thực tế: không bán lẻ gram, mua đúng gói nguyên trong ngân sách. |
| **Must-Have** *(Bắt buộc)* | **F05**: Xem thực đơn, ảnh món & Cách nấu cá nhân hóa | **MVP** | Cung cấp hướng dẫn nấu ăn từ thực đơn đã lưu mà không làm hỏng kế hoạch đã chốt. |
| **Must-Have** *(Bắt buộc)* | **F06**: Ghi nhận mua sắm & Nhập kho tự động | **MVP** | Khép kín vòng lặp tài chính: ghi thực chi và nạp nguyên liệu vào tủ lạnh. |
| **Must-Have** *(Bắt buộc)* | **F07**: Nấu ăn & Trừ tồn kho tủ lạnh (FEFO) | **MVP** | Kiểm soát vòng đời thực phẩm, hạn chế tối đa đồ ăn bị hỏng trong tủ lạnh. |
| **Must-Have** *(Bắt buộc)* | **F08**: Quản lý ngân sách chu kỳ hiện tại | **MVP** | Trực quan hóa số tiền còn lại và định mức phân bổ cho các ngày tiếp theo. |
| **Should-Have** *(Nên có)* | **F08-Ext**: Lịch sử chi tiêu toàn tài khoản (5 cột) | **MVP** | Giúp sinh viên đối chiếu các đợt mua trước đó để tự điều chỉnh thói quen chi tiêu. |
| **Should-Have** *(Nên có)* | **F09**: Khám phá danh mục món ăn độc lập | **MVP** | Cung cấp tiện ích tra cứu công thức nhanh khi không ở trong luồng kế hoạch. |
| **Should-Have** *(Nên có)* | Giao diện Responsive hoàn chỉnh (Desktop & Mobile 360px) | **MVP** | Sinh viên thường xem thực đơn và đi chợ bằng điện thoại thông minh. |
| **Could-Have** *(Có thể có)* | Bản đồ trực quan hiển thị đường đi nhiều chặng giữa các cửa hàng | **Tuần 10** | Tăng cường trải nghiệm đi lại; hiện tại đã có thứ tự ghé và khoảng cách Haversine. |
| **Could-Have** *(Có thể có)* | Chế độ nấu ăn nhóm (chia sẻ thực đơn cho phòng trọ) | **Tuần 10** | Mở rộng quy mô người dùng cho phòng trọ từ 2–4 người cùng nấu chung. |
| **Could-Have** *(Có thể có)* | Đánh giá món ăn và gợi ý thông minh dựa trên lịch sử yêu thích | **Tuần 10** | Tăng mức độ cá nhân hóa sau khi tích lũy đủ dữ liệu sử dụng của sinh viên. |
| **Won't-Have** *(Không làm)* | Quét hóa đơn tự động bằng AI/OCR qua Camera | Ngoài phạm vi | Độ phức tạp xử lý ảnh cao, hóa đơn chợ truyền thống thường không có định dạng chuẩn. |
| **Won't-Have** *(Không làm)* | Thanh toán trực tuyến / Tích hợp ví điện tử | Ngoài phạm vi | Ứng dụng tập trung vào hỗ trợ quyết định và quản lý chi tiêu, không xử lý dòng tiền thật. |
| **Won't-Have** *(Không làm)* | AI Chatbot sinh tự do công thức ngoài danh mục chuẩn | Ngoài phạm vi | Dễ gây ảo giác (hallucination) về dinh dưỡng, giá cả và định lượng không kiểm soát được. |

---

## 5. Testing (Kế hoạch Kiểm thử, Bộ ca thử & Kết quả Thực tế)

### 5.1. Kế hoạch Kiểm thử (Test Strategy)
Dự án áp dụng mô hình kim tự tháp kiểm thử nhiều tầng:
1. **Kiểm thử Đơn vị & Tích hợp Logic (Python Unittest)**: Kiểm tra các hàm nghiệp vụ, thuật toán giải bài toán thực đơn, bài toán đóng gói cửa hàng, định vị geocoding, và kiểm soát dòng tiền chu kỳ.
2. **Kiểm thử Giao diện & Luồng DOM (Node.js Test Runner)**: Kiểm tra render component, xử lý sự kiện form, ràng buộc bàn phím, khả năng truy cập (ARIA) và định dạng số tiền/ngày.
3. **Kiểm tra Tính toàn vẹn CSDL (SQLite Integrity Checks)**: Sử dụng các lệnh PRAGMA để đảm bảo cơ sở dữ liệu không bị lỗi hỏng cấu trúc nhị phân và quan hệ khóa ngoại.
4. **Kiểm thử Hộp đen & Khả năng hiển thị (Browser Testing)**: Kiểm tra trực tiếp trên các kích thước màn hình: Desktop 1280px, Tablet 768px, Mobile 360px (chế độ sáng và tối).

### 5.2. Các Bộ Ca thử Tiêu biểu (Key Test Cases)

```mermaid
flowchart LR
    subgraph PythonTests["Python Suite (91 Tests)"]
        T1["test_suggestion_solver: 22 tests"]
        T2["test_location & geocoding: 53 tests"]
        T3["test_cycle_finance: 9 tests"]
        T4["test_recipe_preferences: 7 tests"]
    end
    
    subgraph NodeTests["Node.js Suite (88 Tests)"]
        N1["location-ui.test: 18 tests"]
        N2["location-integration: 15 tests"]
        N3["budget-api: 28 tests"]
        N4["menu-cycle-tabs: 27 tests"]
    end
    
    subgraph DBTests["Database Integrity"]
        D1["PRAGMA integrity_check: OK"]
        D2["PRAGMA foreign_key_check: 0 rows"]
    end
```

- **Ca thử TC-ALG-01 (Kiểm tra cắt nhánh thuật toán đề xuất)**:
  - *Đầu vào*: Ngân sách đợt 3 ngày = $120.000$đ ($40.000$đ/ngày). Danh mục gồm các món có chi phí nguyên liệu cao buộc phải mua gói lớn vượt $120.000$đ.
  - *Kỳ vọng*: Thuật toán quay lui tiếp tục thử các nhánh khác; nếu không có phương án nào thỏa mãn thì báo lỗi rõ ràng, tuyệt đối không trả về thực đơn vượt ngân sách.
  - *Kết quả*: **PASS**.

- **Ca thử TC-STORE-02 (Tối ưu hóa gói mua kết hợp nhiều cửa hàng)**:
  - *Đầu vào*: Nhu cầu cần 800g thịt. Cửa hàng A bán gói 500g ($50.000$đ), Cửa hàng B bán gói 300g ($35.000$đ). Hạn mức mua = $90.000$đ.
  - *Kỳ vọng*: Thuật toán quy hoạch động chọn 1 gói tại A và 1 gói tại B (tổng $85.000$đ), thay vì mua 2 gói 500g tại A ($100.000$đ $\to$ vượt hạn mức).
  - *Kết quả*: **PASS**.

- **Ca thử TC-INV-03 (Trừ kho theo nguyên tắc FEFO)**:
  - *Đầu vào*: Tủ lạnh có 2 lô trứng: Lô 1 còn 2 quả (hạn đến Ngày 2), Lô 2 còn 4 quả (hạn đến Ngày 5). Ngày 1 nấu món cần 3 quả trứng.
  - *Kỳ vọng*: Hệ thống trừ hết 2 quả ở Lô 1 và trừ tiếp 1 quả ở Lô 2. Lô 2 còn lại 3 quả hạn Ngày 5.
  - *Kết quả*: **PASS**.

- **Ca thử TC-SEC-04 (Bảo vệ thực đơn đã thanh toán khi cập nhật kế hoạch)**:
  - *Đầu vào*: Kế hoạch 30 ngày đang ở Ngày 2. Đã ghi mua cho chu kỳ Ngày 1–3 (`coverageEnd = 3`). Người dùng mở form đổi ngân sách và số ngày.
  - *Kỳ vọng*: Thực đơn các ngày 1, 2, 3 được bảo toàn nguyên vẹn; chỉ các ngày từ Ngày 4 trở đi mới được sinh lại.
  - *Kết quả*: **PASS**.

### 5.3. Kết quả Kiểm thử Tổng hợp (Test Summary)
- **Kiểm thử Logic Python**: **91/91 ca thử ĐẠT (100% PASS)** với cảnh báo tài nguyên được quản lý chặt chẽ.
- **Kiểm thử Giao diện Node.js**: **88/88 ca thử ĐẠT (100% PASS)**.
- **Kiểm tra CSDL**:
  - `PRAGMA integrity_check`: **ok**.
  - `PRAGMA foreign_key_check`: **0 lỗi**.
- **Kiểm tra Tính tương thích Trình duyệt & Thiết bị**:
  - Đạt chuẩn hiển thị trên Desktop (1280px) và Mobile hẹp (360px), các khối thông tin co giãn linh hoạt, không bị vỡ layout hoặc tràn màn hình ngang.

---

## 6. Computational Thinking Synthesis (Tổng hợp Ứng dụng Tư duy tính toán)

Bảng ma trận dưới đây tổng kết cách thức nhóm áp dụng 4 kỹ thuật Tư duy tính toán xuyên suốt toàn bộ vòng đời phát triển của dự án:

| Trụ cột CT | Giai đoạn Phân tích (Analysis) | Giai đoạn Thiết kế (Design) | Giai đoạn Phát triển & Kiểm thử (Development & Testing) |
|---|---|---|---|
| **Phân rã<br>*(Decomposition)*** | Tách bài toán ăn uống sinh viên thành: dinh dưỡng, tài chính, mua sắm và kho tồn. | Thiết kế hệ thống thành các service độc lập: `plan_setup`, `meal_suggest`, `store_solver`, `cycle_finance`. | Viết các bộ unit test độc lập cho từng module: test geocoding riêng, test solver riêng, test finance riêng. |
| **Nhận diện mẫu<br>*(Pattern Recognition)*** | Nhận diện thói quen đi chợ 3 ngày/lần và hiện tượng ngán ăn khi lặp lại cùng loại đạm. | Định nghĩa mô hình chu kỳ 3 ngày cố định; thiết lập luật xoay vòng nhóm đạm và gom nhu cầu mua sắm. | Tái sử dụng logic tính toán chu kỳ giữa module đề xuất và module quản lý tài chính; kiểm tra các ca biên (edge cases) chu kỳ cuối kỳ. |
| **Trừu tượng hóa<br>*(Abstraction)*** | Lược bỏ các yếu tố ngoại cảnh phức tạp (tắc đường, thời tiết, loại xe). | Mô hình hóa món ăn thành tập hợp `needs` số học; mô hình hóa vị trí thành kinh/vĩ độ và khoảng cách chim bay Haversine. | Sử dụng mock database và in-memory catalog trong quá trình chạy test để loại trừ sự phụ thuộc vào dữ liệu thật bên ngoài. |
| **Thiết kế thuật toán<br>*(Algorithm Design)*** | Xác định các ràng buộc đầu vào/đầu ra và điều kiện dừng cho việc lập thực đơn. | - Quay lui & Cắt nhánh tìm món.<br>- Tham lam & Quy hoạch động chọn gói.<br>- FEFO trừ kho.<br>- PBKDF2 băm mật khẩu. | Thực thi mã nguồn bằng Python stdlib với độ phức tạp tối ưu ($O(N)$ trong các phép duyệt kho và giới hạn 320 lần thử cho quay lui); kiểm thử tự động hóa 100%. |

---
*Báo cáo được hoàn thiện và lưu trữ tại [REPORT.md](file:///d:/HCMUS/Family-guy-private/Project%20AI%20Assistant/REPORT.md) phục vụ đánh giá tiến độ đồ án.*
