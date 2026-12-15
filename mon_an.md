# Danh sách 250 món ăn theo nhóm nguyên liệu chính

Ngày lập: 08/12/2026.

Nguồn: [backend/seed_dishes.py](backend/seed_dishes.py), gồm INGREDIENTS và BRANCH_RECIPES của bộ 250 món đã chọn. Theo yêu cầu, giấm, tiêu và nước mắm không được liệt kê trong danh sách nguyên liệu và bảng tổng hợp; tên món và cách nấu vẫn giữ các gia vị này.

Tài liệu chia theo **nhóm cha → nguyên liệu chính cụ thể → từng món**: 10 nhóm, mỗi nhóm 5 nguyên liệu chính, mỗi nguyên liệu chính 5 món. Không đưa 164 món/biến thể ngoài bộ này vào danh sách.

Định lượng bên dưới giữ nguyên một lần công thức trong script, chưa nhân hệ số tăng khẩu phần 25% hoặc 50%. Nguồn chưa xác định số người ăn và chưa làm rõ cách hiểu khối lượng gạo; không coi đây là định lượng đã chuẩn hóa cho một người.

Cách nấu bám theo mô tả nháp của từng món, bổ sung bước chuẩn bị phần tinh bột và trình bày. Nguồn chưa quy định đầy đủ thời gian, nhiệt độ, lượng nước và gia vị; các thành phần thiếu được ghi ngay dưới món. Các cụm mô tả lợi ích sức khỏe không được dùng làm khẳng định trong tài liệu.

Bảng tổng cuối file cộng đúng 75 nguyên liệu đã có định lượng nếu thực hiện mỗi công thức một lần. Nguyên liệu chỉ được nhắc trong tên/cách nấu, chưa có lượng, được liệt kê riêng và chưa cộng vào tổng, ngoại trừ ba gia vị đã được yêu cầu không kê khai.

## Mục lục

- [1. Nhóm Thịt heo](#nhom-01) — 25 món.
- [2. Nhóm Thịt gà](#nhom-02) — 25 món.
- [3. Nhóm Thịt bò](#nhom-03) — 25 món.
- [4. Nhóm Cá](#nhom-04) — 25 món.
- [5. Nhóm Tôm](#nhom-05) — 25 món.
- [6. Nhóm Trứng](#nhom-06) — 25 món.
- [7. Nhóm Đậu hũ](#nhom-07) — 25 món.
- [8. Nhóm Hải sản khác](#nhom-08) — 25 món.
- [9. Nhóm Thịt vịt / Gia cầm](#nhom-09) — 25 món.
- [10. Nhóm Chả / Nấm](#nhom-10) — 25 món.
- [Tổng hợp nguyên liệu](#tong-nguyen-lieu)

<a id="nhom-01"></a>

## 1. Nhóm Thịt heo

### 1.1. Ba chỉ heo

#### 001. Cơm ba chỉ heo kho tiêu & rau muống luộc

**Nguyên liệu:**

- Ba chỉ heo: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Rau muống: 200 g.
- Hành tím: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Kho ba chỉ săn với hành tím, tiêu; luộc xanh rau muống ăn kèm cơm nóng.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 002. Cơm ba chỉ heo rang cháy cạnh & cải thìa luộc

**Nguyên liệu:**

- Ba chỉ heo: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải thìa: 180 g.
- Tỏi củ: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Rang ba chỉ vàng cạnh với tỏi băm; luộc chín cải thìa dọn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 003. Cơm ba chỉ heo luộc & cà pháo dưa leo

**Nguyên liệu:**

- Ba chỉ heo: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Dưa leo: 2 quả.
- Gừng tươi: 15 g.
- Mắm cà pháo: 10g

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Luộc chín ba chỉ với gừng thái lát mỏng; dọn kèm dưa leo tươi.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

**Điểm chưa đủ trong nguồn:** Tên món có cà pháo nhưng danh sách định lượng và bước nấu chưa có cà pháo.

#### 004. Cơm ba chỉ heo xào đậu que & cà rốt

**Nguyên liệu:**

- Ba chỉ heo: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Đậu que: 160 g.
- Cà rốt: 60 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xào ba chỉ thái mỏng cùng đậu que và cà rốt trên lửa lớn.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 005. Bún ba chỉ heo áp chảo & giá đỗ xà lách

**Nguyên liệu:**

- Ba chỉ heo: 180 g — nguyên liệu chính.
- Bún tươi: 350 g.
- Giá đỗ: 120 g.
- Xà lách: 100 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chần bún tươi nếu cần, để ráo; dùng cho món nước, món trộn hoặc món xào theo bước chế biến bên dưới.
3. Áp chảo ba chỉ vàng đều, xếp vào tô bún tươi cùng giá đỗ và xà lách.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 1.2. Sườn non heo

#### 006. Cơm sườn non ram mặn & cải thìa luộc

**Nguyên liệu:**

- Sườn non heo: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải thìa: 180 g.
- Hành tím: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Chần sơ sườn non, rim sệt với hành tím; luộc cải thìa dọn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 007. Cơm sườn non sốt cà chua & rau muống luộc

**Nguyên liệu:**

- Sườn non heo: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cà chua: 2 quả.
- Rau muống: 180 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Rán sơ sườn non rồi om sốt cà chua; ăn kèm rau muống luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 008. Cơm canh bí đao hầm sườn non & xà lách

**Nguyên liệu:**

- Sườn non heo: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bí đao: 220 g.
- Xà lách: 100 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Ninh mềm sườn non với bí đao; dọn kèm xà lách tươi.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 009. Cơm sườn non kho gừng & cải ngọt luộc

**Nguyên liệu:**

- Sườn non heo: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải ngọt: 180 g.
- Gừng tươi: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Kho sườn non với gừng thái sợi thơm ấm; luộc cải ngọt ăn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 010. Bún sườn non nấu cà chua & cải thảo

**Nguyên liệu:**

- Sườn non heo: 200 g — nguyên liệu chính.
- Bún tươi: 350 g.
- Cải thảo: 160 g.
- Cà chua: 2 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chần bún tươi nếu cần, để ráo; dùng cho món nước, món trộn hoặc món xào theo bước chế biến bên dưới.
3. Ninh sườn non lấy nước ngọt, thả cà chua và cải thảo nấu chín cùng bún.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 1.3. Thịt heo xay

#### 011. Cơm thịt heo xay xào đậu que

**Nguyên liệu:**

- Thịt heo xay: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Đậu que: 180 g.
- Tỏi củ: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Phi thơm tỏi, xào săn thịt heo xay cùng đậu que giòn ngọt.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 012. Cơm canh bầu nấu thịt heo xay & xà lách

**Nguyên liệu:**

- Thịt heo xay: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bầu xanh: 220 g.
- Xà lách: 100 g.
- Hành tím: 15 g  
**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xào sơ thịt băm với hành tím, nấu canh bầu mềm ngọt; kèm xà lách.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

**Điểm chưa đủ trong nguồn:** Tên món hoặc bước nấu còn nhắc Hành tím nhưng chưa có định lượng cho món này.

#### 013. Cơm thịt heo xay hấp trứng & cải ngọt luộc

**Nguyên liệu:**

- Thịt heo xay: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải ngọt: 180 g.
- Hành lá: 15 g.
- Trứng gà: 2 quả 

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Hấp cách thủy thịt xay với hành lá; luộc cải ngọt dọn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

**Điểm chưa đủ trong nguồn:** Tên món có hấp trứng nhưng chưa xác định loại và số lượng trứng; bước nấu mới mô tả hấp thịt với hành lá.

#### 014. Cơm canh khổ qua nhồi thịt heo xay

**Nguyên liệu:**

- Thịt heo xay: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Khổ qua: 2 quả.
- Hành lá: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nhồi thịt xay vào khổ qua cắt khoanh, hầm mềm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 015. Cơm thịt heo xay rang sả ớt & rau muống luộc

**Nguyên liệu:**

- Thịt heo xay: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Rau muống: 200 g.
- Tỏi củ: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Rang săn thịt xay với tỏi băm; ăn kèm rau muống luộc xanh giòn.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

**Điểm chưa đủ trong nguồn:** Tên món có sả và ớt nhưng chưa định lượng hai nguyên liệu này; bước nấu mới mô tả rang thịt với tỏi.

### 1.4. Thịt nạc vai

#### 016. Cơm thịt nạc vai kho tiêu & cải thìa luộc

**Nguyên liệu:**

- Thịt nạc vai: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải thìa: 180 g.
- Hành tím: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Thái nạc vai miếng vừa ăn, kho đậm với hành tím; kèm cải thìa luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 017. Cơm thịt nạc vai xào bông cải xanh

**Nguyên liệu:**

- Thịt nạc vai: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bông cải xanh: 180 g.
- Tỏi củ: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xào săn nạc vai thái mỏng cùng bông cải xanh chần sơ.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 018. Cơm canh cải thảo nấu thịt nạc vai

**Nguyên liệu:**

- Thịt nạc vai: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải thảo: 200 g.
- Gừng tươi: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu sôi nước dùng gừng, thả nạc vai thái lát và cải thảo vào chín tới.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 019. Cơm thịt nạc vai rim nước mắm & đậu bắp luộc

**Nguyên liệu:**

- Thịt nạc vai: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Đậu bắp: 180 g.
- Hành tím: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Áp chảo nạc vai vàng đều rồi rim mặn ngọt; luộc đậu bắp chấm kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 020. Bún thịt nạc vai xào cần tây & dưa leo

**Nguyên liệu:**

- Thịt nạc vai: 180 g — nguyên liệu chính.
- Bún tươi: 350 g.
- Cần tây: 140 g.
- Dưa leo: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chần bún tươi nếu cần, để ráo; dùng cho món nước, món trộn hoặc món xào theo bước chế biến bên dưới.
3. Xào nhanh nạc vai với cần tây, bày lên tô bún tươi và dưa leo.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 1.5. Chân giò heo

#### 021. Cơm chân giò heo hầm củ cải cà rốt

**Nguyên liệu:**

- Chân giò heo: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cà rốt: 180 g.
- Hành lá: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Ninh mềm chân giò heo cùng cà rốt và hành lá.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

**Điểm chưa đủ trong nguồn:** Tên món có củ cải nhưng định lượng và bước nấu chỉ có cà rốt, chưa có củ cải.

#### 022. Cơm chân giò heo luộc & rau muống luộc

**Nguyên liệu:**

- Chân giò heo: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Rau muống: 200 g.
- Gừng tươi: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Luộc chín tới chân giò thái lát mỏng; dọn kèm rau muống luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 023. Cơm chân giò heo kho gừng & cải ngọt luộc

**Nguyên liệu:**

- Chân giò heo: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải ngọt: 180 g.
- Gừng tươi: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Kho săn chân giò với gừng sợi; ăn kèm cải ngọt luộc cân bằng vị.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 024. Bún chân giò heo nấu bắp cải & hành lá

**Nguyên liệu:**

- Chân giò heo: 200 g — nguyên liệu chính.
- Bún tươi: 350 g.
- Bắp cải trắng: 180 g.
- Hành lá: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chần bún tươi nếu cần, để ráo; dùng cho món nước, món trộn hoặc món xào theo bước chế biến bên dưới.
3. Ninh chân giò lấy nước ngọt, nấu kèm bắp cải và bún tươi.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 025. Cơm chân giò heo giả cầy & xà lách dưa leo

**Nguyên liệu:**

- Chân giò heo: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Xà lách: 100 g.
- Dưa leo: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Ướp chân giò với gừng, hành tím nấu sệt; ăn kèm xà lách và dưa leo.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

**Điểm chưa đủ trong nguồn:** Tên món hoặc bước nấu còn nhắc Hành tím, Gừng tươi nhưng chưa có định lượng cho món này. Tên món là giả cầy nhưng nguồn mới mô tả nấu với gừng và hành tím; chưa xác định bộ gia vị của phiên bản giả cầy này.

<a id="nhom-02"></a>

## 2. Nhóm Thịt gà

### 2.1. Ức gà phi lê

#### 026. Cơm ức gà áp chảo & bông cải xanh luộc

**Nguyên liệu:**

- Ức gà phi lê: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bông cải xanh: 180 g.
- Tỏi củ: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Áp chảo ức gà ướp tỏi vàng hai mặt; luộc chín bông cải xanh.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 027. Cơm ức gà xào đậu bắp & cà rốt

**Nguyên liệu:**

- Ức gà phi lê: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Đậu bắp: 150 g.
- Cà rốt: 80 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xào săn ức gà thái lát cùng đậu bắp và cà rốt giòn ngọt.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 028. Cơm ức gà luộc xé phay & gỏi bắp cải

**Nguyên liệu:**

- Ức gà phi lê: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bắp cải trắng: 180 g.
- Cà rốt: 60 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Luộc chín ức gà xé sợi, trộn gỏi bắp cải bào và cà rốt.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 029. Cơm ức gà sốt cà chua & cải thìa luộc

**Nguyên liệu:**

- Ức gà phi lê: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cà chua: 2 quả.
- Cải thìa: 180 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Áp chảo sơ ức gà rồi om sốt cà chua; dọn kèm cải thìa luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 030. Miến ức gà nấu cải thảo & hành lá

**Nguyên liệu:**

- Ức gà phi lê: 220 g — nguyên liệu chính.
- Miến dong: 180 g.
- Cải thảo: 180 g.
- Hành lá: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Ngâm hoặc trụng miến dong theo hướng dẫn trên bao bì, để ráo; dùng nấu nước hoặc xào theo món.
3. Nấu nước dùng ức gà xé sợi cùng cải thảo ngọt mát và miến dong.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 2.2. Đùi gà góc tư

#### 031. Cơm đùi gà kho gừng & cải ngọt luộc

**Nguyên liệu:**

- Đùi gà góc tư: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải ngọt: 180 g.
- Gừng tươi: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Chặt đùi gà miếng vừa ăn, kho săn với gừng sợi; kèm cải ngọt luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 032. Cơm đùi gà chiên nước mắm & xà lách cà chua

**Nguyên liệu:**

- Đùi gà góc tư: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Xà lách: 100 g.
- Cà chua: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Chiên vàng đùi gà, áo lớp tỏi phi; ăn kèm xà lách và cà chua.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

**Điểm chưa đủ trong nguồn:** Tên món hoặc bước nấu còn nhắc Tỏi củ nhưng chưa có định lượng cho món này.

#### 033. Cơm đùi gà kho tiêu & rau muống luộc

**Nguyên liệu:**

- Đùi gà góc tư: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Rau muống: 200 g.
- Hành tím: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Kho đậm đùi gà với hành tím và tiêu; luộc rau muống chấm kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 034. Cơm đùi gà hầm bí đao & hành lá

**Nguyên liệu:**

- Đùi gà góc tư: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bí đao: 200 g.
- Hành lá: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Ninh đùi gà lấy nước ngọt, thả bí đao cắt miếng vào nấu mềm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 035. Bún đùi gà nấu cà chua & giá đỗ

**Nguyên liệu:**

- Đùi gà góc tư: 220 g — nguyên liệu chính.
- Bún tươi: 350 g.
- Cà chua: 2 quả.
- Giá đỗ: 120 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chần bún tươi nếu cần, để ráo; dùng cho món nước, món trộn hoặc món xào theo bước chế biến bên dưới.
3. Luộc đùi gà xé thịt, nấu nước dùng cà chua ăn kèm bún và giá đỗ.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 2.3. Cánh gà

#### 036. Cơm cánh gà rim mặn ngọt & cải thìa luộc

**Nguyên liệu:**

- Cánh gà: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải thìa: 180 g.
- Tỏi củ: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Chiên sơ cánh gà rồi rim sệt với tỏi; luộc cải thìa dọn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 037. Cơm cánh gà kho gừng & đậu que luộc

**Nguyên liệu:**

- Cánh gà: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Đậu que: 180 g.
- Gừng tươi: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Kho cánh gà với gừng thái lát thơm nồng; ăn kèm đậu que luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 038. Cơm cánh gà chiên giòn & dưa leo xà lách

**Nguyên liệu:**

- Cánh gà: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Dưa leo: 1 quả.
- Xà lách: 100 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Rán vàng cánh gà ướp hành tỏi; dọn kèm dưa leo và xà lách tươi.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

**Điểm chưa đủ trong nguồn:** Tên món hoặc bước nấu còn nhắc Tỏi củ nhưng chưa có định lượng cho món này. Bước nấu còn nhắc hành trong cụm hành tỏi nhưng chưa xác định loại hành và lượng dùng.

#### 039. Cơm canh bắp cải hầm cánh gà

**Nguyên liệu:**

- Cánh gà: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bắp cải trắng: 200 g.
- Hành lá: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu canh bắp cải ngọt thanh với cánh gà chặt khúc vừa ăn.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 040. Cơm cánh gà sốt cà chua & rau muống luộc

**Nguyên liệu:**

- Cánh gà: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cà chua: 2 quả.
- Rau muống: 180 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Om cánh gà cùng sốt cà chua đậm vị; ăn kèm rau muống luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 2.4. Lòng gà

#### 041. Cơm lòng gà xào đậu que & cà rốt

**Nguyên liệu:**

- Lòng gà: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Đậu que: 160 g.
- Cà rốt: 60 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Làm sạch lòng gà, xào giòn trên lửa lớn cùng đậu que và cà rốt.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 042. Cơm lòng gà xào giá đỗ & hành lá

**Nguyên liệu:**

- Lòng gà: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Giá đỗ: 200 g.
- Hành lá: 30 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xào săn lòng gà với hành tím, cho giá đỗ và hành lá đảo nhanh.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

**Điểm chưa đủ trong nguồn:** Tên món hoặc bước nấu còn nhắc Hành tím nhưng chưa có định lượng cho món này.

#### 043. Cơm lòng gà xào khổ qua & tỏi

**Nguyên liệu:**

- Lòng gà: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Khổ qua: 2 quả.
- Tỏi củ: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Thái mỏng lòng gà và khổ qua, xào chín tới giữ độ giòn thanh.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 044. Cơm lòng gà xào bông cải xanh

**Nguyên liệu:**

- Lòng gà: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bông cải xanh: 180 g.
- Tỏi củ: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Phi thơm tỏi, xào lòng gà cùng bông cải xanh chần sơ.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 045. Miến lòng gà nấu cải ngọt & gừng

**Nguyên liệu:**

- Lòng gà: 180 g — nguyên liệu chính.
- Miến dong: 180 g.
- Cải ngọt: 180 g.
- Gừng tươi: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Ngâm hoặc trụng miến dong theo hướng dẫn trên bao bì, để ráo; dùng nấu nước hoặc xào theo món.
3. Xào thơm lòng gà với gừng, nấu nước dùng cùng cải ngọt và miến.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 2.5. Thịt gà xay

#### 046. Cơm canh bắp cải cuộn thịt gà xay

**Nguyên liệu:**

- Thịt gà xay: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bắp cải trắng: 200 g.
- Hành lá: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Cuộn nhân thịt gà xay vào lá bắp cải chần sơ, nấu chín ngọt nước.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 047. Cơm thịt gà xay xào đậu que

**Nguyên liệu:**

- Thịt gà xay: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Đậu que: 180 g.
- Tỏi củ: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xào săn thịt gà xay với tỏi, đảo đều cùng đậu que cắt khúc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 048. Cơm viên thịt gà xay sốt cà chua & cải ngọt

**Nguyên liệu:**

- Thịt gà xay: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cà chua: 2 quả.
- Cải ngọt: 180 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Vo viên thịt gà xay áp chảo, om sốt cà chua; kèm cải ngọt luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 049. Cơm canh bầu nấu thịt gà xay

**Nguyên liệu:**

- Thịt gà xay: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bầu xanh: 220 g.
- Hành tím: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu canh bầu thanh mát với thịt gà xay viên mềm ngọt.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 050. Cơm thịt gà xay rang gừng & rau muống luộc

**Nguyên liệu:**

- Thịt gà xay: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Rau muống: 200 g.
- Gừng tươi: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Rang săn thịt gà xay với gừng băm; ăn kèm rau muống luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

<a id="nhom-03"></a>

## 3. Nhóm Thịt bò

### 3.1. Thịt bò thăn

#### 051. Cơm thịt bò thăn xào bông cải xanh

**Nguyên liệu:**

- Thịt bò thăn: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bông cải xanh: 180 g.
- Tỏi củ: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xào nhanh thịt bò thăn trên lửa lớn cùng bông cải xanh chần sơ.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 052. Cơm bò thăn lúc lắc & xà lách cà chua

**Nguyên liệu:**

- Thịt bò thăn: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Xà lách: 120 g.
- Cà chua: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Áp chảo bò thăn cắt khối vuông; dọn kèm xà lách và cà chua.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 053. Cơm thịt bò thăn xào cần tây & cà chua

**Nguyên liệu:**

- Thịt bò thăn: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cần tây: 150 g.
- Cà chua: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xào tái bò thăn với tỏi, thêm cần tây và cà chua múi cau đảo đều.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

**Điểm chưa đủ trong nguồn:** Tên món hoặc bước nấu còn nhắc Tỏi củ nhưng chưa có định lượng cho món này.

#### 054. Cơm thịt bò thăn xào đậu que

**Nguyên liệu:**

- Thịt bò thăn: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Đậu que: 180 g.
- Tỏi củ: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xào chín tới đậu que rồi trút bò thăn ướp tỏi vào đảo nhanh.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 055. Bún thịt bò thăn xào giá đỗ & dưa leo

**Nguyên liệu:**

- Thịt bò thăn: 180 g — nguyên liệu chính.
- Bún tươi: 350 g.
- Giá đỗ: 120 g.
- Dưa leo: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chần bún tươi nếu cần, để ráo; dùng cho món nước, món trộn hoặc món xào theo bước chế biến bên dưới.
3. Xào nhanh bò thăn với tỏi, bày lên tô bún tươi, giá đỗ và dưa leo.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

**Điểm chưa đủ trong nguồn:** Tên món hoặc bước nấu còn nhắc Tỏi củ nhưng chưa có định lượng cho món này.

### 3.2. Thịt bò bắp

#### 056. Cơm canh cải ngọt nấu thịt bò bắp

**Nguyên liệu:**

- Thịt bò bắp: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải ngọt: 200 g.
- Gừng tươi: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu sôi canh cải ngọt với gừng, nhúng bò bắp thái mỏng chín tới.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 057. Cơm thịt bò bắp luộc gừng & rau muống luộc

**Nguyên liệu:**

- Thịt bò bắp: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Rau muống: 200 g.
- Gừng tươi: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Luộc mềm bò bắp với gừng đập dập, thái lát; kèm rau muống luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 058. Cơm thịt bò bắp kho gừng & cải thìa luộc

**Nguyên liệu:**

- Thịt bò bắp: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải thìa: 180 g.
- Gừng tươi: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Kho mềm bò bắp với gừng thái sợi; luộc cải thìa dọn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 059. Cơm thịt bò bắp xào khổ qua

**Nguyên liệu:**

- Thịt bò bắp: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Khổ qua: 2 quả.
- Tỏi củ: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xào nhanh bò bắp thái mỏng cùng khổ qua giòn mát.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 060. Bún thịt bò bắp nấu cà chua & rau sống

**Nguyên liệu:**

- Thịt bò bắp: 180 g — nguyên liệu chính.
- Bún tươi: 350 g.
- Cà chua: 2 quả.
- Xà lách: 100 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chần bún tươi nếu cần, để ráo; dùng cho món nước, món trộn hoặc món xào theo bước chế biến bên dưới.
3. Nấu nước dùng bò bắp với cà chua, chan vào tô bún và xà lách.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 3.3. Sườn bò

#### 061. Cơm sườn bò hầm cà rốt & hành lá

**Nguyên liệu:**

- Sườn bò: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cà rốt: 180 g.
- Hành lá: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Ninh mềm sườn bò cùng cà rốt cắt khúc và hành lá thơm ngọt.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 062. Cơm sườn bò kho tiêu & cải thìa luộc

**Nguyên liệu:**

- Sườn bò: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải thìa: 180 g.
- Hành tím: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Kho riu riu sườn bò với hành tím đến khi mềm; kèm cải thìa luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 063. Cơm canh bí đao hầm sườn bò

**Nguyên liệu:**

- Sườn bò: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bí đao: 220 g.
- Gừng tươi: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Hầm sườn bò lấy nước ngọt thanh, thả bí đao vào nấu chín mềm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 064. Cơm sườn bò rim tỏi & đậu bắp luộc

**Nguyên liệu:**

- Sườn bò: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Đậu bắp: 180 g.
- Tỏi củ: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Áp chảo sườn bò rồi rim sệt với tỏi phi; luộc đậu bắp dọn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 065. Bún sườn bò nấu cải thảo & cà chua

**Nguyên liệu:**

- Sườn bò: 200 g — nguyên liệu chính.
- Bún tươi: 350 g.
- Cải thảo: 160 g.
- Cà chua: 2 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chần bún tươi nếu cần, để ráo; dùng cho món nước, món trộn hoặc món xào theo bước chế biến bên dưới.
3. Ninh sườn bò làm nước dùng, nấu kèm cải thảo, cà chua và bún tươi.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 3.4. Ba chỉ bò

#### 066. Cơm ba chỉ bò cuộn đậu que áp chảo

**Nguyên liệu:**

- Ba chỉ bò: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Đậu que: 180 g.
- Tỏi củ: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Cuộn đậu que chần sơ trong lát ba chỉ bò, áp chảo chín vàng.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 067. Cơm ba chỉ bò xào cải thảo & cà rốt

**Nguyên liệu:**

- Ba chỉ bò: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải thảo: 180 g.
- Cà rốt: 60 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xào nhanh ba chỉ bò béo mềm cùng cải thảo và cà rốt thái sợi.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 068. Cơm canh kim chi cải thảo ba chỉ bò

**Nguyên liệu:**

- Ba chỉ bò: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải thảo: 200 g.
- Hành lá: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu sôi cải thảo và cà chua, thả ba chỉ bò vào chín tới.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

**Điểm chưa đủ trong nguồn:** Tên món hoặc bước nấu còn nhắc Cà chua nhưng chưa có định lượng cho món này. Tên món có kim chi nhưng chưa có kim chi trong định lượng; cải thảo tươi không tự được tính là kim chi.

#### 069. Cơm ba chỉ bò xào cần tây & tỏi

**Nguyên liệu:**

- Ba chỉ bò: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cần tây: 150 g.
- Tỏi củ: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Phi thơm tỏi, xào săn ba chỉ bò cùng cần tây cắt khúc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 070. Bún ba chỉ bò nhúng giấm & xà lách dưa leo

**Nguyên liệu:**

- Ba chỉ bò: 180 g — nguyên liệu chính.
- Bún tươi: 350 g.
- Xà lách: 100 g.
- Dưa leo: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chần bún tươi nếu cần, để ráo; dùng cho món nước, món trộn hoặc món xào theo bước chế biến bên dưới.
3. Nhúng chín ba chỉ bò trong nước dùng chua thanh, cuốn bún và rau sống.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 3.5. Thịt bò xay

#### 071. Cơm thịt bò xay xào đậu que & cà chua

**Nguyên liệu:**

- Thịt bò xay: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Đậu que: 160 g.
- Cà chua: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xào săn thịt bò xay với tỏi, đảo đều cùng đậu que và cà chua.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

**Điểm chưa đủ trong nguồn:** Tên món hoặc bước nấu còn nhắc Tỏi củ nhưng chưa có định lượng cho món này.

#### 072. Cơm canh cải thìa nấu thịt bò xay

**Nguyên liệu:**

- Thịt bò xay: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải thìa: 200 g.
- Gừng tươi: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Viên tròn thịt bò xay nấu canh cải thìa thanh ngọt.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 073. Cơm thịt bò xay sốt cà chua & rau muống luộc

**Nguyên liệu:**

- Thịt bò xay: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cà chua: 2 quả.
- Rau muống: 180 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu sốt cà chua thịt bò xay đậm đà; ăn kèm rau muống luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 074. Cơm bò viên áp chảo & bông cải xanh luộc

**Nguyên liệu:**

- Thịt bò xay: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bông cải xanh: 180 g.
- Tỏi củ: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nắn bò xay thành miếng dẹt áp chảo chín; kèm bông cải xanh luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 075. Bánh mì thịt bò xay sốt cà & dưa leo

**Nguyên liệu:**

- Thịt bò xay: 180 g — nguyên liệu chính.
- Bánh mì ổ: 2 ổ.
- Cà chua: 2 quả.
- Dưa leo: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị bánh mì; có thể làm nóng trước khi kẹp hoặc ăn kèm phần nhân.
3. Nấu sốt bò băm cà chua thơm lừng, dùng kèm bánh mì giòn và dưa leo.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

<a id="nhom-04"></a>

## 4. Nhóm Cá

### 4.1. Cá lóc

#### 076. Cơm cá lóc kho tộ & rau muống luộc

**Nguyên liệu:**

- Cá lóc: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Rau muống: 200 g.
- Hành tím: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Kho cá lóc cắt khúc với hành tím và tiêu; luộc rau muống ăn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 077. Cơm cá lóc hấp gừng & cải ngọt luộc

**Nguyên liệu:**

- Cá lóc: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải ngọt: 180 g.
- Gừng tươi: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Hấp cách thủy cá lóc với gừng sợi; dọn kèm cải ngọt luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 078. Cơm canh chua cá lóc nấu đậu bắp & giá đỗ

**Nguyên liệu:**

- Cá lóc: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Đậu bắp: 120 g.
- Giá đỗ: 100 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu canh chua cá lóc cùng cà chua, đậu bắp và giá đỗ thanh mát.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

**Điểm chưa đủ trong nguồn:** Tên món hoặc bước nấu còn nhắc Cà chua nhưng chưa có định lượng cho món này.

#### 079. Cơm cá lóc chiên giòn & xà lách dưa leo

**Nguyên liệu:**

- Cá lóc: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Xà lách: 100 g.
- Dưa leo: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Rán vàng giòn cá lóc; ăn kèm xà lách và dưa leo tươi.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 080. Bún cá lóc nấu cải thảo & hành lá

**Nguyên liệu:**

- Cá lóc: 200 g — nguyên liệu chính.
- Bún tươi: 350 g.
- Cải thảo: 180 g.
- Hành lá: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chần bún tươi nếu cần, để ráo; dùng cho món nước, món trộn hoặc món xào theo bước chế biến bên dưới.
3. Nấu nước dùng cá lóc ngọt thanh cùng cải thảo và bún tươi.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 4.2. Cá nục

#### 081. Cơm cá nục sốt cà chua & cải ngọt luộc

**Nguyên liệu:**

- Cá nục: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cà chua: 2 quả.
- Cải ngọt: 180 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Rán sơ cá nục rồi om sốt cà chua; ăn kèm cải ngọt luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 082. Cơm cá nục kho tiêu & rau muống luộc

**Nguyên liệu:**

- Cá nục: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Rau muống: 200 g.
- Hành tím: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Kho rục cá nục với hành tím và tiêu; luộc rau muống dọn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 083. Cơm cá nục hấp cuốn bánh tráng & rau sống

**Nguyên liệu:**

- Cá nục: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Xà lách: 120 g.
- Dưa leo: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Hấp chín cá nục với gừng; dọn kèm xà lách và dưa leo.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

**Điểm chưa đủ trong nguồn:** Tên món hoặc bước nấu còn nhắc Gừng tươi nhưng chưa có định lượng cho món này. Tên món có cuốn bánh tráng nhưng chưa có bánh tráng trong định lượng.

#### 084. Cơm cá nục chiên tỏi & đậu que luộc

**Nguyên liệu:**

- Cá nục: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Đậu que: 180 g.
- Tỏi củ: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Chiên vàng cá nục rưới tỏi phi; ăn kèm đậu que luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 085. Bún cá nục nấu cà chua & cải thảo

**Nguyên liệu:**

- Cá nục: 220 g — nguyên liệu chính.
- Bún tươi: 350 g.
- Cà chua: 2 quả.
- Cải thảo: 160 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chần bún tươi nếu cần, để ráo; dùng cho món nước, món trộn hoặc món xào theo bước chế biến bên dưới.
3. Gỡ thịt cá nục, nấu nước dùng cà chua và cải thảo ăn kèm bún.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 4.3. Cá basa

#### 086. Cơm cá basa kho tộ & đậu bắp luộc

**Nguyên liệu:**

- Cá basa: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Đậu bắp: 180 g.
- Hành tím: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Kho cá basa cắt lát đến khi sệt nước; luộc đậu bắp chấm kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 087. Cơm canh chua cá basa nấu giá đỗ & cà chua

**Nguyên liệu:**

- Cá basa: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cà chua: 2 quả.
- Giá đỗ: 120 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu canh chua cá basa thanh mát cùng cà chua và giá đỗ.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 088. Cơm cá basa áp chảo & bông cải xanh luộc

**Nguyên liệu:**

- Cá basa: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bông cải xanh: 180 g.
- Tỏi củ: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Áp chảo phi lê cá basa vàng hai mặt; kèm bông cải xanh luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 089. Cơm cá basa kho gừng & cải thìa luộc

**Nguyên liệu:**

- Cá basa: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải thìa: 180 g.
- Gừng tươi: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Kho săn cá basa với gừng sợi; luộc cải thìa dọn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 090. Cơm cá basa sốt cà chua & rau muống luộc

**Nguyên liệu:**

- Cá basa: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cà chua: 2 quả.
- Rau muống: 180 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Om cá basa trong sốt cà chua đậm đà; ăn kèm rau muống luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 4.4. Cá thu

#### 091. Cơm cá thu sốt cà chua & cải thìa luộc

**Nguyên liệu:**

- Cá thu: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cà chua: 2 quả.
- Cải thìa: 180 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Áp chảo cá thu cắt lát rồi om sốt cà chua; kèm cải thìa luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 092. Cơm cá thu kho tiêu & rau muống luộc

**Nguyên liệu:**

- Cá thu: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Rau muống: 200 g.
- Hành tím: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Kho đậm cá thu với hành tím và tiêu; luộc rau muống dọn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 093. Cơm cá thu chiên vàng & xà lách dưa leo

**Nguyên liệu:**

- Cá thu: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Xà lách: 100 g.
- Dưa leo: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Chiên vàng cá thu tươi; dọn kèm xà lách và dưa leo giòn mát.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 094. Cơm canh ngót cá thu & gừng tươi

**Nguyên liệu:**

- Cá thu: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải ngọt: 200 g.
- Gừng tươi: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu canh cải ngọt thanh mát với cá thu và vài lát gừng.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 095. Bún cá thu nấu cà chua & cần tây

**Nguyên liệu:**

- Cá thu: 180 g — nguyên liệu chính.
- Bún tươi: 350 g.
- Cà chua: 2 quả.
- Cần tây: 120 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chần bún tươi nếu cần, để ráo; dùng cho món nước, món trộn hoặc món xào theo bước chế biến bên dưới.
3. Nấu nước dùng cá thu với cà chua và cần tây thơm lừng ăn kèm bún.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 4.5. Cá diêu hồng

#### 096. Cơm cá diêu hồng hấp gừng & cải ngọt luộc

**Nguyên liệu:**

- Cá diêu hồng: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải ngọt: 180 g.
- Gừng tươi: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Hấp cách thủy cá diêu hồng với gừng và hành lá; kèm cải ngọt luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

**Điểm chưa đủ trong nguồn:** Tên món hoặc bước nấu còn nhắc Hành lá nhưng chưa có định lượng cho món này.

#### 097. Cơm cá diêu hồng sốt cà chua & đậu que luộc

**Nguyên liệu:**

- Cá diêu hồng: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cà chua: 2 quả.
- Đậu que: 160 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Rán vàng cá diêu hồng rồi rưới sốt cà chua; kèm đậu que luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 098. Cơm canh chua cá diêu hồng nấu bầu

**Nguyên liệu:**

- Cá diêu hồng: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bầu xanh: 200 g.
- Cà chua: 2 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu canh cá diêu hồng với bầu xanh và cà chua ngọt thanh.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 099. Cơm cá diêu hồng kho tộ & rau muống luộc

**Nguyên liệu:**

- Cá diêu hồng: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Rau muống: 200 g.
- Hành tím: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Kho săn cá diêu hồng với hành tím; luộc rau muống ăn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 100. Bún cá diêu hồng nấu cải thảo & giá đỗ

**Nguyên liệu:**

- Cá diêu hồng: 220 g — nguyên liệu chính.
- Bún tươi: 350 g.
- Cải thảo: 160 g.
- Giá đỗ: 100 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chần bún tươi nếu cần, để ráo; dùng cho món nước, món trộn hoặc món xào theo bước chế biến bên dưới.
3. Gỡ thịt cá diêu hồng nấu nước dùng cải thảo, dùng kèm bún và giá đỗ.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

<a id="nhom-05"></a>

## 5. Nhóm Tôm

### 5.1. Tôm sú

#### 101. Cơm tôm sú rim mặn ngọt & cải thìa luộc

**Nguyên liệu:**

- Tôm sú: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải thìa: 180 g.
- Hành tím: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Rim tôm sú đỏ au với hành tím; luộc chín cải thìa dọn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 102. Cơm tôm sú xào bông cải xanh & cà rốt

**Nguyên liệu:**

- Tôm sú: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bông cải xanh: 150 g.
- Cà rốt: 80 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xào săn tôm sú bóc vỏ cùng bông cải xanh và cà rốt.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 103. Cơm canh bầu nấu tôm sú & xà lách

**Nguyên liệu:**

- Tôm sú: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bầu xanh: 220 g.
- Xà lách: 100 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Giã dập tôm sú nấu canh bầu thanh mát; dọn kèm xà lách.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 104. Cơm tôm sú hấp gừng & rau muống luộc

**Nguyên liệu:**

- Tôm sú: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Rau muống: 200 g.
- Gừng tươi: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Hấp chín tôm sú với gừng đập dập; ăn kèm rau muống luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 105. Bún tôm sú xào cần tây & dưa leo

**Nguyên liệu:**

- Tôm sú: 180 g — nguyên liệu chính.
- Bún tươi: 350 g.
- Cần tây: 120 g.
- Dưa leo: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chần bún tươi nếu cần, để ráo; dùng cho món nước, món trộn hoặc món xào theo bước chế biến bên dưới.
3. Xào tôm sú với cần tây cắt khúc, bày lên tô bún tươi và dưa leo.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 5.2. Tôm thẻ

#### 106. Cơm tôm thẻ rang tỏi & cải ngọt luộc

**Nguyên liệu:**

- Tôm thẻ: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải ngọt: 180 g.
- Tỏi củ: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Rang săn tôm thẻ với tỏi phi thơm; luộc cải ngọt dọn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 107. Cơm tôm thẻ xào đậu que

**Nguyên liệu:**

- Tôm thẻ: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Đậu que: 180 g.
- Tỏi củ: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xào chín tôm thẻ bóc vỏ cùng đậu que giòn ngọt.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 108. Cơm canh bí đao nấu tôm thẻ & hành lá

**Nguyên liệu:**

- Tôm thẻ: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bí đao: 220 g.
- Hành lá: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu canh bí đao với tôm thẻ băm ngọt nước.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 109. Cơm tôm thẻ sốt cà chua & rau muống luộc

**Nguyên liệu:**

- Tôm thẻ: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cà chua: 2 quả.
- Rau muống: 180 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Om tôm thẻ với sốt cà chua đậm đà; ăn kèm rau muống luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 110. Miến tôm thẻ nấu cải thảo & cà rốt

**Nguyên liệu:**

- Tôm thẻ: 180 g — nguyên liệu chính.
- Miến dong: 180 g.
- Cải thảo: 160 g.
- Cà rốt: 60 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Ngâm hoặc trụng miến dong theo hướng dẫn trên bao bì, để ráo; dùng nấu nước hoặc xào theo món.
3. Nấu nước dùng tôm thẻ cùng cải thảo, cà rốt và miến dong.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 5.3. Tôm khô

#### 111. Cơm canh bầu nấu tôm khô & rau muống xào

**Nguyên liệu:**

- Tôm khô: 50 g — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Bầu xanh: 200 g.
- Rau muống: 180 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Ngâm mềm tôm khô nấu canh bầu ngọt thanh; kèm rau muống xào tỏi.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

**Điểm chưa đủ trong nguồn:** Tên món hoặc bước nấu còn nhắc Tỏi củ nhưng chưa có định lượng cho món này.

#### 112. Cơm canh cải ngọt nấu tôm khô & đậu bắp luộc

**Nguyên liệu:**

- Tôm khô: 50 g — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Cải ngọt: 200 g.
- Đậu bắp: 150 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu canh cải ngọt với tôm khô; luộc đậu bắp dọn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 113. Cơm tôm khô kho quẹt & rau củ luộc

**Nguyên liệu:**

- Tôm khô: 50 g — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Cải thìa: 180 g.
- Cà rốt: 80 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Rim tôm khô đậm đà chấm cùng cải thìa và cà rốt luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 114. Cơm canh bí đao nấu tôm khô & xà lách

**Nguyên liệu:**

- Tôm khô: 50 g — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Bí đao: 220 g.
- Xà lách: 100 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Hầm tôm khô lấy nước ngọt nấu canh bí đao; kèm xà lách tươi.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 115. Bún trộn tôm khô, giá đỗ & dưa leo

**Nguyên liệu:**

- Tôm khô: 50 g — nguyên liệu chính.
- Bún tươi: 360 g.
- Giá đỗ: 150 g.
- Dưa leo: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chần bún tươi nếu cần, để ráo; dùng cho món nước, món trộn hoặc món xào theo bước chế biến bên dưới.
3. Xào thơm tôm khô với hành lá, trộn cùng bún tươi, giá đỗ và dưa leo.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

**Điểm chưa đủ trong nguồn:** Tên món hoặc bước nấu còn nhắc Hành lá nhưng chưa có định lượng cho món này.

### 5.4. Tôm tích

#### 116. Cơm tôm tích rang tỏi & cải thìa luộc

**Nguyên liệu:**

- Tôm tích: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải thìa: 180 g.
- Tỏi củ: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Rang săn thịt tôm tích với tỏi băm; luộc cải thìa dọn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 117. Cơm tôm tích hấp gừng & rau muống luộc

**Nguyên liệu:**

- Tôm tích: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Rau muống: 200 g.
- Gừng tươi: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Hấp chín tôm tích với gừng sợi; ăn kèm rau muống luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 118. Cơm tôm tích xào bông cải xanh

**Nguyên liệu:**

- Tôm tích: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bông cải xanh: 180 g.
- Tỏi củ: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xào thịt tôm tích bóc vỏ cùng bông cải xanh chần sơ.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 119. Cơm canh cải thảo nấu tôm tích

**Nguyên liệu:**

- Tôm tích: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải thảo: 200 g.
- Hành lá: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu canh cải thảo ngọt mát với thịt tôm tích tươi.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 120. Bún tôm tích nấu cà chua & hành lá

**Nguyên liệu:**

- Tôm tích: 200 g — nguyên liệu chính.
- Bún tươi: 350 g.
- Cà chua: 2 quả.
- Hành lá: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chần bún tươi nếu cần, để ráo; dùng cho món nước, món trộn hoặc món xào theo bước chế biến bên dưới.
3. Nấu nước dùng tôm tích chua thanh với cà chua ăn kèm bún tươi.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 5.5. Tôm càng xanh

#### 121. Cơm tôm càng xanh rim mặn ngọt & cải ngọt luộc

**Nguyên liệu:**

- Tôm càng xanh: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải ngọt: 180 g.
- Hành tím: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Rim tôm càng xanh săn đỏ với hành tím; kèm cải ngọt luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 122. Cơm tôm càng xanh hấp gừng & đậu bắp luộc

**Nguyên liệu:**

- Tôm càng xanh: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Đậu bắp: 180 g.
- Gừng tươi: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Hấp cách thủy tôm càng xanh với gừng; luộc đậu bắp dọn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 123. Cơm tôm càng xanh xào cần tây & cà chua

**Nguyên liệu:**

- Tôm càng xanh: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cần tây: 150 g.
- Cà chua: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xào thịt tôm càng xanh cùng cần tây và cà chua múi cau.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 124. Cơm canh chua tôm càng xanh nấu giá đỗ

**Nguyên liệu:**

- Tôm càng xanh: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Giá đỗ: 150 g.
- Cà chua: 2 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu canh chua tôm càng xanh cùng cà chua và giá đỗ thanh mát.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 125. Miến tôm càng xanh nấu bắp cải & hành lá

**Nguyên liệu:**

- Tôm càng xanh: 200 g — nguyên liệu chính.
- Miến dong: 180 g.
- Bắp cải trắng: 180 g.
- Hành lá: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Ngâm hoặc trụng miến dong theo hướng dẫn trên bao bì, để ráo; dùng nấu nước hoặc xào theo món.
3. Nấu nước dùng tôm càng xanh với bắp cải ngọt và miến dong.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

<a id="nhom-06"></a>

## 6. Nhóm Trứng

### 6.1. Trứng gà

#### 126. Cơm trứng gà chiên & rau muống xào tỏi

**Nguyên liệu:**

- Trứng gà: 3 quả — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Rau muống: 200 g.
- Tỏi củ: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Đánh tan 3 trứng gà chiên vàng; xào nhanh rau muống với tỏi.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 127. Cơm canh cà chua trứng mây & đậu que xào

**Nguyên liệu:**

- Trứng gà: 3 quả — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Cà chua: 2 quả.
- Đậu que: 150 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu canh cà chua trứng mây; xào chín đậu que dọn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 128. Cơm chiên trứng gà, cà rốt & đậu que

**Nguyên liệu:**

- Trứng gà: 3 quả — nguyên liệu chính.
- Gạo tẻ: 240 g.
- Cà rốt: 100 g.
- Đậu que: 100 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Đảo đều cơm với 3 trứng gà, cà rốt và đậu que thái hạt lựu.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 129. Cơm trứng gà cuộn rau củ & cải thìa luộc

**Nguyên liệu:**

- Trứng gà: 3 quả — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Cải thìa: 180 g.
- Cà rốt: 60 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Chiên cuộn trứng gà với cà rốt băm; luộc cải thìa ăn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 130. Bánh mì trứng gà ốp la & xà lách dưa leo

**Nguyên liệu:**

- Trứng gà: 3 quả — nguyên liệu chính.
- Bánh mì ổ: 2 ổ.
- Xà lách: 100 g.
- Dưa leo: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị bánh mì; có thể làm nóng trước khi kẹp hoặc ăn kèm phần nhân.
3. Ốp la 3 trứng gà dùng kèm bánh mì giòn, xà lách và dưa leo.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 6.2. Trứng vịt

#### 131. Cơm trứng vịt kho tiêu & cải thìa luộc

**Nguyên liệu:**

- Trứng vịt: 3 quả — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải thìa: 200 g.
- Hành tím: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Luộc chín 3 trứng vịt, bóc vỏ kho rim; luộc cải thìa dọn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 132. Cơm trứng vịt chiên hành lá & rau muống luộc

**Nguyên liệu:**

- Trứng vịt: 3 quả — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Rau muống: 200 g.
- Hành lá: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Chiên vàng 3 trứng vịt với hành lá; ăn kèm rau muống luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 133. Cơm trứng vịt đúc thịt & cải ngọt luộc

**Nguyên liệu:**

- Trứng vịt: 3 quả — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải ngọt: 180 g.
- Hành tím: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Hấp hoặc chiên trứng vịt đánh nhuyễn; luộc cải ngọt dọn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

**Điểm chưa đủ trong nguồn:** Tên món có đúc thịt nhưng chưa xác định loại và lượng thịt; bước nấu mới mô tả hấp hoặc chiên trứng.

#### 134. Cơm canh khổ qua nấu trứng vịt & hành lá

**Nguyên liệu:**

- Trứng vịt: 3 quả — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Khổ qua: 2 quả.
- Hành lá: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu sôi khổ qua thái lát, rót trứng vịt đánh tan tạo vân.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 135. Cơm trứng vịt sốt cà chua & đậu bắp luộc

**Nguyên liệu:**

- Trứng vịt: 3 quả — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cà chua: 2 quả.
- Đậu bắp: 180 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Chiên trứng vịt rồi om sốt cà chua; luộc đậu bắp ăn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 6.3. Trứng cút

#### 136. Cơm trứng cút kho tiêu & rau muống luộc

**Nguyên liệu:**

- Trứng cút: 12 quả — nguyên liệu chính.
- Gạo tẻ: 225 g.
- Rau muống: 200 g.
- Hành tím: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Luộc chín 12 trứng cút, bóc vỏ kho rim; kèm rau muống luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 137. Cơm trứng cút sốt cà chua & cải ngọt luộc

**Nguyên liệu:**

- Trứng cút: 12 quả — nguyên liệu chính.
- Gạo tẻ: 225 g.
- Cà chua: 2 quả.
- Cải ngọt: 180 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Chiên sơ trứng cút rồi om sốt cà chua; luộc cải ngọt dọn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 138. Cơm canh bí đao nấu trứng cút & hành lá

**Nguyên liệu:**

- Trứng cút: 12 quả — nguyên liệu chính.
- Gạo tẻ: 225 g.
- Bí đao: 220 g.
- Hành lá: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu canh bí đao thanh ngọt cùng 12 trứng cút luộc chín.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 139. Cơm trứng cút xào bông cải xanh & cà rốt

**Nguyên liệu:**

- Trứng cút: 12 quả — nguyên liệu chính.
- Gạo tẻ: 225 g.
- Bông cải xanh: 150 g.
- Cà rốt: 80 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xào chín bông cải xanh và cà rốt rồi đảo chung với trứng cút.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 140. Miến trứng cút nấu cải thảo & hành lá

**Nguyên liệu:**

- Trứng cút: 12 quả — nguyên liệu chính.
- Miến dong: 185 g.
- Cải thảo: 180 g.
- Hành lá: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Ngâm hoặc trụng miến dong theo hướng dẫn trên bao bì, để ráo; dùng nấu nước hoặc xào theo món.
3. Nấu nước dùng cải thảo ngọt thanh cùng trứng cút và miến dong.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 6.4. Trứng vịt muối

#### 141. Cơm trứng vịt muối hấp & rau muống xào tỏi

**Nguyên liệu:**

- Trứng vịt muối: 2 quả — nguyên liệu chính.
- Gạo tẻ: 235 g.
- Rau muống: 200 g.
- Tỏi củ: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Hấp chín 2 trứng vịt muối cắt múi cau; kèm rau muống xào tỏi.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 142. Cơm chiên trứng vịt muối & đậu que cà rốt

**Nguyên liệu:**

- Trứng vịt muối: 2 quả — nguyên liệu chính.
- Gạo tẻ: 240 g.
- Đậu que: 100 g.
- Cà rốt: 80 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Dằm nhuyễn lòng đỏ trứng muối đảo cùng cơm, đậu que và cà rốt.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 143. Cơm bí đao xào trứng vịt muối & cải thìa

**Nguyên liệu:**

- Trứng vịt muối: 2 quả — nguyên liệu chính.
- Gạo tẻ: 235 g.
- Bí đao: 180 g.
- Cải thìa: 150 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xào chín bí đao áo lớp trứng vịt muối bùi béo; kèm cải thìa luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 144. Cơm canh cải ngọt nấu trứng vịt muối

**Nguyên liệu:**

- Trứng vịt muối: 2 quả — nguyên liệu chính.
- Gạo tẻ: 235 g.
- Cải ngọt: 200 g.
- Gừng tươi: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu canh cải ngọt thanh mát với trứng vịt muối cắt miếng.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 145. Cơm đậu bắp xào trứng vịt muối & xà lách

**Nguyên liệu:**

- Trứng vịt muối: 2 quả — nguyên liệu chính.
- Gạo tẻ: 235 g.
- Đậu bắp: 180 g.
- Xà lách: 100 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xào đậu bắp với trứng vịt muối dằm nhuyễn; dọn kèm xà lách.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 6.5. Trứng vịt bắc thảo

#### 146. Cơm canh cải thảo nấu trứng bắc thảo

**Nguyên liệu:**

- Trứng vịt bắc thảo: 2 quả — nguyên liệu chính.
- Gạo tẻ: 235 g.
- Cải thảo: 200 g.
- Gừng tươi: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu sôi cải thảo với gừng sợi, thả trứng bắc thảo cắt múi vào.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 147. Cơm trứng bắc thảo dầm & rau muống luộc

**Nguyên liệu:**

- Trứng vịt bắc thảo: 2 quả — nguyên liệu chính.
- Gạo tẻ: 235 g.
- Rau muống: 200 g.
- Tỏi củ: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Bóc vỏ 2 trứng bắc thảo rưới tỏi phi; ăn kèm rau muống luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 148. Cơm canh rau cải ngọt nấu trứng bắc thảo

**Nguyên liệu:**

- Trứng vịt bắc thảo: 2 quả — nguyên liệu chính.
- Gạo tẻ: 235 g.
- Cải ngọt: 200 g.
- Hành lá: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu canh cải ngọt cùng trứng bắc thảo cắt miếng.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 149. Cơm chiên trứng bắc thảo & đậu que

**Nguyên liệu:**

- Trứng vịt bắc thảo: 2 quả — nguyên liệu chính.
- Gạo tẻ: 240 g.
- Đậu que: 120 g.
- Hành lá: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Đảo cơm săn hạt cùng trứng bắc thảo thái hạt lựu và đậu que.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 150. Cơm trứng bắc thảo & gỏi dưa leo xà lách

**Nguyên liệu:**

- Trứng vịt bắc thảo: 2 quả — nguyên liệu chính.
- Gạo tẻ: 235 g.
- Dưa leo: 1 quả.
- Xà lách: 120 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Trình bày trứng bắc thảo cắt múi ăn kèm dưa leo và xà lách.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

<a id="nhom-07"></a>

## 7. Nhóm Đậu hũ

Giữ đơn vị bìa, hộp, cây hoặc g theo khai báo trong script, không tự quy đổi sang gram. Đậu hũ trứng có trứng, không thuộc chế độ thuần chay.

### 7.1. Đậu hũ trắng

#### 151. Cơm đậu hũ trắng sốt cà chua & rau muống luộc

**Nguyên liệu:**

- Đậu hũ trắng: 3 bìa — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Cà chua: 2 quả.
- Rau muống: 180 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Chiên vàng đậu hũ trắng rồi om sốt cà chua; kèm rau muống luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 152. Cơm đậu hũ trắng kho tiêu & cải thìa luộc

**Nguyên liệu:**

- Đậu hũ trắng: 3 bìa — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Cải thìa: 200 g.
- Hành tím: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Kho sệt đậu hũ chiên sơ với hành tím; luộc cải thìa dọn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 153. Cơm canh cải thảo nấu đậu hũ trắng

**Nguyên liệu:**

- Đậu hũ trắng: 3 bìa — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Cải thảo: 200 g.
- Hành lá: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu canh cải thảo ngọt mát với đậu hũ trắng cắt khối vuông.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 154. Cơm đậu hũ trắng xào đậu que & cà rốt

**Nguyên liệu:**

- Đậu hũ trắng: 3 bìa — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Đậu que: 150 g.
- Cà rốt: 80 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Chiên vàng đậu hũ thái thanh, xào chung với đậu que và cà rốt.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 155. Bánh mì đậu hũ trắng chiên giòn & dưa leo

**Nguyên liệu:**

- Đậu hũ trắng: 3 bìa — nguyên liệu chính.
- Bánh mì ổ: 2 ổ.
- Dưa leo: 1 quả.
- Cà chua: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị bánh mì; có thể làm nóng trước khi kẹp hoặc ăn kèm phần nhân.
3. Kẹp đậu hũ chiên vàng giòn cùng dưa leo và cà chua vào bánh mì.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 7.2. Đậu hũ chiên

#### 156. Cơm đậu hũ chiên rim mặn ngọt & cải ngọt luộc

**Nguyên liệu:**

- Đậu hũ chiên: 3 bìa — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Cải ngọt: 200 g.
- Tỏi củ: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Rim đậu hũ chiên với tỏi phi thơm; luộc cải ngọt dọn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 157. Cơm đậu hũ chiên xào bông cải xanh

**Nguyên liệu:**

- Đậu hũ chiên: 3 bìa — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Bông cải xanh: 180 g.
- Tỏi củ: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xào chín bông cải xanh rồi đảo đều với đậu hũ chiên cắt miếng.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 158. Cơm đậu hũ chiên kho gừng & rau muống luộc

**Nguyên liệu:**

- Đậu hũ chiên: 3 bìa — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Rau muống: 200 g.
- Gừng tươi: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Kho săn đậu hũ chiên với gừng sợi; ăn kèm rau muống luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 159. Cơm canh khổ qua nấu đậu hũ chiên

**Nguyên liệu:**

- Đậu hũ chiên: 3 bìa — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Khổ qua: 2 quả.
- Hành lá: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu canh khổ qua cùng đậu hũ chiên cắt miếng vừa ăn.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 160. Bún đậu hũ chiên giòn & giá đỗ dưa leo

**Nguyên liệu:**

- Đậu hũ chiên: 3 bìa — nguyên liệu chính.
- Bún tươi: 360 g.
- Giá đỗ: 120 g.
- Dưa leo: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chần bún tươi nếu cần, để ráo; dùng cho món nước, món trộn hoặc món xào theo bước chế biến bên dưới.
3. Áp chảo giòn đậu hũ, bày lên tô bún tươi cùng giá đỗ và dưa leo.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 7.3. Đậu hũ non

#### 161. Cơm canh hẹ cải ngọt nấu đậu hũ non

**Nguyên liệu:**

- Đậu hũ non: 2 hộp — nguyên liệu chính.
- Gạo tẻ: 235 g.
- Cải ngọt: 200 g.
- Hành lá: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu sôi canh cải ngọt, thả đậu hũ non cắt miếng vào đun nhẹ.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

**Điểm chưa đủ trong nguồn:** Tên món có hẹ nhưng chưa có hẹ trong định lượng và bước nấu.

#### 162. Cơm đậu hũ non sốt cà chua & cải thìa luộc

**Nguyên liệu:**

- Đậu hũ non: 2 hộp — nguyên liệu chính.
- Gạo tẻ: 235 g.
- Cà chua: 2 quả.
- Cải thìa: 180 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Hấp nóng đậu hũ non rồi rưới sốt cà chua; kèm cải thìa luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 163. Cơm canh bí đao nấu đậu hũ non & hành lá

**Nguyên liệu:**

- Đậu hũ non: 2 hộp — nguyên liệu chính.
- Gạo tẻ: 235 g.
- Bí đao: 220 g.
- Hành lá: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu mềm bí đao thanh mát, thêm đậu hũ non và hành lá.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 164. Cơm đậu hũ non hấp gừng & rau muống xào

**Nguyên liệu:**

- Đậu hũ non: 2 hộp — nguyên liệu chính.
- Gạo tẻ: 235 g.
- Rau muống: 200 g.
- Gừng tươi: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Hấp cách thủy đậu hũ non với gừng sợi; kèm rau muống xào tỏi.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

**Điểm chưa đủ trong nguồn:** Tên món hoặc bước nấu còn nhắc Tỏi củ nhưng chưa có định lượng cho món này.

#### 165. Cơm canh cà chua đậu hũ non & đậu que xào

**Nguyên liệu:**

- Đậu hũ non: 2 hộp — nguyên liệu chính.
- Gạo tẻ: 235 g.
- Cà chua: 2 quả.
- Đậu que: 150 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu canh chua nhẹ cà chua đậu hũ non; xào đậu que ăn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 7.4. Tàu hũ ky

#### 166. Cơm tàu hũ ky kho tiêu & cải thìa luộc

**Nguyên liệu:**

- Tàu hũ ky: 80 g — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Cải thìa: 200 g.
- Hành tím: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Ngâm mềm tàu hũ ky, cuộn chặt kho rim tiêu; kèm cải thìa luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 167. Cơm tàu hũ ky xào bông cải xanh & cà rốt

**Nguyên liệu:**

- Tàu hũ ky: 80 g — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Bông cải xanh: 150 g.
- Cà rốt: 80 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Chiên sơ tàu hũ ky cắt miếng, xào cùng bông cải xanh và cà rốt.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 168. Cơm tàu hũ ky sốt cà chua & rau muống luộc

**Nguyên liệu:**

- Tàu hũ ky: 80 g — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Cà chua: 2 quả.
- Rau muống: 180 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Om tàu hũ ky chiên giòn trong sốt cà chua; ăn kèm rau muống luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 169. Cơm canh cải thảo nấu tàu hũ ky

**Nguyên liệu:**

- Tàu hũ ky: 80 g — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Cải thảo: 200 g.
- Hành lá: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu canh cải thảo ngọt thanh với tàu hũ ky cắt khúc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 170. Miến xào tàu hũ ky & giá đỗ cà rốt

**Nguyên liệu:**

- Tàu hũ ky: 80 g — nguyên liệu chính.
- Miến dong: 185 g.
- Giá đỗ: 120 g.
- Cà rốt: 80 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Ngâm hoặc trụng miến dong theo hướng dẫn trên bao bì, để ráo; dùng nấu nước hoặc xào theo món.
3. Xào săn tàu hũ ky với giá đỗ, cà rốt rồi đảo đều cùng miến dong.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 7.5. Đậu hũ trứng

#### 171. Cơm đậu hũ trứng sốt cà chua & cải ngọt luộc

**Nguyên liệu:**

- Đậu hũ trứng: 2 cây — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Cà chua: 2 quả.
- Cải ngọt: 180 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Cắt khoanh đậu hũ trứng chiên vàng, om sốt cà chua; kèm cải ngọt.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 172. Cơm đậu hũ trứng xào đậu que & cà rốt

**Nguyên liệu:**

- Đậu hũ trứng: 2 cây — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Đậu que: 150 g.
- Cà rốt: 80 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Chiên sơ đậu hũ trứng, đảo nhẹ tay cùng đậu que và cà rốt xào.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 173. Cơm canh cải thảo nấu đậu hũ trứng

**Nguyên liệu:**

- Đậu hũ trứng: 2 cây — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Cải thảo: 200 g.
- Hành lá: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu canh cải thảo thanh ngọt, thả đậu hũ trứng cắt khoanh vào.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 174. Cơm đậu hũ trứng kho tiêu & rau muống luộc

**Nguyên liệu:**

- Đậu hũ trứng: 2 cây — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Rau muống: 200 g.
- Hành tím: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Kho sệt đậu hũ trứng chiên sơ với hành tím; kèm rau muống luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 175. Cơm đậu hũ trứng chiên giòn & xà lách dưa leo

**Nguyên liệu:**

- Đậu hũ trứng: 2 cây — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Xà lách: 100 g.
- Dưa leo: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Chiên vàng giòn đậu hũ trứng; dọn kèm xà lách và dưa leo tươi.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

<a id="nhom-08"></a>

## 8. Nhóm Hải sản khác

### 8.1. Mực ống

#### 176. Cơm mực ống xào cần tây & cà chua

**Nguyên liệu:**

- Mực ống: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cần tây: 150 g.
- Cà chua: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xào nhanh mực ống khứa vảy rồng cùng cần tây và cà chua.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 177. Cơm mực ống hấp gừng & rau muống xào tỏi

**Nguyên liệu:**

- Mực ống: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Rau muống: 200 g.
- Gừng tươi: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Hấp cách thủy mực ống với gừng sợi; kèm rau muống xào tỏi.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

**Điểm chưa đủ trong nguồn:** Tên món hoặc bước nấu còn nhắc Tỏi củ nhưng chưa có định lượng cho món này.

#### 178. Cơm mực ống xào dưa leo & cà chua

**Nguyên liệu:**

- Mực ống: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Dưa leo: 1 quả.
- Cà chua: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xào săn mực ống cắt khoanh với dưa leo và cà chua giòn ngọt.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 179. Cơm canh chua mực ống nấu giá đỗ

**Nguyên liệu:**

- Mực ống: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Giá đỗ: 150 g.
- Cà chua: 2 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu canh chua mực ống thanh mát cùng cà chua và giá đỗ.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 180. Bún mực ống xào cải ngọt & hành lá

**Nguyên liệu:**

- Mực ống: 200 g — nguyên liệu chính.
- Bún tươi: 350 g.
- Cải ngọt: 180 g.
- Hành lá: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chần bún tươi nếu cần, để ráo; dùng cho món nước, món trộn hoặc món xào theo bước chế biến bên dưới.
3. Xào mực ống với cải ngọt, bày lên tô bún tươi và hành lá.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 8.2. Mực lá

#### 181. Cơm mực lá áp chảo tỏi & bông cải xanh luộc

**Nguyên liệu:**

- Mực lá: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bông cải xanh: 180 g.
- Tỏi củ: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Áp chảo mực lá khứa vảy rồng với tỏi; kèm bông cải xanh luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 182. Cơm mực lá xào đậu que & cà rốt

**Nguyên liệu:**

- Mực lá: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Đậu que: 150 g.
- Cà rốt: 80 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xào nhanh mực lá thái miếng cùng đậu que và cà rốt giòn ngọt.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 183. Cơm mực lá hấp gừng & cải thìa luộc

**Nguyên liệu:**

- Mực lá: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải thìa: 180 g.
- Gừng tươi: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Hấp chín mực lá với gừng sợi; luộc cải thìa dọn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 184. Cơm mực lá rim mặn ngọt & rau muống luộc

**Nguyên liệu:**

- Mực lá: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Rau muống: 200 g.
- Hành tím: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Rim săn mực lá với hành tím; ăn kèm rau muống luộc xanh giòn.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 185. Miến mực lá xào cần tây & cà rốt

**Nguyên liệu:**

- Mực lá: 200 g — nguyên liệu chính.
- Miến dong: 180 g.
- Cần tây: 120 g.
- Cà rốt: 60 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Ngâm hoặc trụng miến dong theo hướng dẫn trên bao bì, để ráo; dùng nấu nước hoặc xào theo món.
3. Xào mực lá với cần tây, cà rốt rồi đảo đều cùng miến dong.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 8.3. Bạch tuộc

#### 186. Cơm bạch tuộc xào cần tây & tỏi

**Nguyên liệu:**

- Bạch tuộc: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cần tây: 150 g.
- Tỏi củ: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Chần sơ bạch tuộc với gừng, xào nhanh trên lửa lớn cùng cần tây.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

**Điểm chưa đủ trong nguồn:** Tên món hoặc bước nấu còn nhắc Gừng tươi nhưng chưa có định lượng cho món này.

#### 187. Cơm bạch tuộc hấp gừng & rau muống luộc

**Nguyên liệu:**

- Bạch tuộc: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Rau muống: 200 g.
- Gừng tươi: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Hấp cách thủy bạch tuộc với gừng; ăn kèm rau muống luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 188. Cơm bạch tuộc xào đậu bắp & cà chua

**Nguyên liệu:**

- Bạch tuộc: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Đậu bắp: 150 g.
- Cà chua: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xào giòn bạch tuộc cắt miếng cùng đậu bắp và cà chua.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 189. Cơm bạch tuộc rim tỏi & cải ngọt luộc

**Nguyên liệu:**

- Bạch tuộc: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải ngọt: 180 g.
- Tỏi củ: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Áp chảo bạch tuộc rim tỏi phi; luộc cải ngọt dọn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 190. Bún bạch tuộc xào giá đỗ & dưa leo

**Nguyên liệu:**

- Bạch tuộc: 200 g — nguyên liệu chính.
- Bún tươi: 350 g.
- Giá đỗ: 120 g.
- Dưa leo: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chần bún tươi nếu cần, để ráo; dùng cho món nước, món trộn hoặc món xào theo bước chế biến bên dưới.
3. Xào săn bạch tuộc, bày lên tô bún tươi cùng giá đỗ và dưa leo.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 8.4. Nghêu

#### 191. Cơm canh chua nghêu nấu cà chua & giá đỗ

**Nguyên liệu:**

- Nghêu: 250 g — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Cà chua: 2 quả.
- Giá đỗ: 120 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Luộc nghêu gỡ thịt, nấu canh chua cùng cà chua và giá đỗ.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 192. Cơm nghêu xào cần tây & tỏi

**Nguyên liệu:**

- Nghêu: 250 g — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Cần tây: 150 g.
- Tỏi củ: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Phi thơm tỏi, xào nhanh thịt nghêu cùng cần tây cắt khúc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 193. Cơm canh bầu nấu nghêu & rau muống xào

**Nguyên liệu:**

- Nghêu: 250 g — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Bầu xanh: 200 g.
- Rau muống: 180 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu canh bầu ngọt thanh với nước luộc nghêu; kèm rau muống xào.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 194. Cơm canh cải ngọt nấu nghêu & gừng

**Nguyên liệu:**

- Nghêu: 250 g — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Cải ngọt: 200 g.
- Gừng tươi: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu canh cải ngọt thanh mát với thịt nghêu và gừng sợi.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 195. Bún nghêu nấu cà chua & hành lá

**Nguyên liệu:**

- Nghêu: 250 g — nguyên liệu chính.
- Bún tươi: 360 g.
- Cà chua: 2 quả.
- Hành lá: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chần bún tươi nếu cần, để ráo; dùng cho món nước, món trộn hoặc món xào theo bước chế biến bên dưới.
3. Nấu nước dùng nghêu chua thanh với cà chua, ăn kèm bún tươi.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 8.5. Sò điệp

#### 196. Cơm sò điệp xào bông cải xanh & cà rốt

**Nguyên liệu:**

- Sò điệp: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bông cải xanh: 150 g.
- Cà rốt: 80 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Áp chảo sơ cồi sò điệp, xào nhanh cùng bông cải xanh và cà rốt.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 197. Cơm sò điệp áp chảo tỏi & cải thìa luộc

**Nguyên liệu:**

- Sò điệp: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải thìa: 180 g.
- Tỏi củ: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Áp chảo vàng hai mặt cồi sò điệp với tỏi; kèm cải thìa luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 198. Cơm canh cải thảo nấu sò điệp & hành lá

**Nguyên liệu:**

- Sò điệp: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải thảo: 200 g.
- Hành lá: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu canh cải thảo ngọt thanh cùng cồi sò điệp tươi.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 199. Cơm sò điệp xào đậu que

**Nguyên liệu:**

- Sò điệp: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Đậu que: 180 g.
- Tỏi củ: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xào chín đậu que rồi cho sò điệp vào đảo đều trên lửa lớn.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 200. Miến sò điệp nấu cải ngọt & gừng

**Nguyên liệu:**

- Sò điệp: 180 g — nguyên liệu chính.
- Miến dong: 180 g.
- Cải ngọt: 180 g.
- Gừng tươi: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Ngâm hoặc trụng miến dong theo hướng dẫn trên bao bì, để ráo; dùng nấu nước hoặc xào theo món.
3. Nấu nước dùng sò điệp với gừng, cải ngọt và miến dong.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

<a id="nhom-09"></a>

## 9. Nhóm Thịt vịt / Gia cầm

### 9.1. Thịt vịt làm sạch

#### 201. Cơm thịt vịt kho gừng & rau muống luộc

**Nguyên liệu:**

- Thịt vịt làm sạch: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Rau muống: 200 g.
- Gừng tươi: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Khử mùi vịt bằng gừng, kho săn với gừng sợi; kèm rau muống luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 202. Cơm gỏi vịt luộc bóp bắp cải & cà rốt

**Nguyên liệu:**

- Thịt vịt làm sạch: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bắp cải trắng: 160 g.
- Cà rốt: 60 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Luộc chín vịt xé phay, trộn gỏi bắp cải bào và cà rốt.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 203. Cơm thịt vịt rim tỏi & cải thìa luộc

**Nguyên liệu:**

- Thịt vịt làm sạch: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải thìa: 180 g.
- Tỏi củ: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Áp chảo vàng da vịt rồi om mềm với tỏi; kèm cải thìa luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 204. Cơm canh bí đao hầm thịt vịt

**Nguyên liệu:**

- Thịt vịt làm sạch: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bí đao: 200 g.
- Gừng tươi: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Ninh vịt với gừng lấy nước ngọt, thả bí đao vào nấu mềm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 205. Bún vịt nấu cải thảo & hành lá

**Nguyên liệu:**

- Thịt vịt làm sạch: 220 g — nguyên liệu chính.
- Bún tươi: 350 g.
- Cải thảo: 180 g.
- Hành lá: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chần bún tươi nếu cần, để ráo; dùng cho món nước, món trộn hoặc món xào theo bước chế biến bên dưới.
3. Nấu nước dùng vịt ngọt thanh cùng cải thảo và bún tươi.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 9.2. Ức vịt

#### 206. Cơm ức vịt áp chảo & bông cải xanh luộc

**Nguyên liệu:**

- Ức vịt: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bông cải xanh: 180 g.
- Tỏi củ: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Áp chảo ức vịt vàng giòn phần da; luộc bông cải xanh dọn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 207. Cơm ức vịt kho gừng & cải ngọt luộc

**Nguyên liệu:**

- Ức vịt: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải ngọt: 180 g.
- Gừng tươi: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Thái miếng ức vịt kho săn với gừng sợi; ăn kèm cải ngọt luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 208. Cơm ức vịt xào cần tây & tỏi

**Nguyên liệu:**

- Ức vịt: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cần tây: 150 g.
- Tỏi củ: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Thái mỏng ức vịt, xào nhanh trên lửa lớn cùng cần tây.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 209. Cơm ức vịt sốt cà chua & rau muống luộc

**Nguyên liệu:**

- Ức vịt: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cà chua: 2 quả.
- Rau muống: 180 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Áp chảo sơ ức vịt rồi om sốt cà chua; kèm rau muống luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 210. Bún ức vịt xào giá đỗ & dưa leo

**Nguyên liệu:**

- Ức vịt: 200 g — nguyên liệu chính.
- Bún tươi: 350 g.
- Giá đỗ: 120 g.
- Dưa leo: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chần bún tươi nếu cần, để ráo; dùng cho món nước, món trộn hoặc món xào theo bước chế biến bên dưới.
3. Xào săn ức vịt thái lát, bày lên tô bún tươi, giá đỗ và dưa leo.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 9.3. Đùi vịt

#### 211. Cơm đùi vịt kho gừng & cải thìa luộc

**Nguyên liệu:**

- Đùi vịt: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải thìa: 180 g.
- Gừng tươi: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Chặt đùi vịt miếng vừa ăn, kho đậm với gừng; kèm cải thìa luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 212. Cơm đùi vịt hầm bí đao & hành lá

**Nguyên liệu:**

- Đùi vịt: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bí đao: 200 g.
- Hành lá: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Ninh mềm đùi vịt cùng bí đao cắt khúc thanh mát.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 213. Cơm đùi vịt áp chảo tỏi & xà lách dưa leo

**Nguyên liệu:**

- Đùi vịt: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Xà lách: 100 g.
- Dưa leo: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Áp chảo đùi vịt vàng đều với tỏi; dọn kèm xà lách và dưa leo.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

**Điểm chưa đủ trong nguồn:** Tên món hoặc bước nấu còn nhắc Tỏi củ nhưng chưa có định lượng cho món này.

#### 214. Cơm đùi vịt luộc & gỏi bắp cải

**Nguyên liệu:**

- Đùi vịt: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bắp cải trắng: 180 g.
- Gừng tươi: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Luộc chín đùi vịt với gừng, chặt miếng; ăn kèm bắp cải trộn.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 215. Miến đùi vịt nấu cải thảo & hành lá

**Nguyên liệu:**

- Đùi vịt: 220 g — nguyên liệu chính.
- Miến dong: 180 g.
- Cải thảo: 180 g.
- Hành lá: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Ngâm hoặc trụng miến dong theo hướng dẫn trên bao bì, để ráo; dùng nấu nước hoặc xào theo món.
3. Ninh đùi vịt lấy nước dùng ngọt, nấu cùng cải thảo và miến dong.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 9.4. Thịt ngan

#### 216. Cơm thịt ngan kho gừng & rau muống luộc

**Nguyên liệu:**

- Thịt ngan: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Rau muống: 200 g.
- Gừng tươi: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Chặt thịt ngan miếng vừa ăn, kho săn với gừng; kèm rau muống luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 217. Cơm thịt ngan luộc & gỏi bắp cải cà rốt

**Nguyên liệu:**

- Thịt ngan: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bắp cải trắng: 160 g.
- Cà rốt: 60 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Luộc chín thịt ngan xé phay, bóp gỏi bắp cải và cà rốt.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 218. Cơm canh bí đao nấu thịt ngan

**Nguyên liệu:**

- Thịt ngan: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bí đao: 200 g.
- Gừng tươi: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Ninh thịt ngan với gừng lấy nước ngọt, thả bí đao vào nấu mềm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 219. Cơm thịt ngan xào đậu que & tỏi

**Nguyên liệu:**

- Thịt ngan: 220 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Đậu que: 160 g.
- Tỏi củ: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Lọc thịt ngan thái mỏng, xào nhanh cùng đậu que giòn ngọt.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 220. Bún thịt ngan nấu cải ngọt & hành lá

**Nguyên liệu:**

- Thịt ngan: 220 g — nguyên liệu chính.
- Bún tươi: 350 g.
- Cải ngọt: 180 g.
- Hành lá: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chần bún tươi nếu cần, để ráo; dùng cho món nước, món trộn hoặc món xào theo bước chế biến bên dưới.
3. Nấu nước dùng thịt ngan thanh ngọt cùng cải ngọt và bún tươi.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 9.5. Thịt chim cút

#### 221. Cơm chim cút rim tỏi & cải thìa luộc

**Nguyên liệu:**

- Thịt chim cút: 2 con — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải thìa: 180 g.
- Tỏi củ: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Chiên sơ 2 con chim cút rồi rim sệt với tỏi; kèm cải thìa luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 222. Cơm chim cút kho gừng & rau muống luộc

**Nguyên liệu:**

- Thịt chim cút: 2 con — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Rau muống: 200 g.
- Gừng tươi: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Chặt đôi chim cút kho săn với gừng sợi; ăn kèm rau muống luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 223. Cơm chim cút chiên giòn & xà lách dưa leo

**Nguyên liệu:**

- Thịt chim cút: 2 con — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Xà lách: 100 g.
- Dưa leo: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Rán vàng giòn chim cút ướp hành tỏi; dọn kèm xà lách và dưa leo.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

**Điểm chưa đủ trong nguồn:** Tên món hoặc bước nấu còn nhắc Tỏi củ nhưng chưa có định lượng cho món này. Bước nấu còn nhắc hành trong cụm hành tỏi nhưng chưa xác định loại hành và lượng dùng.

#### 224. Cơm canh bí đao hầm chim cút

**Nguyên liệu:**

- Thịt chim cút: 2 con — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Bí đao: 200 g.
- Hành lá: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Hầm mềm chim cút cùng bí đao cắt miếng.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 225. Cơm chim cút sốt cà chua & đậu bắp luộc

**Nguyên liệu:**

- Thịt chim cút: 2 con — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cà chua: 2 quả.
- Đậu bắp: 180 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Rán sơ chim cút rồi om sốt cà chua; luộc đậu bắp dọn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

<a id="nhom-10"></a>

## 10. Nhóm Chả / Nấm

Nhóm này giữ cách phân chia trong nguồn: hai loại chả và ba loại nấm. Đây là nhóm danh mục, không phải nhãn ăn chay.

### 10.1. Chả lụa heo

#### 226. Cơm chả lụa kho tiêu & cải ngọt luộc

**Nguyên liệu:**

- Chả lụa heo: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải ngọt: 180 g.
- Hành tím: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Cắt chả lụa miếng tam giác kho rim; luộc cải ngọt dọn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 227. Cơm canh khổ qua nấu chả lụa

**Nguyên liệu:**

- Chả lụa heo: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Khổ qua: 2 quả.
- Hành lá: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu sôi canh khổ qua cùng chả lụa cắt miếng.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 228. Cơm chả lụa sốt cà chua & rau muống luộc

**Nguyên liệu:**

- Chả lụa heo: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cà chua: 2 quả.
- Rau muống: 180 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Áp chảo sơ chả lụa rồi om sốt cà chua; ăn kèm rau muống luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 229. Cơm chả lụa xào đậu que & cà rốt

**Nguyên liệu:**

- Chả lụa heo: 200 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Đậu que: 150 g.
- Cà rốt: 80 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Thái sợi chả lụa, xào nhanh cùng đậu que và cà rốt giòn ngọt.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 230. Bánh mì chả lụa & dưa leo cà chua

**Nguyên liệu:**

- Chả lụa heo: 200 g — nguyên liệu chính.
- Bánh mì ổ: 2 ổ.
- Dưa leo: 1 quả.
- Cà chua: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị bánh mì; có thể làm nóng trước khi kẹp hoặc ăn kèm phần nhân.
3. Kẹp chả lụa thái lát cùng dưa leo, cà chua vào bánh mì giòn.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 10.2. Chả cá thác lác

#### 231. Cơm chả cá thác lác sốt cà chua & cải thìa luộc

**Nguyên liệu:**

- Chả cá thác lác: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cà chua: 2 quả.
- Cải thìa: 180 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Chiên vàng chả cá viên dẹt, om sốt cà chua; kèm cải thìa luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 232. Cơm canh khổ qua nhồi chả cá thác lác

**Nguyên liệu:**

- Chả cá thác lác: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Khổ qua: 2 quả.
- Hành lá: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nhồi chả cá thác lác vào khổ qua cắt khoanh, nấu chín ngọt nước.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 233. Cơm canh cải ngọt nấu chả cá thác lác

**Nguyên liệu:**

- Chả cá thác lác: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Cải ngọt: 200 g.
- Hành lá: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Viên chả cá thả vào nồi canh cải ngọt sôi chín tới.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 234. Cơm chả cá thác lác chiên & rau muống xào

**Nguyên liệu:**

- Chả cá thác lác: 180 g — nguyên liệu chính.
- Gạo tẻ: 220 g.
- Rau muống: 200 g.
- Tỏi củ: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Chiên vàng chả cá thác lác; dọn kèm rau muống xào tỏi.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 235. Bún chả cá thác lác nấu cà chua & cần tây

**Nguyên liệu:**

- Chả cá thác lác: 180 g — nguyên liệu chính.
- Bún tươi: 350 g.
- Cà chua: 2 quả.
- Cần tây: 120 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chần bún tươi nếu cần, để ráo; dùng cho món nước, món trộn hoặc món xào theo bước chế biến bên dưới.
3. Nấu nước dùng cà chua cần tây cùng chả cá viên ăn kèm bún.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 10.3. Nấm đùi gà

#### 236. Cơm nấm đùi gà kho tiêu & cải thìa luộc

**Nguyên liệu:**

- Nấm đùi gà: 220 g — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Cải thìa: 200 g.
- Hành tím: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Cắt nấm đùi gà miếng vừa ăn kho sệt; luộc cải thìa dọn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 237. Cơm nấm đùi gà xào bông cải xanh

**Nguyên liệu:**

- Nấm đùi gà: 220 g — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Bông cải xanh: 180 g.
- Tỏi củ: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Thái lát nấm đùi gà, xào nhanh trên lửa lớn cùng bông cải xanh.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 238. Cơm nấm đùi gà sốt cà chua & rau muống luộc

**Nguyên liệu:**

- Nấm đùi gà: 220 g — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Cà chua: 2 quả.
- Rau muống: 180 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Áp chảo nấm đùi gà vàng cạnh rồi om sốt cà chua; kèm rau muống luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 239. Cơm canh cải thảo nấu nấm đùi gà

**Nguyên liệu:**

- Nấm đùi gà: 220 g — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Cải thảo: 200 g.
- Gừng tươi: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu canh cải thảo ngọt thanh với nấm đùi gà thái lát.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 240. Bún xào nấm đùi gà, cải thảo & cà rốt

**Nguyên liệu:**

- Nấm đùi gà: 220 g — nguyên liệu chính.
- Bún tươi: 360 g.
- Cải thảo: 150 g.
- Cà rốt: 80 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chần bún tươi nếu cần, để ráo; dùng cho món nước, món trộn hoặc món xào theo bước chế biến bên dưới.
3. Xào chín nấm đùi gà với cải thảo, cà rốt rồi đảo đều cùng bún.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 10.4. Nấm rơm

#### 241. Cơm nấm rơm kho tiêu & rau muống luộc

**Nguyên liệu:**

- Nấm rơm: 220 g — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Rau muống: 200 g.
- Hành tím: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Cắt đôi nấm rơm kho đậm với hành tím; luộc rau muống dọn kèm.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 242. Cơm nấm rơm xào bông cải xanh & đậu que

**Nguyên liệu:**

- Nấm rơm: 220 g — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Bông cải xanh: 150 g.
- Đậu que: 100 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xào chín nấm rơm cùng bông cải xanh và đậu que giòn ngọt.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 243. Cơm canh bầu nấu nấm rơm & hành lá

**Nguyên liệu:**

- Nấm rơm: 220 g — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Bầu xanh: 220 g.
- Hành lá: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu canh bầu thanh mát với nấm rơm ngọt tự nhiên.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 244. Cơm nấm rơm xào khổ qua & tỏi

**Nguyên liệu:**

- Nấm rơm: 220 g — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Khổ qua: 2 quả.
- Tỏi củ: 10 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xào nhanh nấm rơm cắt đôi cùng khổ qua thái lát.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 245. Miến xào nấm rơm, giá đỗ & cải ngọt

**Nguyên liệu:**

- Nấm rơm: 220 g — nguyên liệu chính.
- Miến dong: 185 g.
- Giá đỗ: 120 g.
- Cải ngọt: 150 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Ngâm hoặc trụng miến dong theo hướng dẫn trên bao bì, để ráo; dùng nấu nước hoặc xào theo món.
3. Xào chín nấm rơm với giá đỗ và cải ngọt rồi đảo cùng miến dong.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

### 10.5. Nấm bào ngư

#### 246. Cơm nấm bào ngư xào cần tây & cà chua

**Nguyên liệu:**

- Nấm bào ngư: 220 g — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Cần tây: 150 g.
- Cà chua: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Xé sợi nấm bào ngư, xào nhanh trên lửa lớn cùng cần tây và cà chua.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 247. Cơm nấm bào ngư kho gừng & cải ngọt luộc

**Nguyên liệu:**

- Nấm bào ngư: 220 g — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Cải ngọt: 200 g.
- Gừng tươi: 15 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Kho săn nấm bào ngư với gừng sợi; ăn kèm cải ngọt luộc.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 248. Cơm canh cải thảo nấu nấm bào ngư

**Nguyên liệu:**

- Nấm bào ngư: 220 g — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Cải thảo: 200 g.
- Hành lá: 20 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Nấu canh cải thảo ngọt thanh cùng nấm bào ngư tươi.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 249. Cơm nấm bào ngư chiên giòn & xà lách dưa leo

**Nguyên liệu:**

- Nấm bào ngư: 220 g — nguyên liệu chính.
- Gạo tẻ: 230 g.
- Xà lách: 100 g.
- Dưa leo: 1 quả.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chuẩn bị phần cơm từ gạo tẻ theo định lượng của công thức; giữ riêng để ăn kèm hoặc chiên cơm theo bước chế biến bên dưới.
3. Áp chảo giòn nấm bào ngư; dọn kèm xà lách và dưa leo tươi.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

#### 250. Bún nấm bào ngư nấu cà chua & giá đỗ

**Nguyên liệu:**

- Nấm bào ngư: 220 g — nguyên liệu chính.
- Bún tươi: 360 g.
- Cà chua: 2 quả.
- Giá đỗ: 120 g.

**Cách nấu:**

1. Sơ chế nguyên liệu chính và các rau củ trong danh sách; chuẩn bị riêng phần ăn sống nếu có.
2. Chần bún tươi nếu cần, để ráo; dùng cho món nước, món trộn hoặc món xào theo bước chế biến bên dưới.
3. Nấu nước dùng nấm bào ngư với cà chua, dùng kèm bún và giá đỗ.
4. Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm, bún, miến hoặc bánh mì đã chuẩn bị.

<a id="tong-nguyen-lieu"></a>

## Tổng hợp tất cả nguyên liệu

**250 món dùng 75 nguyên liệu đã được định lượng**, gồm 50 nguyên liệu chính và 25 nguyên liệu dùng kèm (4 loại tinh bột, 21 loại rau củ/gia vị tươi).

“Số món dùng” là số công thức có nguyên liệu đó. “Tổng định lượng” là lượng cộng khi làm mỗi công thức đúng một lần theo bản gốc; chưa trừ tồn kho, chưa làm tròn gói mua, chưa cộng gia vị còn thiếu. Không cộng g với quả, bìa, hộp, cây, ổ hoặc con.

### A. 50 nguyên liệu chính theo 10 nhóm

#### A.1. Thịt heo

| STT | Nguyên liệu | Số món dùng | Tổng định lượng |
| --- | --- | ---: | ---: |
| 1 | Ba chỉ heo | 5 | 900 g |
| 2 | Sườn non heo | 5 | 1000 g |
| 3 | Thịt heo xay | 5 | 900 g |
| 4 | Thịt nạc vai | 5 | 900 g |
| 5 | Chân giò heo | 5 | 1000 g |

#### A.2. Thịt gà

| STT | Nguyên liệu | Số món dùng | Tổng định lượng |
| --- | --- | ---: | ---: |
| 6 | Ức gà phi lê | 5 | 1100 g |
| 7 | Đùi gà góc tư | 5 | 1100 g |
| 8 | Cánh gà | 5 | 1100 g |
| 9 | Lòng gà | 5 | 900 g |
| 10 | Thịt gà xay | 5 | 1000 g |

#### A.3. Thịt bò

| STT | Nguyên liệu | Số món dùng | Tổng định lượng |
| --- | --- | ---: | ---: |
| 11 | Thịt bò thăn | 5 | 900 g |
| 12 | Thịt bò bắp | 5 | 900 g |
| 13 | Sườn bò | 5 | 1000 g |
| 14 | Ba chỉ bò | 5 | 900 g |
| 15 | Thịt bò xay | 5 | 900 g |

#### A.4. Cá

| STT | Nguyên liệu | Số món dùng | Tổng định lượng |
| --- | --- | ---: | ---: |
| 16 | Cá lóc | 5 | 1000 g |
| 17 | Cá nục | 5 | 1100 g |
| 18 | Cá basa | 5 | 1100 g |
| 19 | Cá thu | 5 | 900 g |
| 20 | Cá diêu hồng | 5 | 1100 g |

#### A.5. Tôm

| STT | Nguyên liệu | Số món dùng | Tổng định lượng |
| --- | --- | ---: | ---: |
| 21 | Tôm sú | 5 | 900 g |
| 22 | Tôm thẻ | 5 | 900 g |
| 23 | Tôm khô | 5 | 250 g |
| 24 | Tôm tích | 5 | 1000 g |
| 25 | Tôm càng xanh | 5 | 1000 g |

#### A.6. Trứng

| STT | Nguyên liệu | Số món dùng | Tổng định lượng |
| --- | --- | ---: | ---: |
| 26 | Trứng gà | 5 | 15 quả |
| 27 | Trứng vịt | 5 | 15 quả |
| 28 | Trứng cút | 5 | 60 quả |
| 29 | Trứng vịt muối | 5 | 10 quả |
| 30 | Trứng vịt bắc thảo | 5 | 10 quả |

#### A.7. Đậu hũ

| STT | Nguyên liệu | Số món dùng | Tổng định lượng |
| --- | --- | ---: | ---: |
| 31 | Đậu hũ trắng | 5 | 15 bìa |
| 32 | Đậu hũ chiên | 5 | 15 bìa |
| 33 | Đậu hũ non | 5 | 10 hộp |
| 34 | Tàu hũ ky | 5 | 400 g |
| 35 | Đậu hũ trứng | 5 | 10 cây |

#### A.8. Hải sản khác

| STT | Nguyên liệu | Số món dùng | Tổng định lượng |
| --- | --- | ---: | ---: |
| 36 | Mực ống | 5 | 1000 g |
| 37 | Mực lá | 5 | 1000 g |
| 38 | Bạch tuộc | 5 | 1000 g |
| 39 | Nghêu | 5 | 1250 g |
| 40 | Sò điệp | 5 | 900 g |

#### A.9. Thịt vịt / Gia cầm

| STT | Nguyên liệu | Số món dùng | Tổng định lượng |
| --- | --- | ---: | ---: |
| 41 | Thịt vịt làm sạch | 5 | 1100 g |
| 42 | Ức vịt | 5 | 1000 g |
| 43 | Đùi vịt | 5 | 1100 g |
| 44 | Thịt ngan | 5 | 1100 g |
| 45 | Thịt chim cút | 5 | 10 con |

#### A.10. Chả / Nấm

| STT | Nguyên liệu | Số món dùng | Tổng định lượng |
| --- | --- | ---: | ---: |
| 46 | Chả lụa heo | 5 | 1000 g |
| 47 | Chả cá thác lác | 5 | 900 g |
| 48 | Nấm đùi gà | 5 | 1100 g |
| 49 | Nấm rơm | 5 | 1100 g |
| 50 | Nấm bào ngư | 5 | 1100 g |

### B. 25 nguyên liệu tinh bột, rau củ và gia vị tươi

#### B.1. Tinh bột

| STT | Nguyên liệu | Số món dùng | Tổng định lượng |
| --- | --- | ---: | ---: |
| 51 | Gạo tẻ | 210 | 46875 g |
| 52 | Bún tươi | 26 | 9150 g |
| 53 | Miến dong | 10 | 1815 g |
| 54 | Bánh mì ổ | 4 | 8 ổ |

#### B.2. Rau củ & Gia vị tươi

| STT | Nguyên liệu | Số món dùng | Tổng định lượng |
| --- | --- | ---: | ---: |
| 55 | Hành tím | 24 | 360 g |
| 56 | Tỏi củ | 41 | 485 g |
| 57 | Gừng tươi | 40 | 575 g |
| 58 | Hành lá | 41 | 765 g |
| 59 | Cà chua | 50 | 89 quả |
| 60 | Dưa leo | 24 | 25 quả |
| 61 | Rau muống | 40 | 7760 g |
| 62 | Cải thìa | 26 | 4750 g |
| 63 | Cải ngọt | 31 | 5750 g |
| 64 | Bông cải xanh | 16 | 2730 g |
| 65 | Đậu que | 23 | 3560 g |
| 66 | Đậu bắp | 11 | 1830 g |
| 67 | Cà rốt | 25 | 2040 g |
| 68 | Bắp cải trắng | 8 | 1440 g |
| 69 | Cải thảo | 22 | 4030 g |
| 70 | Bầu xanh | 7 | 1480 g |
| 71 | Bí đao | 12 | 2500 g |
| 72 | Khổ qua | 8 | 16 quả |
| 73 | Giá đỗ | 17 | 2170 g |
| 74 | Cần tây | 13 | 1820 g |
| 75 | Xà lách | 21 | 2160 g |




