"""Sale quantities and immutable retail metadata at the inventory boundary."""
import json

from backend.quantities import checked, convert_quantity, parse_quantity, QuantityError


SALE_FIELDS = ('saleMode', 'priceBaseQtyExact', 'priceBase', 'minQtyExact',
               'stepQtyExact', 'stockUnitSizeExact')


def sale_metadata(line):
    return {key: line[key] for key in SALE_FIELDS if key in line}


def metadata_json(line):
    return json.dumps(sale_metadata(line), ensure_ascii=False, sort_keys=True)


def read_metadata(value):
    raw = json.loads(value or '{}')
    if not isinstance(raw, dict) or set(raw) - set(SALE_FIELDS):
        raise QuantityError('Thông tin quy cách bán đã lưu không hợp lệ.')
    return raw


def stock_quantity(line, ingredient, value=None):
    """Return exact recipe/stock units, including demo gram-per-fruit weights."""
    value = line['boughtQtyExact'] if value is None else value
    if line.get('saleMode') == 'weight':
        sold = parse_quantity(value, internal=True)
        size = _stock_unit_size(line, ingredient)
        return checked(sold / size, internal=True)
    return convert_quantity(value, line['unit'], ingredient['unit'])


def sale_quantity(line, ingredient, value):
    if line.get('saleMode') == 'weight':
        size = _stock_unit_size(line, ingredient)
        return checked(parse_quantity(value, internal=True) * size, internal=True)
    return convert_quantity(value, ingredient['unit'], line['unit'])


def _stock_unit_size(line, ingredient):
    size = line.get('stockUnitSizeExact')
    if size is None:
        if line['unit'] != ingredient['unit']:
            raise QuantityError('Thiếu khối lượng quy đổi từ hàng bán cân sang đơn vị kho.')
        size = '1'
    return parse_quantity(size, positive=True, internal=True)


def validate_retail_quantity(line, value):
    """A zero removes a proposed line; every positive retail line meets its minimum."""
    q = parse_quantity(value, internal=True)
    mode = line.get('saleMode', 'package')
    if not q or mode == 'package':
        return q
    minimum = parse_quantity(line.get('minQtyExact', '50' if mode == 'weight' else '1'), positive=True, internal=True)
    step = parse_quantity(line.get('stepQtyExact', '1'), positive=True, internal=True)
    if q < minimum or ((q - minimum) / step).denominator != 1:
        raise QuantityError('Lượng mua phải từ ' + str(minimum) + ' ' + line['unit'] + ', tăng từng ' + str(step) + ' ' + line['unit'] + '.')
    return q
