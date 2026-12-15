"""AI provider configuration, Gemini/OpenAI HTTP adapters, and Vietnamese fallback responder.

Uses Python 3.9+ standard library only.
"""
from __future__ import annotations

import json
import os
import re
import unicodedata
import urllib.error
import urllib.parse
import urllib.request

MAX_RESPONSE_BYTES = 2 * 1024 * 1024

_PLACEHOLDER_KEYS = frozenset({'your_api_key_here', 'changeme'})
_DEFAULT_MODELS = {
    'gemini': 'gemini-3.5-flash-lite',
    'openai': 'gpt-4o-mini',
}
_DEFAULT_BASE_URLS = {
    'gemini': 'https://generativelanguage.googleapis.com/v1beta',
    'openai': 'https://api.openai.com/v1',
}
_VERTEX_EXPRESS_BASE_URL = 'https://aiplatform.googleapis.com/v1/publishers/google'
_GEMINI_FALLBACK_MODELS = (
    'gemini-2.5-flash',
    'gemini-2.5-flash-lite',
    'gemini-3.5-flash-lite',
    'gemini-3.5-flash',
    'gemini-3.6-flash',
    'gemini-2.0-flash',
)
_TAB_LABELS = {
    'overview': 'Tổng quan',
    'explore': 'Khám phá món ăn',
    'setup': 'Thiết lập kế hoạch',
    'menu': 'Thực đơn hôm nay',
    'shopping': 'Đi chợ & Cửa hàng',
    'fridge': 'Tủ lạnh tồn kho',
    'budget': 'Quản lý ngân sách',
    'history': 'Lịch sử & Thống kê',
}
_CODE_FENCE_RE = re.compile(r'```(?:[a-zA-Z0-9_-]+)?\s*([\s\S]*?)```')


def redact_secret(text: str, api_key: str = '') -> str:
    """Replace any raw or URL-encoded occurrence of api_key with [REDACTED]."""
    message = str(text or '')
    secret = str(api_key or '').strip()
    if not secret:
        return message
    message = message.replace(secret, '[REDACTED]')
    encoded = urllib.parse.quote(secret, safe='')
    if encoded and encoded != secret:
        message = message.replace(encoded, '[REDACTED]')
    return message


class AIProviderError(RuntimeError):
    """Error raised by AI configuration or LLM transport with automatic key redaction."""

    def __init__(self, message: str = '', *, api_key: str = ''):
        super().__init__(redact_secret(message, api_key))


def _env_str(env, name: str, default: str = '') -> str:
    value = env.get(name, default)
    if value is None:
        return default
    return str(value).strip()


def _bounded_int(env, name: str, default: int, minimum: int, maximum: int) -> int:
    raw = env.get(name, None)
    if raw is None or isinstance(raw, bool):
        return default
    try:
        parsed = int(str(raw).strip())
    except (TypeError, ValueError):
        return default
    return parsed if minimum <= parsed <= maximum else default


def _valid_http_url(url: str) -> bool:
    if not url or any(ch.isspace() for ch in url):
        return False
    try:
        parsed = urllib.parse.urlsplit(url)
    except ValueError:
        return False
    return parsed.scheme.lower() in ('http', 'https') and bool(parsed.netloc)


def read_ai_config(environ=None) -> dict:
    """Read and validate AI provider settings from an environment mapping."""
    env = environ if environ is not None else os.environ

    raw_provider = _env_str(env, 'AI_PROVIDER', 'gemini').lower()
    provider = raw_provider if raw_provider in ('gemini', 'openai') else 'gemini'

    api_key = _env_str(env, 'AI_API_KEY', '')
    configured = bool(api_key and api_key.lower() not in _PLACEHOLDER_KEYS)

    model = _env_str(env, 'AI_MODEL', '') or _DEFAULT_MODELS[provider]

    default_base_url = _DEFAULT_BASE_URLS[provider]
    raw_base_url = _env_str(env, 'AI_BASE_URL', '')
    if raw_base_url and _valid_http_url(raw_base_url):
        base_url = raw_base_url.rstrip('/')
    else:
        base_url = default_base_url

    turns_limit = _bounded_int(env, 'AGENT_FREE_TURNS', 20, 1, 1000)
    free_qa_limit = _bounded_int(env, 'AGENT_FREE_QA_LIMIT', 30, 1, 1000)
    timeout = _bounded_int(env, 'AI_TIMEOUT_SECONDS', 25, 3, 60)

    return {
        'configured': configured,
        'provider': provider,
        'apiKey': api_key,
        'model': model,
        'baseUrl': base_url,
        'turnsLimit': turns_limit,
        'freeQaLimit': free_qa_limit,
        'timeout': timeout,
    }


def _reject_nonfinite(_constant: str):
    raise ValueError('Non-finite JSON constant is not allowed.')


def _iter_balanced_json_objects(text: str):
    start = text.find('{')
    while start != -1:
        depth = 0
        in_string = False
        escaped = False
        for idx in range(start, len(text)):
            ch = text[idx]
            if in_string:
                if escaped:
                    escaped = False
                elif ch == '\\':
                    escaped = True
                elif ch == '"':
                    in_string = False
            else:
                if ch == '"':
                    in_string = True
                elif ch == '{':
                    depth += 1
                elif ch == '}':
                    depth -= 1
                    if depth == 0:
                        yield text[start:idx + 1]
                        break
        start = text.find('{', start + 1)


def _try_parse_json_dict(candidate: str):
    snippet = candidate.strip()
    if not snippet:
        return None
    try:
        parsed = json.loads(snippet, parse_constant=_reject_nonfinite)
    except (ValueError, TypeError, RecursionError):
        return None
    return parsed if isinstance(parsed, dict) else None


def extract_json_object(raw_text: str) -> dict:
    """Extract and parse a JSON object from raw LLM text or markdown code fences."""
    if not isinstance(raw_text, str) or not raw_text.strip():
        raise AIProviderError('Phản hồi từ AI không đúng định dạng JSON.')

    candidates = [match.group(1) for match in _CODE_FENCE_RE.finditer(raw_text)]
    candidates.append(raw_text)

    for candidate in candidates:
        direct = _try_parse_json_dict(candidate)
        if direct is not None:
            return direct
        for block in _iter_balanced_json_objects(candidate):
            parsed = _try_parse_json_dict(block)
            if parsed is not None:
                return parsed

    raise AIProviderError('Phản hồi từ AI không đúng định dạng JSON.')


class _SafeRedirectHandler(urllib.request.HTTPRedirectHandler):
    """Allow HTTP redirects only to http:// or https:// targets."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        target = str(newurl or '').strip()
        if not _valid_http_url(target):
            raise AIProviderError('Chuyển hướng HTTP không hợp lệ hoặc không an toàn.')
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def _read_response_bytes(response, max_bytes: int = MAX_RESPONSE_BYTES) -> bytes:
    try:
        data = response.read(max_bytes + 1)
    except TypeError:
        data = response.read()
    if isinstance(data, str):
        data = data.encode('utf-8')
    if not isinstance(data, (bytes, bytearray)) or len(data) > max_bytes:
        raise AIProviderError('Phản hồi từ nhà cung cấp AI vượt giới hạn dung lượng.')
    return bytes(data)


def call_llm(
    config: dict,
    system_prompt: str,
    messages: list[dict],
    *,
    temperature: float = 0.35,
    max_output_tokens: int = 900,
    opener=None,
) -> dict:
    """Call Gemini or OpenAI-compatible chat endpoint and normalize {reply, actions}."""
    if not isinstance(config, dict) or not config.get('configured'):
        raise AIProviderError('Chưa cấu hình AI_API_KEY trong .env.')

    api_key = str(config.get('apiKey') or '').strip()
    if not api_key or api_key.lower() in _PLACEHOLDER_KEYS:
        raise AIProviderError('Chưa cấu hình AI_API_KEY trong .env.')

    provider = str(config.get('provider') or 'gemini').strip().lower()
    if provider not in ('gemini', 'openai'):
        provider = 'gemini'

    base_url = str(config.get('baseUrl') or _DEFAULT_BASE_URLS[provider]).strip().rstrip('/')
    if not _valid_http_url(base_url):
        raise AIProviderError('Địa chỉ AI_BASE_URL không hợp lệ.', api_key=api_key)

    model = str(config.get('model') or _DEFAULT_MODELS[provider]).strip()
    timeout = config.get('timeout', 25)
    if type(timeout) is not int or not 3 <= timeout <= 60:
        timeout = 25

    try:
        temp_value = float(temperature)
    except (TypeError, ValueError):
        temp_value = 0.35
    temp_value = max(0.0, min(2.0, temp_value))

    try:
        max_tokens_value = int(max_output_tokens)
    except (TypeError, ValueError):
        max_tokens_value = 900
    max_tokens_value = max(64, min(8192, max_tokens_value))

    prompt_text = str(system_prompt or '')
    filtered_messages = [
        m for m in (messages or [])
        if isinstance(m, dict) and str(m.get('content', '')).strip()
    ]

    if provider == 'openai':
        endpoint = f'{base_url}/chat/completions'
        headers = {
            'Content-Type': 'application/json',
            'Authorization': f'Bearer {api_key}',
            'User-Agent': 'BepSinhVien/1.0',
        }
        body = {
            'model': model,
            'messages': [{'role': 'system', 'content': prompt_text}] + [
                {
                    'role': 'assistant' if m.get('role') == 'assistant' else 'user',
                    'content': str(m.get('content', '')),
                }
                for m in filtered_messages
            ],
            'response_format': {'type': 'json_object'},
            'temperature': temp_value,
            'max_tokens': max_tokens_value,
        }
    else:
        gemini_contents: list[dict] = []
        for m in filtered_messages:
            g_role = 'model' if m.get('role') == 'assistant' else 'user'
            g_text = str(m.get('content', ''))
            if not gemini_contents and g_role == 'model':
                continue
            if gemini_contents and gemini_contents[-1]['role'] == g_role:
                gemini_contents[-1]['parts'][0]['text'] += f'\n{g_text}'
            else:
                gemini_contents.append({'role': g_role, 'parts': [{'text': g_text}]})
        if not gemini_contents:
            gemini_contents.append({'role': 'user', 'parts': [{'text': 'Xin chào'}]})

        quoted_model = urllib.parse.quote(model, safe='')
        endpoint = f'{base_url}/models/{quoted_model}:generateContent'
        headers = {
            'Content-Type': 'application/json',
            'x-goog-api-key': api_key,
        }
        body = {
            'systemInstruction': {'parts': [{'text': prompt_text}]},
            'contents': gemini_contents,
            'generationConfig': {
                'responseMimeType': 'application/json',
                'temperature': temp_value,
                'maxOutputTokens': max_tokens_value,
            },
        }

    request_bytes = json.dumps(body, ensure_ascii=False, allow_nan=False).encode('utf-8')
    active_opener = opener if opener is not None else urllib.request.build_opener(_SafeRedirectHandler())

    def _send(target_url: str) -> bytes:
        req = urllib.request.Request(target_url, data=request_bytes, headers=headers, method='POST')
        resp = active_opener.open(req, timeout=timeout)
        if hasattr(resp, '__enter__'):
            with resp as stream:
                return _read_response_bytes(stream)
        try:
            return _read_response_bytes(resp)
        finally:
            if hasattr(resp, 'close'):
                resp.close()

    try:
        if provider == 'gemini' and opener is None:
            if api_key.startswith('AQ.') and base_url == _DEFAULT_BASE_URLS['gemini']:
                candidate_bases = [_VERTEX_EXPRESS_BASE_URL, base_url]
            else:
                candidate_bases = [base_url]
            candidate_models = [model] + [m for m in _GEMINI_FALLBACK_MODELS if m != model]
            if candidate_bases[0] == _VERTEX_EXPRESS_BASE_URL and model == 'gemini-3.5-flash-lite':
                candidate_models = ['gemini-2.5-flash', 'gemini-2.5-flash-lite'] + [
                    m for m in candidate_models if m not in ('gemini-2.5-flash', 'gemini-2.5-flash-lite')
                ]
            attempts = [
                (b_url, c_model)
                for b_url in candidate_bases
                for c_model in candidate_models
            ]
            raw_bytes = None
            for idx, (cand_base, cand_model) in enumerate(attempts):
                cand_quoted = urllib.parse.quote(cand_model, safe='')
                cand_url = f'{cand_base}/models/{cand_quoted}:generateContent'
                is_last = idx == len(attempts) - 1
                has_other_base = any(b != cand_base for b, _ in attempts[idx + 1:])
                try:
                    raw_bytes = _send(cand_url)
                    break
                except urllib.error.HTTPError as cand_exc:
                    retryable = cand_exc.code in (404, 429, 500, 502, 503, 504) or (
                        has_other_base and cand_exc.code in (400, 401, 403)
                    )
                    if is_last or not retryable:
                        raise
                    try:
                        cand_exc.close()
                    except Exception:
                        pass
                except (TimeoutError, OSError) as cand_timeout_exc:
                    is_read_timeout = isinstance(cand_timeout_exc, TimeoutError) or (
                        'timed out' in str(cand_timeout_exc).lower()
                    )
                    if is_last or not is_read_timeout:
                        raise
                except urllib.error.URLError as cand_url_exc:
                    reason = cand_url_exc.reason
                    is_url_timeout = isinstance(reason, TimeoutError) or (
                        'timed out' in str(reason).lower()
                    )
                    if is_last or not is_url_timeout:
                        raise
        else:
            raw_bytes = _send(endpoint)
    except AIProviderError as exc:
        raise AIProviderError(str(exc), api_key=api_key) from None
    except urllib.error.HTTPError as exc:
        err_snippet = ''
        try:
            err_raw = exc.read(4096)
            if isinstance(err_raw, (bytes, bytearray)):
                err_snippet = err_raw.decode('utf-8', errors='replace').strip()
        except Exception:
            err_snippet = ''
        finally:
            try:
                exc.close()
            except Exception:
                pass
        detail = f'{exc.code} {exc.reason}'.strip()
        if err_snippet:
            detail = f'{detail} - {err_snippet}'
        raise AIProviderError(f'Lỗi HTTP từ nhà cung cấp AI ({detail}).', api_key=api_key) from None
    except TimeoutError:
        raise AIProviderError('Yêu cầu tới nhà cung cấp AI đã hết thời gian chờ.', api_key=api_key) from None
    except urllib.error.URLError as exc:
        if isinstance(exc.reason, TimeoutError) or 'timed out' in str(exc.reason).lower():
            raise AIProviderError('Yêu cầu tới nhà cung cấp AI đã hết thời gian chờ.', api_key=api_key) from None
        raise AIProviderError(f'Không thể kết nối tới nhà cung cấp AI: {exc.reason}', api_key=api_key) from None
    except Exception as exc:
        if 'timed out' in str(exc).lower():
            raise AIProviderError('Yêu cầu tới nhà cung cấp AI đã hết thời gian chờ.', api_key=api_key) from None
        raise AIProviderError(f'Lỗi gọi nhà cung cấp AI: {exc}', api_key=api_key) from None

    try:
        envelope = json.loads(raw_bytes.decode('utf-8'), parse_constant=_reject_nonfinite)
    except (ValueError, UnicodeError, RecursionError):
        raise AIProviderError('Phản hồi HTTP từ nhà cung cấp AI không phải JSON hợp lệ.', api_key=api_key) from None

    if not isinstance(envelope, dict):
        raise AIProviderError('Phản hồi từ nhà cung cấp AI không đúng cấu trúc.', api_key=api_key)

    try:
        if provider == 'openai':
            raw_content = envelope['choices'][0]['message']['content']
        else:
            raw_content = envelope['candidates'][0]['content']['parts'][0]['text']
    except (KeyError, IndexError, TypeError):
        raise AIProviderError('Không tìm thấy nội dung trả lời từ nhà cung cấp AI.', api_key=api_key) from None

    if not isinstance(raw_content, str):
        raise AIProviderError('Phản hồi từ AI không đúng định dạng JSON.', api_key=api_key)

    try:
        parsed = extract_json_object(raw_content)
    except AIProviderError as exc:
        if opener is not None:
            raise AIProviderError(str(exc), api_key=api_key) from None
        cleaned = raw_content.strip()
        fence_match = _CODE_FENCE_RE.search(cleaned)
        if fence_match and fence_match.group(1).strip():
            cleaned = fence_match.group(1).strip()
        if cleaned and not cleaned.startswith('{') and not cleaned.startswith('[') and len(cleaned) >= 8:
            return {'reply': cleaned, 'actions': []}
        reply_match = re.search(r'"reply"\s*:\s*"((?:\\.|[^"\\])*)"', raw_content)
        if reply_match:
            try:
                recovered = json.loads(f'"{reply_match.group(1)}"')
                if isinstance(recovered, str) and recovered.strip():
                    return {'reply': recovered.strip(), 'actions': []}
            except ValueError:
                pass
        raise AIProviderError(str(exc), api_key=api_key) from None

    reply = str(parsed.get('reply') or '').strip() or 'Bếp đã xử lý yêu cầu của bạn.'
    actions = parsed.get('actions') if isinstance(parsed.get('actions'), list) else []
    return {
        'reply': reply,
        'actions': actions,
    }


def normalize_vi(text: str) -> str:
    """Lowercase, strip Vietnamese diacritics, and collapse whitespace."""
    raw = str(text or '').replace('đ', 'd').replace('Đ', 'D')
    decomposed = unicodedata.normalize('NFD', raw)
    stripped = ''.join(ch for ch in decomposed if unicodedata.category(ch) != 'Mn')
    return re.sub(r'\s+', ' ', stripped).strip().lower()


def _format_vnd(amount) -> str:
    try:
        num = int(amount)
    except (TypeError, ValueError):
        return '0đ'
    return f'{num:,}'.replace(',', '.') + 'đ'


def _extract_money(norm: str):
    """Extract Vietnamese currency amount in VND from normalized text."""
    m = re.search(r'(?<![\w.])(\d+)\s*(?:trieu|tr)\s*(\d{1,3})\b', norm)
    if m:
        millions = int(m.group(1))
        frac = m.group(2)
        scale = 10 ** (6 - len(frac))
        return millions * 1_000_000 + int(frac) * scale

    m = re.search(r'(?<![\w.])(\d+(?:[.,]\d+)?)\s*(?:trieu|tr)\b', norm)
    if m:
        return int(round(float(m.group(1).replace(',', '.')) * 1_000_000))

    m = re.search(r'(?<![\w.])(\d+(?:[.,]\d+)?)\s*(?:k|nghin|ngan)\b', norm)
    if m:
        return int(round(float(m.group(1).replace(',', '.')) * 1_000))

    m = re.search(r'(?<![\w.])(\d{1,3}(?:[.,]\d{3})+)\s*(?:vnd|dong|d)?\b', norm)
    if m:
        digits = re.sub(r'[.,]', '', m.group(1))
        return int(digits)

    m = re.search(r'(?<![\w.])(\d+)\s*(?:vnd|dong|d)\b', norm)
    if m:
        return int(m.group(1))

    m = re.search(
        r'(?<![\w.])(\d{4,9})\b(?!\s*(?:g|kg|ml|l|ngay|tuan|thang|bua|qua|trai|mieng|goi|%)\b)',
        norm,
    )
    if m:
        return int(m.group(1))

    return None


def _extract_duration_days(norm: str):
    m = re.search(r'(?<!\w)(\d+)\s*tuan\b', norm)
    if m:
        return max(1, min(365, int(m.group(1)) * 7))
    m = re.search(r'(?<!\w)(\d+)\s*thang\b', norm)
    if m:
        return max(1, min(365, int(m.group(1)) * 30))
    m = re.search(r'(?<!\w)(\d+)\s*ngay\b', norm)
    if m:
        return max(1, min(365, int(m.group(1))))
    return None


def _extract_allergies(norm: str, ingredients: dict) -> list[str]:
    m = re.search(r'\b(?:di ung|khong an|kieng)\s+(.+)$', norm)
    if not m or not isinstance(ingredients, dict):
        return []
    tail = m.group(1)
    matched: list[str] = []
    sorted_items = sorted(
        ingredients.items(),
        key=lambda kv: len(normalize_vi((kv[1] or {}).get('name', ''))),
        reverse=True,
    )
    for key, info in sorted_items:
        ing_norm = normalize_vi((info or {}).get('name', ''))
        if not ing_norm:
            continue
        if re.search(r'(?<!\w)' + re.escape(ing_norm) + r'(?!\w)', tail):
            matched.append(str(key))
    if not matched:
        generic_prefixes = {'thit', 'ca', 'rau', 'cu', 'qua', 'hat', 'nuoc', 'bot', 'dau'}
        for key, info in sorted_items:
            ing_norm = normalize_vi((info or {}).get('name', ''))
            head = ing_norm.split(' ')[0] if ing_norm else ''
            if len(head) >= 3 and head not in generic_prefixes:
                if re.search(r'(?<!\w)' + re.escape(head) + r'(?!\w)', tail):
                    matched.append(str(key))
    # Preserve catalog order without duplicates
    ordered = [str(k) for k in ingredients.keys() if str(k) in set(matched)]
    return ordered


def _extract_slot(raw_text: str, norm: str, meals: int):
    raw_lower = str(raw_text or '').lower()
    if re.search(r'(?<!\w)sáng(?!\w)', raw_lower):
        return 0
    if re.search(r'(?<!\w)trưa(?!\w)', raw_lower):
        return 0 if meals == 2 else 1
    if re.search(r'(?<!\w)(?:tối|chiều)(?!\w)', raw_lower):
        return max(0, meals - 1)

    if re.search(r'\b(?:bua|buoi|an)\s+sang\b|\bsang\s+nay\b', norm):
        return 0
    if re.search(r'\b(?:bua\s+|buoi\s+|an\s+)?trua\b', norm):
        return 0 if meals == 2 else 1
    if re.search(r'\b(?:bua|buoi|an)\s+(?:toi|chieu)\b|\b(?:toi|chieu)\s+nay\b', norm):
        return max(0, meals - 1)
    return None


def _match_dish(search_norm: str, dishes: list[dict]):
    candidates = sorted(
        (d for d in (dishes or []) if isinstance(d, dict) and d.get('name')),
        key=lambda d: len(normalize_vi(d['name'])),
        reverse=True,
    )
    for dish in candidates:
        d_norm = normalize_vi(dish['name'])
        if d_norm and re.search(r'(?<!\w)' + re.escape(d_norm) + r'(?!\w)', search_norm):
            return dish
    return None


def _match_ingredient(search_norm: str, ingredients: dict):
    if not isinstance(ingredients, dict):
        return None, None
    candidates = sorted(
        ((str(k), v) for k, v in ingredients.items() if isinstance(v, dict) and v.get('name')),
        key=lambda kv: len(normalize_vi(kv[1]['name'])),
        reverse=True,
    )
    for key, info in candidates:
        i_norm = normalize_vi(info['name'])
        if i_norm and re.search(r'(?<!\w)' + re.escape(i_norm) + r'(?!\w)', search_norm):
            return key, info
    return None, None


def _blocked_action_response(tab: str, action_label: str) -> dict:
    tab_title = _TAB_LABELS.get(tab, tab)
    return {
        'reply': (
            f'Lượt thực thi tự động của Agent hiện không khả dụng để {action_label}. '
            f'Bạn có thể thao tác trực tiếp tại mục "{tab_title}" hoặc mở khóa gói Agent để tiếp tục.'
        ),
        'actions': [{'type': 'navigate_tab', 'params': {'tab': tab}}],
        'blockedIntent': True,
    }


def _meal_slot_label(slot: int, meals: int) -> str:
    if meals == 2:
        return ('Bữa trưa', 'Bữa tối')[slot] if 0 <= slot < 2 else f'Bữa {slot + 1}'
    return ('Bữa sáng', 'Bữa trưa', 'Bữa tối')[slot] if 0 <= slot < 3 else f'Bữa {slot + 1}'


def fallback_respond(message: str, context: dict, *, can_execute: bool) -> dict:
    """Rule-based Vietnamese NLU fallback for offline/unconfigured mode and free Q&A."""
    norm = normalize_vi(message)
    ctx = context if isinstance(context, dict) else {}
    state = ctx.get('state') if isinstance(ctx.get('state'), dict) else {}
    catalog = ctx.get('catalog') if isinstance(ctx.get('catalog'), dict) else {}
    ingredients = catalog.get('ingredients') if isinstance(catalog.get('ingredients'), dict) else {}
    dishes = catalog.get('dishes') if isinstance(catalog.get('dishes'), list) else []

    meals_per_day = int(state.get('meals') or 3)
    if meals_per_day not in (2, 3):
        meals_per_day = 3
    current_day = int(state.get('day') or 1)

    # ------------------------------------------------------------------
    # Intent 4: Thêm nguyên liệu tủ lạnh (checked early to avoid '5 ngày' / 'thêm' collisions)
    # ------------------------------------------------------------------
    is_inventory_add = bool(
        re.search(r'\b(?:them|cho|bo|cat)\b.*\bvao\s+tu(?:\s+lanh)?\b', norm)
        or re.search(r'\btu\s+lanh\s+moi\s+mua\b', norm)
        or re.search(r'\bnhap\s+tu\s+lanh\b', norm)
    )
    if is_inventory_add:
        ing_key, ing_info = _match_ingredient(norm, ingredients)
        if not can_execute:
            return _blocked_action_response('fridge', 'thêm nguyên liệu vào tủ lạnh')
        if ing_key and ing_info:
            life_match = re.search(r'(?<!\w)(\d+)\s*ngay\b', norm)
            default_life = int(ing_info.get('life') or 3)
            life = max(1, min(365, int(life_match.group(1)) if life_match else default_life))
            cleaned = re.sub(r'(?<!\w)\d+\s*ngay\b', ' ', norm)
            qty_match = re.search(
                r'(?<![\w.])(\d+(?:[.,]\d+)?)\s*(kg|g|l|ml|qua|trai|mieng|cu|bo|goi|hop)?\b',
                cleaned,
            )
            if qty_match:
                val = float(qty_match.group(1).replace(',', '.'))
                src_unit = (qty_match.group(2) or '').lower()
                target_unit = str(ing_info.get('unit') or '').strip().lower()
                if src_unit == 'kg' and target_unit == 'g':
                    val *= 1000
                elif src_unit == 'l' and target_unit == 'ml':
                    val *= 1000
                qty_str = str(int(val)) if val == int(val) else str(val)
            else:
                pack_val = ing_info.get('pack', 1)
                qty_str = str(int(pack_val)) if isinstance(pack_val, float) and pack_val.is_integer() else str(pack_val)
            return {
                'reply': (
                    f"Đã chuẩn bị thêm {qty_str} {ing_info.get('unit', '')} {ing_info['name']} "
                    f"vào tủ lạnh (hạn dùng {life} ngày)."
                ),
                'actions': [
                    {
                        'type': 'inventory_add',
                        'params': {'key': ing_key, 'qty': qty_str, 'life': life},
                    }
                ],
                'blockedIntent': False,
            }
        return {
            'reply': (
                'Bếp chưa tìm thấy nguyên liệu khớp trong danh mục. '
                'Bạn có thể kiểm tra và thêm trực tiếp tại mục "Tủ lạnh tồn kho".'
            ),
            'actions': [{'type': 'navigate_tab', 'params': {'tab': 'fridge'}}],
            'blockedIntent': False,
        }

    # ------------------------------------------------------------------
    # Intent 5: Ghi thực chi đi chợ
    # ------------------------------------------------------------------
    is_spend_record = bool(
        re.search(
            r'\b(?:di\s+cho\s+het|thuc\s+chi|hom\s+nay\s+(?:toi\s+|minh\s+|em\s+)?chi|mua\s+het|ghi\s+mua)\b',
            norm,
        )
    )
    if is_spend_record:
        actual = _extract_money(norm)
        if actual is not None:
            if not can_execute:
                return _blocked_action_response('shopping', 'ghi nhận thực chi đi chợ')
            return {
                'reply': f'Đã ghi nhận khoản thực chi đi chợ {_format_vnd(actual)}.',
                'actions': [{'type': 'confirm_and_purchase', 'params': {'actual': max(0, actual)}}],
                'blockedIntent': False,
            }

    # ------------------------------------------------------------------
    # Intent 6: Đánh dấu đã nấu
    # ------------------------------------------------------------------
    is_mark_cooked = bool(
        re.search(r'\b(?:da\s+nau|nau\s+xong|hoan\s+thanh\s+bua)\b', norm)
    )
    if is_mark_cooked:
        if not can_execute:
            return _blocked_action_response('menu', 'đánh dấu bữa ăn đã nấu')
        slot = _extract_slot(message, norm, meals_per_day)
        day_menus = (state.get('dailyMenus') or {}).get(str(current_day)) or []
        items = []
        if slot is not None:
            slot_ids = day_menus[slot] if 0 <= slot < len(day_menus) else []
            items = [{'day': current_day, 'slot': slot, 'dishId': did} for did in slot_ids]
        else:
            matched_dish = _match_dish(norm, dishes)
            for s_idx, slot_ids in enumerate(day_menus):
                for did in (slot_ids or []):
                    if matched_dish is None or did == matched_dish['id']:
                        items.append({'day': current_day, 'slot': s_idx, 'dishId': did})
        return {
            'reply': 'Đã đánh dấu hoàn tất nấu bữa ăn cho hôm nay.',
            'actions': [{'type': 'mark_cooked', 'params': {'items': items}}],
            'blockedIntent': False,
        }

    # ------------------------------------------------------------------
    # Intent 7: Đặt mục tiêu tuần
    # ------------------------------------------------------------------
    goal_match = re.search(r'\bmuc\s+tieu(?:\s+tuan|\s+nau)?\s+(\d+)\s*bua\b', norm) or re.search(
        r'\bdat\s+muc\s+tieu(?:\s+tuan)?\s+(\d+)\b',
        norm,
    )
    if goal_match:
        if not can_execute:
            return _blocked_action_response('overview', 'đặt mục tiêu nấu ăn hàng tuần')
        target = max(1, min(28, int(goal_match.group(1))))
        return {
            'reply': f'Đã cập nhật mục tiêu tự nấu hàng tuần là {target} bữa.',
            'actions': [{'type': 'set_weekly_goal', 'params': {'target': target}}],
            'blockedIntent': False,
        }

    # ------------------------------------------------------------------
    # Intent 3: Đổi / thêm / xóa món
    # ------------------------------------------------------------------
    menu_op = None
    if re.search(r'\b(?:doi|thay)\s+(?:bua|mon)\b', norm):
        menu_op = 'replace'
    elif re.search(r'\bthem\s+mon\b', norm):
        menu_op = 'add'
    elif re.search(r'\b(?:xoa|bo)\s+mon\b', norm):
        menu_op = 'remove'

    if menu_op is not None:
        if not can_execute:
            return _blocked_action_response('menu', 'chỉnh sửa món trong thực đơn')
        target_segment = norm
        if menu_op == 'replace':
            after_marker = re.split(r'\b(?:sang|bang|thanh)\b', norm, maxsplit=1)
            if len(after_marker) == 2:
                target_segment = after_marker[1]
        dish = _match_dish(target_segment, dishes) or _match_dish(norm, dishes)
        if dish is not None:
            slot = _extract_slot(message, norm, meals_per_day)
            if slot is None:
                day_menus = (state.get('dailyMenus') or {}).get(str(current_day)) or []
                found_slot = next(
                    (idx for idx, ids in enumerate(day_menus) if dish['id'] in (ids or [])),
                    None,
                )
                slot = found_slot if found_slot is not None else 0
            op_text = {'replace': 'đổi sang', 'add': 'thêm', 'remove': 'xóa'}[menu_op]
            return {
                'reply': (
                    f"Đã {op_text} món {dish['name']} ở {_meal_slot_label(slot, meals_per_day).lower()} "
                    f'ngày {current_day}.'
                ),
                'actions': [
                    {
                        'type': 'menu_modify',
                        'params': {
                            'op': menu_op,
                            'day': current_day,
                            'slot': slot,
                            'dishId': dish['id'],
                        },
                    }
                ],
                'blockedIntent': False,
            }
        return {
            'reply': (
                'Bếp chưa tìm thấy tên món khớp trong danh mục. '
                'Bạn có thể chọn món trực tiếp tại mục "Thực đơn hôm nay".'
            ),
            'actions': [{'type': 'navigate_tab', 'params': {'tab': 'menu'}}],
            'blockedIntent': False,
        }

    # ------------------------------------------------------------------
    # Intent 2: Đề xuất thực đơn đợt 3 ngày
    # ------------------------------------------------------------------
    is_suggest_cycle = bool(
        re.search(
            r'\b(?:goi\s+y\s+thuc\s+don|goi\s+y\s+3\s+ngay|tim\s+phuong\s+an|de\s+xuat\s+dot|goi\s+y\s+dot|de\s+xuat\s+3\s+ngay)\b',
            norm,
        )
    )
    if is_suggest_cycle:
        if not can_execute:
            tab = 'menu' if state.get('hasPlan') else 'setup'
            return _blocked_action_response(tab, 'tự động đề xuất thực đơn đợt 3 ngày')
        return {
            'reply': 'Bếp đang tìm phương án thực đơn và giỏ đi chợ tối ưu cho đợt 3 ngày hiện tại.',
            'actions': [{'type': 'suggest_cycle', 'params': {'intent': 'cycle-auto'}}],
            'blockedIntent': False,
        }

    # ------------------------------------------------------------------
    # Intent 1: Lập / sửa kế hoạch (chỉ khi người dùng yêu cầu làm, không phải câu hỏi tư vấn)
    # ------------------------------------------------------------------
    extracted_money = _extract_money(norm)
    extracted_days = _extract_duration_days(norm)
    explicit_plan = bool(
        re.search(r'\b(?:lap|tao|thiet\s+lap|sua|cap\s+nhat)\s+ke\s+hoach\b', norm)
    )
    is_question = '?' in str(message or '') or bool(
        re.search(
            r'\b(?:du\s+khong|on\s+khong|duoc\s+khong|co\s+du|hop\s+ly\s+khong|sao\s+khong|the\s+nao|nhu\s+nao|bao\s+nhieu)\b',
            norm,
         )
    )
    implicit_plan = extracted_money is not None and extracted_days is not None and not is_question

    if explicit_plan or implicit_plan:
        if not can_execute:
            return _blocked_action_response('setup', 'thiết lập hoặc chỉnh sửa kế hoạch')
        budget = extracted_money if extracted_money is not None and extracted_money > 0 else 500000
        budget = max(1, min(100_000_000, budget))
        days = extracted_days if extracted_days is not None else 7
        days = max(1, min(365, days))
        meals = 2 if re.search(r'\b(?:2|hai)\s*bua\b', norm) else 3
        if '+50%' in norm or re.search(r'\b50\s*%', norm):
            nutrition_level = 2
        elif '+25%' in norm or re.search(r'\b25\s*%', norm) or 'nhieu dam' in norm:
            nutrition_level = 1
        else:
            nutrition_level = 0
        preferences: list[str] = []
        if 'an chay' in norm:
            preferences.append('Ăn chay')
        allergies = _extract_allergies(norm, ingredients)
        mode = 'edit' if ('sua ke hoach' in norm and state.get('hasPlan')) else 'new'
        return {
            'reply': (
                f'Bếp đã chuẩn bị kế hoạch {days} ngày với ngân sách {_format_vnd(budget)} '
                f'({meals} bữa/ngày). Hệ thống sẽ đề xuất trước thực đơn đợt 3 ngày đầu để bạn kiểm duyệt.'
            ),
            'actions': [
                {
                    'type': 'propose_plan_setup',
                    'params': {
                        'mode': mode,
                        'budget': budget,
                        'days': days,
                        'meals': meals,
                        'nutritionLevel': nutrition_level,
                        'preferences': preferences,
                        'allergies': allergies,
                        'favorites': [],
                        'fridge': [],
                    },
                }
            ],
            'blockedIntent': False,
        }

    # ------------------------------------------------------------------
    # Intent 8: Điều hướng mở trang (chỉ khi người dùng chủ động yêu cầu mở/chuyển mục)
    # ------------------------------------------------------------------
    if re.search(r'\b(?:mo|chuyen\s+sang|di\s+toi|vao\s+trang|vao\s+muc)\b', norm):
        nav_rules = (
            (r'\b(?:tu\s+lanh|ton\s+kho)\b', 'fridge'),
            (r'\bngan\s+sach\b', 'budget'),
            (r'\b(?:lich\s+su|thong\s+ke)\b', 'history'),
            (r'\b(?:di\s+cho|cua\s+hang)\b', 'shopping'),
            (r'\bthuc\s+don\b', 'menu'),
            (r'\bthiet\s+lap\b', 'setup'),
            (r'\bkham\s+pha\b', 'explore'),
            (r'\btong\s+quan\b', 'overview'),
        )
        for pattern, target_tab in nav_rules:
            if re.search(pattern, norm):
                return {
                    'reply': f'Đã mở mục "{_TAB_LABELS[target_tab]}" theo yêu cầu của bạn.',
                    'actions': [{'type': 'navigate_tab', 'params': {'tab': target_tab}}],
                    'blockedIntent': False,
                }

    # ------------------------------------------------------------------
    # Read-only Q&A Intents (chỉ trả lời đúng câu hỏi, actions = [])
    # ------------------------------------------------------------------
    if extracted_money is not None and extracted_days is not None and is_question:
        avg_day = extracted_money // max(1, extracted_days)
        return {
            'reply': (
                f'Với {_format_vnd(extracted_money)} trong {extracted_days} ngày '
                f'(trung bình khoảng {_format_vnd(avg_day)}/ngày), bạn hoàn toàn có thể tự nấu tiết kiệm '
                f'nếu ưu tiên các món trứng, đậu hũ, rau theo mùa. Khi muốn tạo kế hoạch, hãy nhắn "Lập kế hoạch..." nhé!'
            ),
            'actions': [],
            'blockedIntent': False,
        }

    # Q&A 1: Ngân sách / số dư
    if re.search(r'\b(?:ngan\s+sach|con\s+bao\s+nhieu|so\s+du|chi\s+tieu)\b', norm):
        finance = state.get('finance') if isinstance(state.get('finance'), dict) else {}
        summary = state.get('summary') if isinstance(state.get('summary'), dict) else {}
        if not state.get('hasPlan') and finance.get('status') != 'ready':
            reply = 'Bạn chưa có kế hoạch đang hoạt động. Hãy vào mục Thiết lập kế hoạch để bắt đầu theo dõi ngân sách.'
        else:
            remaining = finance.get('remaining', summary.get('remaining', state.get('budget', 0)))
            spent = finance.get('spent', summary.get('spent', 0))
            initial = finance.get('initialBudget', state.get('budget', 0))
            days_left = finance.get('daysLeft', summary.get('daysLeft', 0))
            reply = (
                f'Ngân sách hiện còn {_format_vnd(remaining)} / {_format_vnd(initial)} '
                f'(đã chi {_format_vnd(spent)}, còn {days_left} ngày trong kế hoạch).'
            )
        return {
            'reply': reply,
            'actions': [],
            'blockedIntent': False,
        }

    # Q&A 2: Thực đơn hôm nay / Hôm nay ăn gì
    if re.search(
        r'\b(?:hom\s+nay\s+(?:toi\s+|minh\s+)?an\s+(?:mon\s+)?gi|thuc\s+don\s+hom\s+nay|an\s+(?:mon\s+)?gi\s+hom\s+nay|(?:bua|sang|trua|toi)\s+nay\s+an\s+gi)\b',
        norm,
    ):
        dish_map = {d['id']: d['name'] for d in dishes if isinstance(d, dict) and 'id' in d and 'name' in d}
        day_menus = (state.get('dailyMenus') or {}).get(str(current_day)) or []
        parts = []
        for idx, slot_ids in enumerate(day_menus):
            names = [dish_map.get(did, f'Món #{did}') for did in (slot_ids or [])]
            if names:
                parts.append(f"{_meal_slot_label(idx, len(day_menus))}: {', '.join(names)}")
        if parts:
            reply = f"Thực đơn ngày {current_day} gồm — " + '; '.join(parts) + '.'
        else:
            reply = 'Hôm nay chưa có thực đơn nào được chọn. Bạn có thể xem tại mục Thực đơn hôm nay.'
        return {
            'reply': reply,
            'actions': [],
            'blockedIntent': False,
        }

    # Q&A 3: Tủ lạnh / Còn gì
    if re.search(r'\b(?:tu\s+lanh|ton\s+kho|con\s+gi)\b', norm):
        fridge_lots = state.get('fridge') if isinstance(state.get('fridge'), list) else []
        valid_items = []
        for lot in fridge_lots:
            if not isinstance(lot, dict):
                continue
            expiry = lot.get('expiry')
            if isinstance(expiry, int) and expiry < current_day:
                continue
            ing = ingredients.get(str(lot.get('key')), {})
            name = ing.get('name') or f"Nguyên liệu #{lot.get('key')}"
            unit = ing.get('unit', '')
            qty_val = lot.get('qtyExact') if lot.get('qtyExact') is not None else lot.get('qty', '')
            valid_items.append(f'{name} ({qty_val} {unit})'.strip())
        if valid_items:
            reply = 'Tủ lạnh hiện còn: ' + ', '.join(valid_items) + '.'
        else:
            reply = 'Tủ lạnh của bạn hiện chưa có nguyên liệu còn hạn.'
        return {
            'reply': reply,
            'actions': [],
            'blockedIntent': False,
        }

    # Q&A 4: Mục tiêu tuần / Tổng quan
    if re.search(r'\b(?:muc\s+tieu|tien\s+do|chuoi\s+ngay)\b', norm):
        ov = state.get('overview') if isinstance(state.get('overview'), dict) else {}
        progress = ov.get('progress') if isinstance(ov.get('progress'), dict) else {}
        goal = ov.get('goal') if isinstance(ov.get('goal'), dict) else {}
        cooked = progress.get('cooked', 0)
        target = goal.get('target')
        streak_days = ov.get('cookingStreak', 0)
        if target:
            reply = (
                f'Tuần này bạn đã tự nấu {cooked}/{target} bữa theo mục tiêu '
                f'(chuỗi tự nấu hiện tại: {streak_days} ngày).'
            )
        else:
            reply = f'Tuần này bạn đã tự nấu {cooked} bữa (chuỗi tự nấu: {streak_days} ngày).'
        return {
            'reply': reply,
            'actions': [],
            'blockedIntent': False,
        }

    # Q&A 5: Giới thiệu về web Bếp Sinh Viên & giải thích tính năng sản phẩm
    if re.search(
        r'\b(?:web\s+nay|trang\s+web|ung\s+dung\s+nay|bep\s+sinh\s+vien|tinh\s+nang|toc\s+do\s+dot\s+tien|huy\s+hieu|noi\s+lua|chuoi\s+dang\s+nhap|quen\s+mat\s+khau)\b',
        norm,
    ):
        if 'toc do dot tien' in norm:
            reply = (
                'Biểu đồ "Tốc độ đốt tiền" trong mục Quản lý ngân sách gồm 2 vòng tròn đồng tâm: '
                'vòng ngoài thể hiện % ngân sách đã chi (theo 3 mức An toàn, Chú ý tốc độ chi, Báo động vượt mức) '
                'và vòng trong thể hiện % thời gian đã trôi qua của kỳ kế hoạch để bạn biết mình đang tiêu nhanh hay vừa vặn.'
            )
        elif 'huy hieu' in norm or 'noi lua' in norm or 'chuoi dang nhap' in norm:
            reply = (
                'Trên trang Tổng quan có Chuỗi đăng nhập nổi lửa (đổi màu từ 1–2, 3–6, 7–29, 30–99 đến 100+ ngày), '
                'Chuỗi tự nấu kèm Mục tiêu tuần, và 5 huy hiệu tự mở khóa: Khởi đầu vào bếp, Giữ lửa 3 ngày, '
                'Chạm mục tiêu tuần, Chi tiêu chuẩn chỉnh và Đầu bếp đa dạng.'
            )
        elif 'quen mat khau' in norm:
            reply = (
                'Nếu quên mật khẩu, tại màn hình Đăng nhập bạn chọn khôi phục mật khẩu, nhập email đã đăng ký '
                'để nhận mã xác thực OTP 6 chữ số (hiệu lực 5 phút) rồi đặt mật khẩu mới.'
            )
        else:
            reply = (
                'Bếp Sinh Viên là trang web miễn phí giúp sinh viên lập kế hoạch ăn uống vừa túi tiền '
                '(chọn tổng n ngày cho cả kỳ nhưng đề xuất thực đơn & giỏ đi chợ cửa hàng cuốn chiếu từng đợt tối đa 3 ngày), '
                'ưu tiên tận dụng nguyên liệu còn hạn trong tủ lạnh trước khi mua thêm, theo dõi ngân sách và thống kê chi tiêu.'
            )
        return {
            'reply': reply,
            'actions': [],
            'blockedIntent': False,
        }

    return {
        'reply': (
            'Mình là Hỏi Bếp — trợ lý riêng của Bếp Sinh Viên nên chỉ hỗ trợ về trang web, món ăn, cách nấu, '
            'tủ lạnh, đi chợ và quản lý chi tiêu ăn uống thôi nhé!'
        ),
        'actions': [],
        'blockedIntent': False,
    }
