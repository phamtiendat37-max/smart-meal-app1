"""Canonical rational quantities shared by inventory writers and solvers.

SQLite REAL remains a compatibility mirror. The exact text is authoritative
only when both representations agree; a legacy NULL starts at str(REAL).
"""
from decimal import Decimal, InvalidOperation
from fractions import Fraction
import math
import re

MAX_TEXT = 128
MAX_EXPONENT = 1000
MAX_BITS = 4096


class QuantityError(ValueError):
    code = 'QUANTITY_INVALID'


class PrecisionMismatch(QuantityError):
    code = 'INVENTORY_PRECISION_MISMATCH'


class ResourceLimit(QuantityError):
    code = 'RESOURCE_LIMIT'


class Cancelled(Exception):
    pass


def checked(value, *, internal=False):
    if value.numerator.bit_length() > MAX_BITS or value.denominator.bit_length() > MAX_BITS:
        error = ResourceLimit if internal else QuantityError
        raise error('Lượng nguyên liệu vượt giới hạn biểu diễn chính xác.')
    return value


def parse_quantity(value, *, allow_fraction=True, positive=False,
                   nonnegative=True, internal=False):
    """Parse without constructing Fraction directly from a binary float."""
    if isinstance(value, bool) or value is None:
        raise QuantityError('Lượng nguyên liệu phải là số hữu hạn.')
    if isinstance(value, Fraction):
        result = checked(value, internal=internal)
    elif isinstance(value, (str, int, float, Decimal)):
        text = str(value).strip()
        if not text or (not internal and len(text) > MAX_TEXT):
            raise QuantityError('Lượng nguyên liệu để trống hoặc vượt giới hạn ký tự.')
        if '/' in text:
            if not allow_fraction or not re.fullmatch(r'[+-]?\d+/[1-9]\d*', text):
                raise QuantityError('Lượng nguyên liệu không đúng định dạng số.')
            # Limit integer parsing before constructing possibly huge numbers.
            pieces = text.lstrip('+-').split('/')
            if any(len(p.lstrip('+')) > 1234 for p in pieces):
                raise (ResourceLimit if internal else QuantityError)('Lượng nguyên liệu vượt giới hạn biểu diễn chính xác.')
            result = checked(Fraction(text), internal=internal)
        else:
            try:
                decimal = Decimal(text)
            except (InvalidOperation, ValueError):
                raise QuantityError('Lượng nguyên liệu không đúng định dạng thập phân.') from None
            if not decimal.is_finite():
                raise QuantityError('Lượng nguyên liệu phải là số hữu hạn.')
            if not -MAX_EXPONENT <= decimal.as_tuple().exponent <= MAX_EXPONENT:
                raise QuantityError('Số mũ của lượng nguyên liệu vượt giới hạn cho phép.')
            result = checked(Fraction(decimal), internal=internal)
    else:
        raise QuantityError('Kiểu dữ liệu lượng nguyên liệu không hợp lệ.')
    if (positive and result <= 0) or (nonnegative and result < 0):
        raise QuantityError('Lượng nguyên liệu phải lớn hơn 0.' if positive else 'Lượng nguyên liệu không được âm.')
    return result


def canonical(value):
    q = parse_quantity(value, internal=True)
    return str(q.numerator) if q.denominator == 1 else str(q.numerator) + '/' + str(q.denominator)


def mirror(value):
    q = parse_quantity(value, internal=True)
    try:
        result = float(q)
    except (ValueError, OverflowError):
        raise QuantityError('Lượng nguyên liệu quá lớn hoặc quá nhỏ để lưu tương thích.') from None
    if not math.isfinite(result) or (q > 0 and result <= 0):
        raise QuantityError('Lượng nguyên liệu quá lớn hoặc quá nhỏ để lưu tương thích.')
    return result


def exact_lot(qty, qty_exact=None):
    """Read a legacy/current pair; never silently repair inconsistent data."""
    try:
        legacy = parse_quantity(qty)
        legacy_mirror = mirror(legacy)
        if qty_exact is None:
            return legacy
        q = parse_quantity(qty_exact, internal=True)
        if mirror(q) != legacy_mirror:
            raise PrecisionMismatch('Lượng kho chính xác không khớp dữ liệu tương thích; cần đối chiếu lại.')
        return q
    except PrecisionMismatch:
        raise
    except (QuantityError, ValueError, TypeError):
        raise PrecisionMismatch('Lượng kho không hợp lệ; cần đối chiếu lại dữ liệu.') from None


def read_lot(lot):
    qty = lot.get('qty', lot.get('quantity'))
    exact = lot.get('qtyExact', lot.get('quantity_exact'))
    return exact_lot(qty, exact)


def lot_pair(value):
    q = parse_quantity(value, internal=True)
    return mirror(q), canonical(q)


def set_lot(lot, value):
    qty, exact = lot_pair(value)
    lot['qty'] = qty
    lot['qtyExact'] = exact
    return lot


def convert_quantity(value, source_unit, target_unit):
    q = parse_quantity(value, internal=True)
    source = str(source_unit).strip().lower()
    target = str(target_unit).strip().lower()
    if source == target and source:
        return q
    scales = {'g': ('mass', 1), 'kg': ('mass', 1000),
              'ml': ('volume', 1), 'l': ('volume', 1000)}
    if source not in scales or target not in scales or scales[source][0] != scales[target][0]:
        raise QuantityError('Hai đơn vị chưa có quy đổi tương thích trong danh mục.')
    return checked(q * scales[source][1] / scales[target][1], internal=True)
