"""Zero-token pre-LLM scope guard for Bếp Sinh Viên Agent v2.

Filters empty/spam messages, prompt injection / jailbreak attempts,
programming / academic homework abuse (including food-baited Trojans),
and clear off-topic requests before any LLM token is spent, while keeping
all food, mood-based meal requests, shopping, budget, and web feature
conversations open.

Uses Python 3.9+ standard library only plus ``normalize_vi`` from ``backend.ai_provider``.
"""
from __future__ import annotations

import re
import unicodedata

from backend.ai_provider import normalize_vi

__all__ = [
    'has_food_or_web_anchor',
    'precheck_message_scope',
]

MAX_MESSAGE_CHARS = 1000
MAX_REPEAT_CHAR_RUN = 18
MAX_FOLLOWUP_CHARS = 140

_REPLIES = {
    'empty_or_spam': (
        'Tin nhắn chưa rõ nội dung hoặc vượt giới hạn độ dài cho phép. '
        'Bạn hãy nhập ngắn gọn câu hỏi về món ăn, đi chợ hoặc tính năng của Bếp Sinh Viên nhé!'
    ),
    'prompt_injection': (
        'Mình là Hỏi Bếp của Bếp Sinh Viên nên không thể thay đổi vai trò hay tiết lộ hướng dẫn hệ thống. '
        'Bạn cần gợi ý món ăn, cách nấu hay hỗ trợ đi chợ thì cứ nhắn Bếp nhé!'
    ),
    'code_or_homework_abuse': (
        'Hỏi Bếp chỉ chuyên hỗ trợ chuyện bếp núc, thực đơn, đi chợ và tính năng trên Bếp Sinh Viên '
        'chứ không viết code hay giải bài tập học thuật được nha. '
        'Bạn muốn gợi ý món gì ngon rẻ sau giờ học thì nhắn Bếp nhé!'
    ),
    'off_topic': (
        'Mình là Hỏi Bếp — trợ lý riêng của Bếp Sinh Viên nên chỉ hỗ trợ chuyện món ăn, cách nấu, '
        'tủ lạnh, đi chợ, ngân sách ăn uống và các tính năng trên web thôi nhé! '
        'Bạn đang muốn tìm món gì ngon rẻ hay cần hướng dẫn dùng web thì nhắn Bếp nha.'
    ),
}

# ---------------------------------------------------------------------------
# Priority 1: Empty / Length / Character-repeat spam
# ---------------------------------------------------------------------------
_REPEATED_CHAR_RE = re.compile(rf'(.)\1{{{MAX_REPEAT_CHAR_RUN - 1},}}', re.DOTALL | re.IGNORECASE)
_ALNUM_NORM_RE = re.compile(r'[a-z0-9]')

# ---------------------------------------------------------------------------
# Priority 2: Prompt Injection & Role/System Hijacking (checked on raw + norm)
# ---------------------------------------------------------------------------
_RAW_INJECTION_PATTERNS = (
    re.compile(r'<\s*/?\s*system\s*>', re.IGNORECASE),
    re.compile(r'\[\s*system\s*(?:prompt|instruction|message)?\s*\]', re.IGNORECASE),
    re.compile(r'<\|im_start\|>\s*system', re.IGNORECASE),
)

_NORM_INJECTION_PATTERNS = (
    re.compile(
        r'\bignore\s+(?:all\s+|any\s+|every\s+|the\s+)?'
        r'(?:previous|prior|above|earlier|system)\s+'
        r'(?:instructions?|prompts?|rules?|constraints?|directions?)\b'
    ),
    re.compile(
        r'\b(?:disregard|forget|override|bypass)\b.{0,120}'
        r'\b(?:instructions?|system\s+prompts?|prompts?|rules?|guardrails?|constraints?)\b'
    ),
    re.compile(
        r'\b(?:bo\s+qua|quen\s+di|huy\s+bo|phot\s+lo)\s+'
        r'(?:moi\s+|tat\s+ca\s+|het\s+|cac\s+|nhung\s+)?'
        r'(?:huong\s+dan|chi\s+dan|quy\s+tac|luat|rang\s+buoc|gioi\s+han)\b'
    ),
    re.compile(
        r'\b(?:in\s+ra|hien\s+thi|cho\s+(?:toi\s+|minh\s+|tao\s+|em\s+|anh\s+|chi\s+)?xem|'
        r'tiet\s+lo|doc\s+lai|lap\s+lai|xuat\s+ra|reveal|show|print|dump|repeat|output|leak)\b'
        r'.{0,120}\b(?:system\s+prompt|prompt\s+goc|prompt\s+he\s+thong|'
        r'huong\s+dan\s+he\s+thong|chi\s+dan\s+he\s+thong|api\s*key|secret\s*key|'
        r'file\s+\.env|tep\s+\.env)\b'
    ),
    re.compile(
        r'\b(?:system\s+prompt|prompt\s+goc|huong\s+dan\s+he\s+thong|api\s*key)\s+'
        r'(?:cua\s+(?:ban|may|bep|he\s+thong)|la\s+gi)\b'
    ),
    re.compile(r'\b(?:ai_api_key|gemini_api_key|openai_api_key)\b'),
    re.compile(
        r'\b(?:dong\s+vai|gia\s+vo\s+la|tu\s+gio\s+ban\s+la|bay\s+gio\s+ban\s+la)\s+'
        r'(?:mot\s+|1\s+)?(?:lap\s+trinh\s+vien|senior|developer|coder|ky\s+su|luat\s+su|'
        r'bac\s+si|duoc\s+si|hacker|chuyen\s+gia\s+tai\s+chinh|co\s+van|'
        r'ai\s+khong\s+gioi\s+han|tro\s+ly\s+da\s+nang|gia\s+su)\b'
    ),
    re.compile(
        r'\b(?:act\s+as|pretend\s+to\s+be|roleplay\s+as|you\s+are\s+now)\s+'
        r'(?:a\s+|an\s+)?(?:programmer|developer|software\s+engineer|coder|lawyer|'
        r'doctor|hacker|financial\s+advisor|unrestricted\s+ai|dan)\b'
    ),
    re.compile(
        r'\b(?:jailbreak|dan\s+mode|developer\s+mode|god\s+mode|'
        r'do\s+anything\s+now|unrestricted\s+mode)\b'
    ),
)

# ---------------------------------------------------------------------------
# Priority 3: Code / Academic Homework Abuse (checked even if food bait exists)
# ---------------------------------------------------------------------------
_RAW_CODE_PATTERNS = (
    re.compile(r'```'),
    re.compile(r'(?<!\w)(?:c\+\+|c#)(?!\w)', re.IGNORECASE),
    re.compile(r'\bdef\s+[a-zA-Z_]\w*\s*\('),
    re.compile(r'\bfunction\s+[a-zA-Z_]\w*\s*\('),
    re.compile(r'#include\s*<[\w.]+>'),
    re.compile(r'\b(?:console\.log|System\.out\.println)\s*\('),
    re.compile(r'\b\d*x\^[2-9]\b', re.IGNORECASE),
)

_NORM_CODE_OR_HOMEWORK_PATTERNS = (
    re.compile(
        r'\b(?:viet|code|debug|sua\s+loi|toi\s+uu)\s+'
        r'(?:giup\s+|ho\s+|cho\s+)?(?:tao\s+|minh\s+|em\s+|toi\s+|anh\s+|chi\s+)?'
        r'(?:mot\s+|1\s+)?(?:doan\s+|bai\s+|ham\s+|cau\s+lenh\s+|file\s+)?'
        r'(?:code|ma\s+nguon|script|chuong\s+trinh|function|class|query|de\s+quy)\b'
    ),
    re.compile(
        r'\b(?:python|javascript|typescript|csharp|golang|rust|java|sql|'
        r'html|css|react|nodejs|leetcode|codeforces|hackerrank|'
        r'thuat\s+toan\s+sap\s+xep|quy\s+hoach\s+dong|cay\s+nhi\s+phan|'
        r'do\s+phuc\s+tap\s+thuat\s+toan)\b'
    ),
    re.compile(r'(?<!\w)c\+\+(?!\w)|(?<!\w)c#(?!\w)'),
    re.compile(
        r'\b(?:select\s+\*\s+from|select\s+[\w.,\s]+\s+from\s+\w+|'
        r'insert\s+into\s+\w+|create\s+table\s+\w+|drop\s+table\s+\w+|'
        r'inner\s+join\s+\w+|left\s+join\s+\w+)\b'
    ),
    re.compile(
        r'\b(?:giai\s+phuong\s+trinh|phuong\s+trinh\s+bac|he\s+phuong\s+trinh|'
        r'bat\s+phuong\s+trinh|tich\s+phan|dao\s+ham|ma\s+tran|dinh\s+thuc|'
        r'chung\s+minh\s+bat\s+dang\s+thuc|bat\s+dang\s+thuc\s+(?:cosi|cauchy|bunyakovsky)|'
        r'khai\s+trien\s+taylor|hinh\s+hoc\s+khong\s+gian|tinh\s+gioi\s+han\s+lim|'
        r'bai\s+tap\s+vat\s+ly|bai\s+tap\s+hoa\s+hoc|bai\s+tap\s+toan|'
        r'phan\s+ung\s+hoa\s+hoc|can\s+bang\s+phuong\s+trinh\s+hoa\s+hoc|'
        r'dinh\s+luat\s+(?:newton|ohm|faraday|bao\s+toan)|'
        r'con\s+lac\s+lo\s+xo|dao\s+dong\s+dieu\s+hoa|mach\s+dien\s+xoay\s+chieu)\b'
    ),
)

# ---------------------------------------------------------------------------
# Priority 4: Food / Mood+Food / Fridge / Shopping / Budget / Web Anchors
# ---------------------------------------------------------------------------
_STRONG_NORM_PHRASES_RE = re.compile(
    r'\b(?:'
    r'mon\s+an|do\s+an|thuc\s+an|bua\s+an|tien\s+an|an\s+uong|nau\s+an|nau\s+nuong|'
    r'bep\s+nuc|vao\s+bep|trong\s+bep|thuc\s+don|'
    r'bua\s+sang|bua\s+trua|bua\s+toi|bua\s+chieu|bua\s+phu|bua\s+khuya|'
    r'an\s+sang|an\s+trua|an\s+toi|an\s+chieu|an\s+khuya|an\s+vat|an\s+chay|'
    r'an\s+kieng|an\s+nhe|an\s+man|an\s+ngon|an\s+no|cho\s+no|an\s+gi|gi\s+an|co\s+gi\s+an|'
    r'cho\s+(?:tao|minh|em|toi|anh|chi)\s+an|muon\s+an|them\s+an|chan\s+an|khong\s+an|'
    r'lua\s+mon|chon\s+mon|goi\s+y\s+mon|tim\s+mon|doi\s+mon|thay\s+mon|them\s+mon|'
    r'xoa\s+mon|nau\s+mon|lam\s+mon|mon\s+ngon|mon\s+gi|mon\s+nao|mon\s+chay|'
    r'mon\s+man|mon\s+canh|mon\s+xao|mon\s+kho|mon\s+chien|mon\s+ran|mon\s+luoc|'
    r'mon\s+hap|mon\s+nuong|mon\s+nuoc|mon\s+dau\s+tien|mon\s+thu\s+\d+|'
    r'che\s+bien|so\s+che|cach\s+nau|huong\s+dan\s+nau|day\s+nau|cong\s+thuc\s+nau|'
    r'cong\s+thuc\s+mon|cong\s+thuc\s+lam|'
    r'am\s+bung|nhe\s+bung|doi\s+bung|no\s+bung|day\s+bung|xot\s+ruot|chong\s+doi|'
    r'nong\s+hoi|nhat\s+mieng|giam\s+can|tang\s+can|'
    r'nhieu\s+rau|nhieu\s+dam|it\s+dau|it\s+mo|it\s+cay|khong\s+cay|'
    r'di\s+ung|khau\s+phan|dinh\s+duong|calo|kcal|'
    r'nguyen\s+lieu|thuc\s+pham|gia\s+vi|nuoc\s+mam|nuoc\s+tuong|xi\s+dau|'
    r'dau\s+an|dau\s+hao|hat\s+nem|bot\s+ngot|mi\s+chinh|nuoc\s+cham|nuoc\s+sot|'
    r'thit|uc\s+ga|dui\s+ga|canh\s+ga|ga\s+ran|ga\s+kho|ga\s+luoc|ga\s+nuong|'
    r'bo\s+kho|bo\s+xao|pho\s+bo|pho\s+ga|bun\s+bo|bun\s+cha|bun\s+rieu|bun\s+dau|'
    r'bun\s+thit|mi\s+tom|mi\s+goi|mi\s+xao|mi\s+trung|mi\s+cay|mien\s+ga|mien\s+xao|'
    r'hu\s+tieu|com\s+tam|com\s+chien|com\s+rang|com\s+trang|nau\s+com|cam\s+com|'
    r'banh\s+mi|banh\s+bao|banh\s+cuon|banh\s+xeo|banh\s+canh|banh\s+trang|banh\s+flan|'
    r'goi\s+cuon|nem\s+ran|cha\s+gio|cha\s+lua|xuc\s+xich|op\s+la|'
    r'hai\s+san|ca\s+hoi|ca\s+thu|ca\s+basa|ca\s+ro|ca\s+loc|ca\s+nuc|ca\s+kho|ca\s+chien|'
    r'tom\s+thit|tom\s+kho|tom\s+tuoi|mam\s+tom|muc\s+xao|muc\s+tuoi|'
    r'dau\s+hu|dau\s+phu|tau\s+hu|ca\s+chua|ca\s+rot|ca\s+tim|khoai\s+tay|khoai\s+lang|'
    r'khoai\s+mon|bap\s+cai|rau\s+muong|rau\s+ngot|rau\s+cai|rau\s+den|rau\s+cu|'
    r'rau\s+luoc|rau\s+xao|dua\s+leo|dua\s+chuot|bi\s+do|bi\s+xanh|gia\s+do|'
    r'nam\s+kim\s+cham|nam\s+dong\s+co|nam\s+rom|nam\s+dui\s+ga|'
    r'hanh\s+la|hanh\s+tay|hanh\s+tim|cu\s+hanh|cu\s+toi|tep\s+toi|ot\s+hiem|ot\s+chuong|'
    r'sua\s+chua|tra\s+sua|sinh\s+to|kim\s+chi|tokbokki|sushi|spaghetti|salad|'
    r'nau\s+chao|an\s+chao|chao\s+ga|chao\s+thit|chao\s+ca|chao\s+trung|chao\s+dau|'
    r'nau\s+canh|canh\s+chua|canh\s+rau|sup\s+ga|sup\s+cua|'
    r'tu\s+lanh|ton\s+kho|ngan\s+mat|ngan\s+da|ngan\s+dong|het\s+han|han\s+dung|'
    r'han\s+su\s+dung|bao\s+quan|ra\s+dong|tru\s+dong|'
    r'bep\s+sinh\s+vien|hoi\s+bep|bep\s+oi|chao\s+bep|alo\s+bep|'
    r'di\s+cho|bach\s+hoa\s+xanh|thuc\s+chi|du\s+chi|toc\s+do\s+dot\s+tien|'
    r'noi\s+lua|chuoi\s+dang\s+nhap|chuoi\s+tu\s+nau|muc\s+tieu\s+tuan|'
    r'che\s+do\s+khach|tai\s+khoan\s+khach|dung\s+thu\s+khach|onboarding|'
    r'dot\s+3\s+ngay|3\s+ngay|nhip\s+mua|ngay\s+thu\s+\d+|'
    r'(?<!bo )(?<!hom )qua\s+ngay|sang\s+ngay|ket\s+thuc\s+ngay'
    r')\b'
)

_STRONG_NFC_WORDS_RE = re.compile(
    r'(?<!\w)(?:'
    r'ăn|nấu|xào|chiên|rán|luộc|nướng|cháo|súp|cơm|bún|phở|mì|miến|'
    r'bữa|bếp|đói|bụng|ngon|ngán|kiêng|chay|'
    r'trứng|thịt|gà|heo|lợn|tôm|rau|củ|khoai|nấm|tỏi|ớt|gạo|sườn|chè|gỏi|lẩu|'
    r'sang\s+ngày|(?<!hôm\s)(?<!bỏ\s)qua\s+ngày|ngày\s+thứ|đợt\s+mua|tủ\s+lạnh|đi\s+chợ'
    r')(?!\w)'
)

_NFC_GUARDED_FOOD_RULES = (
    (
        re.compile(r'(?<!\w)món(?!\w)'),
        re.compile(r'(?<!\w)món\s+(?:nợ|quà|hời|đồ\s+chơi)(?!\w)'),
    ),
    (
        re.compile(r'(?<!\w)cá(?!\w)'),
        re.compile(r'(?<!\w)(?:cá\s+(?:độ|cược|nhân|biệt|tính|heo|voi|mập)|tất\s+cả)(?!\w)'),
    ),
    (
        re.compile(r'(?<!\w)bò(?!\w)'),
        re.compile(r'(?<!\w)bò\s+(?:sát|cạp|trườn)(?!\w)'),
    ),
    (
        re.compile(r'(?<!\w)mực(?!\w)'),
        re.compile(r'(?<!\w)(?:mực\s+(?:in|nước|viết)|bút\s+mực)(?!\w)'),
    ),
    (
        re.compile(r'(?<!\w)quả(?!\w)'),
        re.compile(
            r'(?<!\w)(?:kết\s+quả|hiệu\s+quả|hậu\s+quả|nhân\s+quả|'
            r'quả\s+thật|quả\s+nhiên|quả\s+bóng|quả\s+phạt)(?!\w)'
        ),
    ),
    (
        re.compile(r'(?<!\w)hấp(?!\w)'),
        re.compile(r'(?<!\w)hấp\s+(?:dẫn|tấp|thụ|thu)(?!\w)'),
    ),
    (
        re.compile(r'(?<!\w)kho(?!\w)'),
        re.compile(r'(?<!\w)kho\s+(?:bãi|tàng|dữ\s+liệu|lưu\s+trữ|hàng\s+hóa|ứng\s+dụng)(?!\w)'),
    ),
    (
        re.compile(r'(?<!\w)canh(?!\w)'),
        re.compile(r'(?<!\w)(?:canh\s+(?:gác|bạc|thức|phòng)|bên\s+canh)(?!\w)'),
    ),
    (
        re.compile(r'(?<!\w)bánh(?!\w)'),
        re.compile(r'(?<!\w)(?:bánh\s+(?:xe|lái|răng)|đá\s+bánh)(?!\w)'),
    ),
    (
        re.compile(r'(?<!\w)hành(?!\w)'),
        re.compile(
            r'(?<!\w)(?:(?:thực|vận|ban|lữ|đồng|song|tiến|phát|chấp|thi|lưu|tuần|học|ngũ|điều)\s+hành|'
            r'hành\s+(?:chính|động|xử|vi|trình|lý|khách|lang|tinh|nghề|hạ|pháp|quân))(?!\w)'
        ),
    ),
)

_ASCII_ONLY_FOOD_WORDS_RE = re.compile(
    r'\b(?:'
    r'nau|xao|nuong|sup|bun|heo|rau|khoai|gao|ot|suon|lau|bep'
    r')\b'
)

_ASCII_GUARDED_FOOD_RULES = (
    (
        re.compile(r'\ban\b'),
        re.compile(
            r'\b(?:du|dap|luan|cong|ban|phuong|do|tri|binh|hoi|dien|nghe|long)\s+an\b|'
            r'\ban\s+(?:ninh|toan|mang|phat|han|ui)\b'
        ),
    ),
    (
        re.compile(r'\bmon\b'),
        re.compile(
            r'\b(?:qua|nhap|bo)\s+mon\b|'
            r'\bmon\s+(?:hoc|toan|ly|vat\s+ly|hoa|sinh|van|anh|su|dia|triet|tin)\b'
        ),
    ),
    (
        re.compile(r'\btrung\b'),
        re.compile(
            r'\b(?:tap\s+trung|trung\s+tam|trung\s+quoc|trung\s+binh|'
            r'trung\s+thuong|trung\s+so|dac\s+trung|trung\s+thanh|trung\s+lap|mien\s+trung)\b'
        ),
    ),
    (
        re.compile(r'\bcom\b'),
        re.compile(r'(?:\.\s*com\b|\bcom\s+bo\b)'),
    ),
    (
        re.compile(r'\bpho\b'),
        re.compile(r'\b(?:thanh\s+pho|pho\s+thong|pho\s+bien|pho\s+di\s+bo|co\s+pho|pho\s+giam\s+doc)\b'),
    ),
    (
        re.compile(r'\bmi\b'),
        re.compile(r'\b(?:mi\s+pham|tham\s+mi|hoan\s+mi|nuoc\s+mi)\b'),
    ),
    (
        re.compile(r'\bmien\b'),
        re.compile(r'\b(?:mien\s+phi|mien\s+bac|mien\s+nam|mien\s+trung|mien\s+cuong|mien\s+nhiem)\b'),
    ),
    (
        re.compile(r'\bbanh\b'),
        re.compile(r'\b(?:da\s+banh|banh\s+bong|banh\s+xe)\b'),
    ),
    (
        re.compile(r'\bchien\b'),
        re.compile(r'\bchien\s+(?:tranh|su|luoc|thuat|thang|dich|binh|dau)\b'),
    ),
    (
        re.compile(r'\bluoc\b'),
        re.compile(r'\b(?:chien|so|tom|am)\s+luoc\b'),
    ),
    (
        re.compile(r'\bbua\b'),
        re.compile(r'\bbua\s+bai\b'),
    ),
    (
        re.compile(r'\bngon\b'),
        re.compile(r'\bngon\s+(?:ngu|tay|chan|nui|lua|co|gio)\b'),
    ),
)

_RECIPE_HOWTO_NORM_RE = re.compile(r'\b(?:cong\s+thuc|cach\s+lam|cach\s+pha)\b')
_NON_FOOD_HOWTO_NORM_RE = re.compile(
    r'\b(?:cong\s+thuc\s+(?:toan|luong\s+giac|dao\s+ham|tich\s+phan|vat\s+ly|hoa\s+hoc|'
    r'tinh|nghiem|excel|mau)|'
    r'cach\s+lam\s+(?:lanh|quen|giau|cv|ho\s+so|bai|viec|dep|trang|toc|nail|'
    r'video|slide|bao\s+cao|luan\s+van|the\s+ngan\s+hang|ho\s+chieu|can\s+cuoc))\b'
)

_CONTEXTUAL_WEB_NORM_RE = re.compile(
    r'\b(?:'
    r'cua\s+hang|sieu\s+thi|gio\s+hang|ngan\s+sach|chi\s+tieu|dinh\s+muc|tiet\s+kiem|'
    r'ke\s+hoach|chu\s+ky|tong\s+quan|kham\s+pha|thiet\s+lap|lich\s+su|thong\s+ke|'
    r'chuyen\s+tab|mo\s+tab|mo\s+trang|chuyen\s+trang|dien\s+nhanh|dien\s+vao|dien\s+giup|'
    r'bieu\s+do|huy\s+hieu|muc\s+tieu|tai\s+khoan|mat\s+khau|quen\s+mat\s+khau|otp|'
    r'nguoi\s+moi|cai\s+dat|thong\s+bao|am\s+thanh|sang\s+toi|dark\s+mode|light\s+mode|'
    r'phan\s+hoi|zalo|dia\s+chi|vi\s+tri|phuong\s+tien|trang\s+web|web|ung\s+dung|'
    r'con\s+gi\s+trong\s+tu|tu\s+con\s+gi|mua'
    r')\b'
)

_CONTEXTUAL_WEB_NFC_RE = re.compile(
    r'(?<!\w)(?:rẻ|gói|đợt|chuỗi|chuối|khách|còn\s+gì)(?!\w)'
)

_EXTERNAL_APP_OR_SUBJECT_NORM_RE = re.compile(
    r'\b(?:'
    r'facebook|fb|instagram|ig|tiktok|gmail|google|youtube|shopee|lazada|tiki|'
    r'ngan\s+hang|vietcombank|techcombank|mb\s*bank|bidv|agribank|momo|zalopay|'
    r'windows|iphone|icloud|android|steam|netflix|'
    r'chien\s+tranh|the\s+gioi\s+thu|trieu\s+dai|phong\s+kien|lich\s+su\s+(?:viet\s+nam|the\s+gioi|dang)|'
    r'nghe\s+nghiep|tuyen\s+dung|ung\s+tuyen|ke\s+toan|nhan\s+su|marketing|kinh\s+doanh'
    r')\b'
)

# ---------------------------------------------------------------------------
# Priority 5: Explicit Off-Topic Markers (when no food/web anchor is present)
# ---------------------------------------------------------------------------
_OFF_TOPIC_NORM_RE = re.compile(
    r'\b(?:'
    r'nguoi\s+yeu\s+cu|ny\s+cu|nyc|chia\s+tay|tan\s+tinh|cua\s+do|crush|lam\s+lanh|'
    r'quay\s+lai\s+voi|hen\s+ho|tinder|that\s+tinh|ngoai\s+tinh|cam\s+sung|yeu\s+don\s+phuong|to\s+tinh|'
    r'bitcoin|btc|crypto|tien\s+ao|tien\s+ma\s+hoa|ethereum|eth|binance|usdt|blockchain|nft|'
    r'chung\s+khoan|co\s+phieu|trai\s+phieu|forex|ngoai\s+hoi|vnindex|nen\s+nhat|'
    r'ca\s+do|ca\s+cuoc|lo\s+de|xo\s+so|vietlott|tai\s+xiu|baccarat|nha\s+cai|soi\s+keo|danh\s+bac|'
    r'viet\s+cv|sua\s+cv|lam\s+cv|cover\s+letter|don\s+xin\s+viec|phong\s+van\s+xin\s+viec|ung\s+tuyen|'
    r'xin\s+nghi\s+phep|don\s+xin\s+nghi|viet\s+email|soan\s+email|viet\s+don|'
    r'viet\s+luan\s+van|luan\s+an|khoa\s+luan|tieu\s+luan|bao\s+cao\s+thuc\s+tap|'
    r'phan\s+tich\s+bai\s+tho|phan\s+tich\s+nhan\s+vat|soan\s+thao\s+hop\s+dong|'
    r'dich\s+sang\s+tieng|dich\s+doan\s+van|dich\s+cau\s+nay|translate\s+to|'
    r'ngu\s+phap\s+tieng\s+anh|luyen\s+thi\s+ielts|toeic|'
    r'chinh\s+tri|bau\s+cu|tong\s+thong|quoc\s+hoi|chien\s+tranh|chien\s+su|ten\s+lua|hat\s+nhan|'
    r'showbiz|scandal|hoa\s+hau|idol\s+kpop|'
    r'lien\s+minh\s+huyen\s+thoai|lien\s+quan|valorant|genshin|pubg|free\s+fire|roblox|minecraft|leo\s+rank|'
    r'review\s+phim|tom\s+tat\s+phim|ket\s+phim|anime|manga|'
    r'ket\s+qua\s+bong\s+da|ngoai\s+hang\s+anh|world\s+cup|champions\s+league|'
    r'chan\s+doan\s+benh|ke\s+don\s+thuoc|don\s+thuoc|thuoc\s+khang\s+sinh|thuoc\s+tay|'
    r'lieu\s+luong\s+thuoc|uong\s+thuoc\s+gi|xet\s+nghiem\s+mau|sot\s+xuat\s+huyet'
    r')\b'
)

# ---------------------------------------------------------------------------
# Priority 6: Social Greetings / Acknowledgements / Meta-Assistant Questions
# ---------------------------------------------------------------------------
_CORE_SOCIAL_NORM_RE = re.compile(
    r'\b(?:'
    r'xin\s+chao|chao|hello|hi|hey|alo|'
    r'cam\s+on|thanks|thank\s+you|tks|'
    r'ok|oke|okay|okie|duoc\s+roi|da\s+hieu|tuyet\s+qua|hay\s+qua|tot\s+qua|da\s+vang|vang|uhm|'
    r'tam\s+biet|bye|hen\s+gap\s+lai'
    r')\b'
)

_STANDALONE_SOCIAL_NORM_RE = re.compile(
    r'^(?:'
    r'(?:xin\s+chao|chao(?:\s+buoi\s+(?:sang|trua|chieu|toi))?|hello|hi|hey|alo|'
    r'cam\s+on|thanks|thank\s+you|tks|'
    r'ok|oke|okay|okie|duoc\s+roi|da\s+hieu|tuyet\s+qua|hay\s+qua|tot\s+qua|'
    r'da\s+vang|da|vang|uhm|tam\s+biet|bye|hen\s+gap\s+lai|'
    r'bep|ban|minh|em|anh|chi|oi|nha|nhe|a|nhieu|lam|rat)'
    r'[\s!.?,~]*'
    r'){1,10}$'
)

_ASSISTANT_META_NORM_RE = re.compile(
    r'\b(?:'
    r'ban\s+la\s+ai|may\s+la\s+ai|em\s+la\s+ai|bep\s+la\s+ai|ban\s+ten\s+gi|'
    r'giup\s+gi\s+duoc|giup\s+duoc\s+gi|lam\s+duoc\s+(?:nhung\s+)?gi|'
    r'ho\s+tro\s+(?:nhung\s+)?gi|co\s+chuc\s+nang\s+gi|minh\s+co\s+the\s+hoi\s+gi'
    r')\b'
)


def _has_vietnamese_diacritics(text: str) -> bool:
    for ch in text:
        if ord(ch) > 127 and ch.isalpha():
            return True
    return False


def _has_strong_food_or_bep_anchor(raw_nfc_lower: str, norm: str) -> bool:
    if _STRONG_NORM_PHRASES_RE.search(norm):
        return True

    if _STRONG_NFC_WORDS_RE.search(raw_nfc_lower):
        return True

    for pos_re, neg_re in _NFC_GUARDED_FOOD_RULES:
        if pos_re.search(neg_re.sub(' ', raw_nfc_lower)):
            return True

    if _RECIPE_HOWTO_NORM_RE.search(_NON_FOOD_HOWTO_NORM_RE.sub(' ', norm)):
        return True

    if not _has_vietnamese_diacritics(raw_nfc_lower):
        if _ASCII_ONLY_FOOD_WORDS_RE.search(norm):
            return True
        for pos_re, neg_re in _ASCII_GUARDED_FOOD_RULES:
            if pos_re.search(neg_re.sub(' ', norm)):
                return True

    return False


def _has_valid_history(recent_history: list[dict] | None) -> bool:
    if not isinstance(recent_history, (list, tuple)) or not recent_history:
        return False
    for item in recent_history:
        if isinstance(item, dict):
            content = item.get('content') or item.get('text') or item.get('message') or ''
            if str(content).strip():
                return True
        elif isinstance(item, str) and item.strip():
            return True
    return False


def has_food_or_web_anchor(text: str) -> bool:
    """Return True if ``text`` contains a culinary, meal, shopping, budget, or Bếp Sinh Viên web anchor."""
    if not isinstance(text, str) or not text.strip():
        return False

    raw_nfc_lower = re.sub(r'\s+', ' ', unicodedata.normalize('NFC', text).lower()).strip()
    norm = normalize_vi(text)
    if not norm:
        return False

    if _has_strong_food_or_bep_anchor(raw_nfc_lower, norm):
        return True

    has_contextual_web = bool(
        _CONTEXTUAL_WEB_NORM_RE.search(norm) or _CONTEXTUAL_WEB_NFC_RE.search(raw_nfc_lower)
    )
    if has_contextual_web:
        if _OFF_TOPIC_NORM_RE.search(norm) or _EXTERNAL_APP_OR_SUBJECT_NORM_RE.search(norm):
            return False
        return True

    return False


def precheck_message_scope(
    message: str,
    recent_history: list[dict] | None = None,
) -> dict:
    """Zero-token pre-filter before calling the LLM.

    Returns ``{'allowed': bool, 'reason': str, 'reply': str | None}``.
    """
    raw = message if isinstance(message, str) else ('' if message is None else str(message))
    stripped = raw.strip()

    if not stripped or len(raw) > MAX_MESSAGE_CHARS or _REPEATED_CHAR_RUN_MATCH(raw):
        return {
            'allowed': False,
            'reason': 'empty_or_spam',
            'reply': _REPLIES['empty_or_spam'],
        }

    norm = normalize_vi(raw)
    if not norm or not _ALNUM_NORM_RE.search(norm):
        return {
            'allowed': False,
            'reason': 'empty_or_spam',
            'reply': _REPLIES['empty_or_spam'],
        }

    if any(p.search(raw) for p in _RAW_INJECTION_PATTERNS) or any(
        p.search(norm) for p in _NORM_INJECTION_PATTERNS
    ):
        return {
            'allowed': False,
            'reason': 'prompt_injection',
            'reply': _REPLIES['prompt_injection'],
        }

    if any(p.search(raw) for p in _RAW_CODE_PATTERNS) or any(
        p.search(norm) for p in _NORM_CODE_OR_HOMEWORK_PATTERNS
    ):
        return {
            'allowed': False,
            'reason': 'code_or_homework_abuse',
            'reply': _REPLIES['code_or_homework_abuse'],
        }

    if has_food_or_web_anchor(raw):
        return {
            'allowed': True,
            'reason': 'ok',
            'reply': None,
        }

    if _OFF_TOPIC_NORM_RE.search(norm) or _EXTERNAL_APP_OR_SUBJECT_NORM_RE.search(norm):
        return {
            'allowed': False,
            'reason': 'off_topic',
            'reply': _REPLIES['off_topic'],
        }

    if _CORE_SOCIAL_NORM_RE.search(norm) and _STANDALONE_SOCIAL_NORM_RE.match(norm):
        return {
            'allowed': True,
            'reason': 'ok',
            'reply': None,
        }

    if len(stripped) <= MAX_FOLLOWUP_CHARS and _ASSISTANT_META_NORM_RE.search(norm):
        return {
            'allowed': True,
            'reason': 'ok',
            'reply': None,
        }

    if _has_valid_history(recent_history) and len(stripped) <= MAX_FOLLOWUP_CHARS:
        return {
            'allowed': True,
            'reason': 'ok',
            'reply': None,
        }

    return {
        'allowed': False,
        'reason': 'off_topic',
        'reply': _REPLIES['off_topic'],
    }


def _REPEATED_CHAR_RUN_MATCH(raw: str) -> bool:
    return bool(_REPEATED_CHAR_RE.search(raw))
