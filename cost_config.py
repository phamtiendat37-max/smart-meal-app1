"""Centralized cost, travel, and preservation parameters for store selection.

Chỉnh sửa trực tiếp các hằng số và bảng hệ số trong file này để tinh chỉnh
hành vi chọn cửa hàng mà không cần sửa thuật toán trong backend/store_solver.py:
  1. Tham số di chuyển & ràng buộc: CIRCUITY_FACTOR, VOT_PER_HOUR,
     V_VEHICLE, C_FUEL, V_WALK, D_COMFORT, BETA_EFFORT,
     MAX_LEG_WALK, MAX_TOTAL_WALK, MAX_HOME_RADIUS_VEHICLE.
  2. Hệ số khấu hao khi CÓ tủ lạnh (Mục 3A): FRIDGE_LAMBDA_BY_GROUP
     (và ghi đè từng nguyên liệu theo ID ở INGREDIENT_LAMBDA_OVERRIDES).
  3. Hệ số phạt lãng phí khi KHÔNG có tủ lạnh (Mục 3B): NO_FRIDGE_WASTE_BY_GROUP
     (và ghi đè từng nguyên liệu theo ID ở INGREDIENT_WASTE_OVERRIDES).
  4. Ràng buộc cứng gói tươi sống quá lớn (Mục 3): MAX_FRESH_PACK_RATIO,
     FRESH_PRESERVATION_GROUPS, FRESH_PACK_LIMIT_ONLY_WITHOUT_FRIDGE,
     OVERSIZED_FRESH_STRICT.

Policy whole-trip-1 so tiền hàng thực trả + chi phí đi lại, rồi ít cửa hàng,
ít nguyên liệu chia nguồn, phần dư chuẩn hóa và cuối cùng số gói. Các hệ số
bảo quản làm trọng số phần dư (lượng mua - nhu cầu) / nhu cầu khi phá hòa;
không giảm tiền hàng trong ràng buộc ngân sách. GAMMA_BUNDLE/effective_cost
được giữ cho tương thích, không còn dùng để chấm giỏ của policy này.
"""
from fractions import Fraction

# ---------------------------------------------------------------------------
# 1. Tham số hàm chi phí di chuyển T(d, mode) và ràng buộc khoảng cách
# ---------------------------------------------------------------------------
CIRCUITY_FACTOR = 1.25          # Hệ số quy đổi đường chim bay -> đường đi ước tính (alpha)
VOT_PER_HOUR = 40000.0          # Giá trị thời gian (VNĐ/giờ)
V_VEHICLE = 25.0                # Tốc độ phương tiện cá nhân (km/h)
C_FUEL = 600.0                  # Chi phí nhiên liệu (VNĐ/km)
V_WALK = 4.5                    # Tốc độ đi bộ trung bình (km/h)
D_COMFORT = 0.5                 # Ngưỡng đi bộ thoải mái không gây mệt mỏi (km)
BETA_EFFORT = 15000.0           # Hệ số phạt thể lực khi đi bộ vượt D_COMFORT (VNĐ/km^2)
GAMMA_BUNDLE = 1.5              # Tương thích policy cũ; whole-trip-1 không dùng k^gamma.

# Giới hạn khoảng cách cứng (tính theo khoảng cách ĐÃ NHÂN CIRCUITY_FACTOR = 1.25, chỉ tính đường đi)
MAX_LEG_WALK = 1.5              # Đi bộ: tối đa 1.5 km mỗi chặng
MAX_TOTAL_WALK = 3.0            # Đi bộ: tối đa 3.0 km tổng quãng đường đi (không tính đường về)
MAX_HOME_RADIUS_VEHICLE = 5.0   # Có phương tiện: tối đa 5.0 km bán kính quanh nhà

# ---------------------------------------------------------------------------
# 2. Phân nhóm bảo quản cho nguyên liệu
# ---------------------------------------------------------------------------
# Ánh xạ mặc định từ cột `food_group` trong bảng SQLite `ingredients`.
FOOD_GROUP_TO_PRESERVATION = {
    'beef': 'meat',
    'chicken': 'meat',
    'pork': 'meat',
    'fish': 'seafood_fish',
    'seafood': 'seafood_fish',
    'shrimp': 'seafood_fish',
    'tofu': 'tofu_bread',
    'egg': 'egg',
    'vegetable': 'leafy_veg',
    'other': 'hard_produce',
}

# Ghi đè nhóm bảo quản theo ID nguyên liệu trong `var/application.sqlite3`
# (dùng để tách đúng các món trong `other`, `vegetable`, `shrimp` theo đặc tính bảo quản thực tế).
INGREDIENT_GROUP_OVERRIDES = {
    # Đồ khô & lương thực (để lâu cả có lẫn không có tủ lạnh)
    1: 'dry_staple',    # Gạo
    32: 'dry_staple',   # Mộc nhĩ
    65: 'dry_staple',   # Tôm khô (trong DB food_group='shrimp')
    70: 'dry_staple',   # Đậu phộng
    75: 'dry_staple',   # Me chua
    81: 'dry_staple',   # Rong biển khô

    # Gia vị củ khô (tỏi, hành tím, gừng, hành tây, ớt, sả)
    16: 'aromatics_dry',  # Hành tím
    21: 'aromatics_dry',  # Ớt
    22: 'aromatics_dry',  # Tỏi
    26: 'aromatics_dry',  # Gừng
    29: 'aromatics_dry',  # Sả băm
    38: 'aromatics_dry',  # Hành tây

    # Đồ ăn nhanh hỏng trong ngày
    6: 'tofu_bread',    # Bánh mì

    # Rau gia vị định lượng nhỏ (bán gói 100g-300g, công thức dùng 3g-20g)
    12: 'fresh_herbs',  # Hành lá
    35: 'fresh_herbs',  # Hành
    42: 'fresh_herbs',  # Cần tây
    50: 'fresh_herbs',  # Hẹ tươi
    67: 'fresh_herbs',  # Ngò gai
    76: 'fresh_herbs',  # Ngò om

    # Nấm tươi (nhanh hỏng như rau lá)
    62: 'leafy_veg',    # Nấm rơm/bào ngư

    # Củ/quả cứng (đang nằm ở food_group='vegetable' nhưng bảo quản tốt hơn rau lá)
    48: 'hard_produce',  # Bắp cải trắng
    51: 'hard_produce',  # Bông cải xanh (súp lơ)
    55: 'hard_produce',  # Mướp hương
    60: 'hard_produce',  # Đậu bắp
    61: 'hard_produce',  # Cải thảo
    68: 'hard_produce',  # Bí đao
    69: 'hard_produce',  # Bí đỏ
}

# ---------------------------------------------------------------------------
# 3. Hệ số khấu hao lambda (CÓ tủ lạnh) & hệ số phạt lãng phí w_waste (KHÔNG tủ lạnh)
# ---------------------------------------------------------------------------
# Mode CÓ tủ lạnh (hasFridge = True):
#   C_eff(i) = u_i * q_need + lambda_i * (u_i * delta_q),  lambda_i trong [0, 1].
#   lambda càng nhỏ -> phần dư lưu kho tái sử dụng càng tốt.
# whole-trip-1 dùng lambda * delta_q / q_need làm tiêu chí phá hòa phần dư.
FRIDGE_LAMBDA_BY_GROUP = {
    'seafood_fish': 0.50,   # Cá & hải sản tươi
    'meat': 0.40,           # Thịt heo, bò, gà
    'tofu_bread': 0.60,     # Đậu hũ, bánh mì
    'leafy_veg': 0.55,      # Rau lá & nấm tươi
    'fresh_herbs': 0.50,    # Rau gia vị (hành lá, ngò, hẹ, cần tây)
    'hard_produce': 0.35,   # Củ quả cứng (cà chua, dưa leo, bí, bắp cải, su su...)
    'egg': 0.15,            # Trứng
    'aromatics_dry': 0.20,  # Gia vị củ khô (hành tím, tỏi, gừng, hành tây, ớt, sả)
    'dry_staple': 0.10,     # Gạo & đồ khô (mộc nhĩ, tôm khô, đậu phộng, rong biển...)
}
DEFAULT_FRIDGE_LAMBDA = 0.40

# Ghi đè lambda cho từng ID nguyên liệu cụ thể nếu muốn tinh chỉnh riêng (ví dụ {5: 0.30}).
INGREDIENT_LAMBDA_OVERRIDES = {}

# Mode KHÔNG có tủ lạnh (hasFridge = False):
#   C_eff(i) = P_pack_total + w_waste * (u_i * delta_q),  w_waste >= 0.
#   w_waste càng lớn -> phạt càng nặng phần mua dư không thể bảo quản.
# whole-trip-1 dùng w_waste * delta_q / q_need làm tiêu chí phá hòa phần dư.
NO_FRIDGE_WASTE_BY_GROUP = {
    'seafood_fish': 1.20,   # Cá & hải sản tươi (nhanh ươn nhất)
    'meat': 1.00,           # Thịt tươi
    'tofu_bread': 0.90,     # Đậu hũ, bánh mì
    'leafy_veg': 0.85,      # Rau lá & nấm tươi
    'fresh_herbs': 0.70,    # Rau gia vị tươi
    'hard_produce': 0.50,   # Củ quả cứng
    'egg': 0.25,            # Trứng (để nhiệt độ phòng nhiều ngày)
    'aromatics_dry': 0.20,  # Gia vị củ khô
    'dry_staple': 0.05,     # Gạo & đồ khô (gần như không lãng phí)
}
DEFAULT_NO_FRIDGE_WASTE = 0.60

# Ghi đè w_waste cho từng ID nguyên liệu cụ thể nếu muốn tinh chỉnh riêng (ví dụ {10: 1.10}).
INGREDIENT_WASTE_OVERRIDES = {}

# ---------------------------------------------------------------------------
# 4. Ràng buộc cứng gói tươi sống quá lớn (q_pack / q_need > MAX_FRESH_PACK_RATIO)
# ---------------------------------------------------------------------------
MAX_FRESH_PACK_RATIO = Fraction(5, 2)  # 2.5

# Các nhóm bảo quản được xem là "tươi sống" khi áp ngưỡng MAX_FRESH_PACK_RATIO.
FRESH_PRESERVATION_GROUPS = frozenset({
    'seafood_fish',
    'meat',
    'tofu_bread',
    'leafy_veg',
})

# False: áp dụng ràng buộc cứng gói tươi sống > 2.5x cho CẢ 2 chế độ (có và không có tủ lạnh).
# Đổi sang True nếu chỉ muốn áp dụng khi không có tủ lạnh (hasFridge=False).
FRESH_PACK_LIMIT_ONLY_WITHOUT_FRIDGE = False

# True: chặn cứng (đánh dấu gói quá lớn là không khả dụng; nếu mọi cửa hàng đều vượt ngưỡng
# thì bộ tìm tránh món đó hoặc báo OVERSIZED_FRESH_PACK).
# False: chỉ loại gói > 2.5x nếu có ít nhất 1 cửa hàng khác bán gói <= 2.5x.
OVERSIZED_FRESH_STRICT = True


def preservation_group(ingredient_id, food_group='other', *, preservation=None):
    """Trả về tên nhóm bảo quản của một nguyên liệu."""
    if preservation in FRIDGE_LAMBDA_BY_GROUP:
        return preservation
    try:
        key = int(ingredient_id)
    except (TypeError, ValueError):
        key = None
    if key in INGREDIENT_GROUP_OVERRIDES:
        return INGREDIENT_GROUP_OVERRIDES[key]
    return FOOD_GROUP_TO_PRESERVATION.get(str(food_group or 'other'), 'hard_produce')


def fridge_lambda(ingredient_id, food_group='other', *, preservation=None):
    """Hệ số khấu hao lambda_i trong [0, 1] ở chế độ có tủ lạnh."""
    try:
        key = int(ingredient_id)
    except (TypeError, ValueError):
        key = None
    if key in INGREDIENT_LAMBDA_OVERRIDES:
        return float(INGREDIENT_LAMBDA_OVERRIDES[key])
    group = preservation_group(ingredient_id, food_group, preservation=preservation)
    return float(FRIDGE_LAMBDA_BY_GROUP.get(group, DEFAULT_FRIDGE_LAMBDA))


def no_fridge_waste_weight(ingredient_id, food_group='other', *, preservation=None):
    """Hệ số phạt lãng phí w_waste >= 0 ở chế độ không có tủ lạnh."""
    try:
        key = int(ingredient_id)
    except (TypeError, ValueError):
        key = None
    if key in INGREDIENT_WASTE_OVERRIDES:
        return float(INGREDIENT_WASTE_OVERRIDES[key])
    group = preservation_group(ingredient_id, food_group, preservation=preservation)
    return float(NO_FRIDGE_WASTE_BY_GROUP.get(group, DEFAULT_NO_FRIDGE_WASTE))


def is_oversized_fresh_offer(ingredient_id, food_group, q_need, pack_qty, has_fridge=True, *, preservation=None):
    """Kiểm tra gói hàng có vi phạm ràng buộc cứng gói tươi sống quá lớn hay không.

    Trả về True khi gói bị đánh dấu không khả dụng (q_pack / q_need > 2.5).
    """
    if FRESH_PACK_LIMIT_ONLY_WITHOUT_FRIDGE and has_fridge:
        return False
    group = preservation_group(ingredient_id, food_group, preservation=preservation)
    if group not in FRESH_PRESERVATION_GROUPS:
        return False
    if q_need is None or q_need <= 0 or pack_qty is None or pack_qty <= 0:
        return False
    return pack_qty > q_need * MAX_FRESH_PACK_RATIO


def effective_cost(ingredient_id, food_group, q_need, q_pack_total, total_price, has_fridge=True, *, preservation=None):
    """Chi phí hiệu dụng của policy cũ, giữ cho các caller tương thích.

    Bộ chọn whole-trip-1 không dùng hàm này để xếp hạng giỏ.

    - delta_q = max(0, q_pack_total - q_need)  (tổng lượng mua - tổng lượng cần dùng)
    - u_i = total_price / q_pack_total
    - Có tủ lạnh:     C_eff = u_i * q_need + lambda_i * (u_i * delta_q)
    - Không tủ lạnh:  C_eff = total_price + w_waste * (u_i * delta_q)
    """
    if q_pack_total is None or q_pack_total <= 0 or total_price <= 0:
        return float(total_price or 0.0)
    need = float(q_need)
    bought = float(q_pack_total)
    price = float(total_price)
    delta_q = max(0.0, bought - need)
    unit_price = price / bought
    if has_fridge:
        lam = fridge_lambda(ingredient_id, food_group, preservation=preservation)
        used = min(need, bought)
        return unit_price * used + lam * (unit_price * delta_q)
    waste = no_fridge_waste_weight(ingredient_id, food_group, preservation=preservation)
    return price + waste * (unit_price * delta_q)
