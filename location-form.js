/* Account residence draft. Only the common plan command persists a residence. */
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.LocationForm = api;
})(typeof window === 'undefined' ? globalThis : window, function (root) {
  'use strict';
  const DAY = 86400, PREFIX = 'bep:location-save:v1:';
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const SOURCE_FIELDS = ['formattedAddress', 'latitude', 'longitude', 'countryCode', 'precision', 'provider', 'geocodedAt', 'expiresAt'];
  let instance = 0;

  function failure(code, message) { return Object.assign(new Error(message), {code}); }
  function normalizeAddress(value) {
    if (typeof value !== 'string') throw failure('ADDRESS_INVALID', 'Địa chỉ không hợp lệ.');
    // Match Python's Cc/Cs check and strip: FEFF is not stripped by Python.
    if (/[\p{Cc}\p{Cs}]/u.test(value)) throw failure('ADDRESS_INVALID', 'Địa chỉ không được chứa ký tự điều khiển.');
    const address = value.normalize('NFC').replace(/^[\p{Zs}\p{Zl}\p{Zp}]+|[\p{Zs}\p{Zl}\p{Zp}]+$/gu, '');
    if (!address) throw failure('ADDRESS_REQUIRED', 'Hãy nhập nơi ở trước khi lưu kế hoạch.');
    if (Array.from(address).length > 500) throw failure('ADDRESS_INVALID', 'Địa chỉ được dài tối đa 500 ký tự.');
    return address;
  }
  function normalizedOrRaw(value) { try { return normalizeAddress(value); } catch (_) { return String(value || ''); } }
  function markerUrl(location) {
    const latitude = location && location.latitude, longitude = location && location.longitude;
    if (typeof latitude !== 'number' || !Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
        typeof longitude !== 'number' || !Number.isFinite(longitude) || Math.abs(longitude) > 180) return null;
    return 'https://www.openstreetmap.org/?mlat=' + latitude + '&mlon=' + longitude + '#map=19/' + latitude + '/' + longitude;
  }
  function identifier(value) {
    if (typeof value !== 'string' || !UUID.test(value)) throw failure('REQUEST_INVALID', 'Mã thao tác không hợp lệ.');
    return value.toLowerCase();
  }
  function newId() {
    if (root.crypto && typeof root.crypto.randomUUID === 'function') return root.crypto.randomUUID();
    if (!root.crypto || typeof root.crypto.getRandomValues !== 'function') throw failure('REQUEST_INVALID', 'Trình duyệt chưa tạo được mã thao tác an toàn.');
    const bytes = root.crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
  }

  function createRecoveryStore(options = {}) {
    const now = options.now || (() => Math.floor(Date.now() / 1000));
    const expiredAccounts = new Set();
    const storage = () => {
      try { return options.storage === undefined ? root.localStorage : options.storage; }
      catch (_) { return null; }
    };
    const prefix = account => {
      if (typeof account !== 'string' || !account.trim()) throw failure('AUTH_REQUIRED', 'Hãy đăng nhập để kiểm tra kết quả lưu.');
      return PREFIX + encodeURIComponent(account) + ':';
    };
    const valid = (row, id) => row && row.operationId === id && Number.isSafeInteger(row.firstSubmittedAt) && row.firstSubmittedAt >= 0 &&
      Number.isSafeInteger(row.expiresAt) && row.expiresAt === row.firstSubmittedAt + DAY;
    function remove(account, operationId) {
      const key = prefix(account) + identifier(operationId);
      try { const target = storage(); if (target) target.removeItem(key); return Boolean(target); }
      catch (_) { return false; }
    }
    function list(account) {
      const scope = prefix(account), target = storage(), result = [];
      if (!target) return result;
      try {
        const keys = Array.from({length: target.length}, (_, i) => target.key(i)).filter(key => typeof key === 'string' && key.startsWith(scope));
        for (const key of keys) {
          const id = key.slice(scope.length); let row;
          try { row = JSON.parse(target.getItem(key)); } catch (_) { row = null; }
          if (!UUID.test(id) || !valid(row, id)) { target.removeItem(key); continue; }
          if (row.expiresAt <= now()) { expiredAccounts.add(account); target.removeItem(key); continue; }
          result.push({operationId: row.operationId, firstSubmittedAt: row.firstSubmittedAt, expiresAt: row.expiresAt});
        }
      } catch (_) { return []; }
      return result.sort((a, b) => a.firstSubmittedAt - b.firstSubmittedAt || a.operationId.localeCompare(b.operationId));
    }
    function remember(account, operationId) {
      const id = identifier(operationId), key = prefix(account) + id, target = storage();
      if (!target) throw failure('RECOVERY_STORAGE_UNAVAILABLE', 'Trình duyệt chưa lưu được mã phục hồi. Hãy kiểm tra quyền lưu dữ liệu của trang trước khi thử lại.');
      try {
        let previous;
        try { previous = JSON.parse(target.getItem(key)); } catch (_) { previous = null; }
        if (valid(previous, id)) {
          if (previous.expiresAt <= now()) throw failure('RECOVERY_EXPIRED', 'Mã phục hồi đã hết hạn. Hãy kiểm tra trạng thái đã lưu trước thao tác mới.');
          return {operationId: previous.operationId, firstSubmittedAt: previous.firstSubmittedAt, expiresAt: previous.expiresAt};
        }
        const firstSubmittedAt = Math.floor(now());
        const row = {operationId: id, firstSubmittedAt, expiresAt: firstSubmittedAt + DAY};
        target.setItem(key, JSON.stringify(row));
        return row;
      } catch (error) {
        if (error.code === 'RECOVERY_EXPIRED') throw error;
        throw failure('RECOVERY_STORAGE_UNAVAILABLE', 'Trình duyệt chưa lưu được mã phục hồi. Thao tác chưa được gửi.');
      }
    }
    return {remember, list, remove, prune: account => list(account),
      requiresReview(account) { list(account); return expiredAccounts.has(account); },
      acknowledgeReview(account) { expiredAccounts.delete(account); }};
  }

  class Controller {
    constructor(container, options) {
      if (!container || !container.ownerDocument) throw new TypeError('LocationForm cần một vùng giao diện hợp lệ.');
      if (!options || typeof options.accountId !== 'string' || !options.accountId) throw failure('AUTH_REQUIRED', 'Hãy đăng nhập để thiết lập nơi ở.');
      this.container = container; this.document = container.ownerDocument; this.options = options;
      this.accountId = options.accountId; this.now = options.now || (() => Math.floor(Date.now() / 1000));
      this.serviceMode = ['public', 'private', 'unconfigured'].includes(options.serviceMode) ? options.serviceMode : 'private';
      this.request = options.request || ((...args) => root.AppApi.request(...args));
      this.setTimer = options.setTimeout || root.setTimeout.bind(root);
      this.clearTimer = options.clearTimeout || root.clearTimeout.bind(root);
      this.profile = {...(options.profile || {status: 'missing', rawAddress: ''})};
      this.preview = null; this.restored = null; this.selected = null; this.confirmed = false; this.expiredPreview = false;
      this.loading = false; this.busy = false; this.error = null; this.disposed = false;
      this.generation = 0; this.listeners = []; this.radios = [];
      this._build(); this.input.value = this._profileRaw(); this.inputKey = normalizedOrRaw(this.input.value);
      this._refresh();
    }
    _current() { return !this.disposed && (!this.options.isCurrent || this.options.isCurrent()); }
    _node(tag, attrs = {}, text) {
      const node = this.document.createElement(tag);
      Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
      if (text !== undefined) node.textContent = text;
      return node;
    }
    _on(node, type, fn) { node.addEventListener(type, fn); this.listeners.push([node, type, fn]); }
    _mapLink(location, key) {
      const link = this._node('a', {'class': 'sx-location-map', 'data-location-map': key, target: '_blank', rel: 'noopener noreferrer'}, 'Xem trên OpenStreetMap');
      const url = markerUrl(location);
      if (url) link.setAttribute('href', url); else link.hidden = true;
      return link;
    }
    _build() {
      const id = 'residence-' + (++instance), make = this._node.bind(this);
      this.container.classList.add('sx-location'); this.container.setAttribute('data-location-root', '');
      this.heading = make('h2', {}, 'Nơi ở');
      this.label = make('label', {'for': id + '-address', 'class': 'sx-location-label'}, 'Nơi ở — địa chỉ bắt buộc');
      this.input = make('input', {id: id + '-address', name: 'residence-address', type: 'text', autocomplete: 'street-address',
        'aria-required': 'true', 'aria-describedby': id + '-guide ' + id + '-status ' + id + '-error', 'data-location-address': ''});
      this.input.type = 'text'; this.input.required = true;
      this.input.placeholder = 'Số nhà, đường, phường/xã, tỉnh/thành phố';
      const guide = make('p', {id: id + '-guide', 'class': 'form-hint'});
      this.guideText = make('span'); guide.append(this.guideText);
      if (this.serviceMode === 'public') guide.append(make('a', {
        href: 'https://operations.osmfoundation.org/policies/nominatim/', target: '_blank', rel: 'noopener noreferrer'
      }, 'Chính sách sử dụng Nominatim'));
      const actions = make('div', {'class': 'sx-location-actions'});
      this.lookupButton = make('button', {'class': 'btn', 'data-location-lookup': ''}, 'Xác định vị trí'); this.lookupButton.type = 'button';
      this.cancelButton = make('button', {'class': 'text-btn', 'data-location-cancel': ''}, 'Hủy thay đổi nơi ở'); this.cancelButton.type = 'button';
      actions.append(this.lookupButton, this.cancelButton);
      this.status = make('p', {id: id + '-status', role: 'status', 'aria-live': 'polite', 'class': 'sx-location-status', 'data-location-status': ''});
      this.errorNode = make('p', {id: id + '-error', role: 'alert', 'class': 'sx-location-error', 'data-location-error': ''});
      this.candidateBox = make('fieldset', {'class': 'sx-location-candidates'}); this.candidateBox.hidden = true;
      this.legend = make('legend', {}, 'Chọn một địa chỉ phù hợp');
      this.candidateList = make('div', {'class': 'sx-location-list'}); this.candidateBox.append(this.legend, this.candidateList);
      this.summary = make('div', {'class': 'sx-location-summary', 'data-location-saved': ''});
      this.summaryLabel = make('strong', {}, 'Địa chỉ OpenStreetMap nhận diện'); this.summaryText = make('p');
      this.positionHint = make('p', {'class': 'form-hint'}, 'Vị trí đại diện trên OpenStreetMap, có thể chưa đúng số nhà.');
      const positionHint = this.positionHint;
      this.summaryMapLink = this._mapLink(null, 'summary');
      this.summary.append(this.summaryLabel, this.summaryText, positionHint, this.summaryMapLink);
      this.confirmButton = make('button', {'class': 'btn', 'data-location-confirm': ''}, 'Xác nhận địa chỉ này'); this.confirmButton.type = 'button';
      this.brand = make('div', {'class': 'sx-location-brand'});
      const credit = make('a', {href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener noreferrer'}, '© OpenStreetMap contributors');
      this.brand.append(credit);
      this.container.replaceChildren(this.heading, this.label, this.input, guide, actions, this.status, this.errorNode,
        this.candidateBox, this.summary, this.confirmButton, this.brand);
      this.radioName = id + '-choice';
      this._on(this.input, 'input', () => this._inputChanged());
      this._on(this.lookupButton, 'click', () => { void this._lookup(); });
      this._on(this.cancelButton, 'click', () => this.cancelDraft());
      this._on(this.confirmButton, 'click', () => {
        if (!this._current() || this.busy) return;
        this._expired();
        if (!this.preview || !this.selected) { this._refresh(); return; }
        this.confirmed = true; this.error = null; this._refresh();
      });
    }
    _profileRaw() { return typeof this.profile.rawAddress === 'string' ? this.profile.rawAddress : ''; }
    _validProfile() {
      return this.profile.status === 'verified' && this.profile.provider === 'nominatim_osm' && ['ADDRESS', 'APPROXIMATE'].includes(this.profile.precision) &&
        Number.isFinite(this.profile.expiresAt) && this.profile.expiresAt > this.now() &&
        typeof this.profile.latitude === 'number' && Number.isFinite(this.profile.latitude) && Math.abs(this.profile.latitude) <= 90 &&
        typeof this.profile.longitude === 'number' && Number.isFinite(this.profile.longitude) && Math.abs(this.profile.longitude) <= 180;
    }
    _expired() {
      let changed = false;
      if(this.restored&&this.restored.expiresAt<=this.now()){
        this.restored=null;this.expiredPreview=true;this.error=failure('PREVIEW_EXPIRED','Xác nhận nơi ở đã hết hạn gốc. Hãy xác định và xác nhận lại.');changed=true;
      }
      if (this.profile.status === 'verified' && Number.isFinite(this.profile.expiresAt) && this.profile.expiresAt <= this.now()) {
        this.profile.status = 'expired'; SOURCE_FIELDS.forEach(key => { this.profile[key] = null; }); changed = true;
      }
      if (this.preview && this.preview.previewExpiresAt <= this.now()) {
        this.preview = null; this.selected = null; this.confirmed = false; this.expiredPreview = true;
        this.error = failure('PREVIEW_EXPIRED', 'Kết quả xác định đã hết hạn. Hãy xác định vị trí và xác nhận lại.');
        this._renderCandidates(); changed = true;
      }
      return changed;
    }
    _abortLookup() {
      this.generation++; this.loading = false;
      if (this.abortController) this.abortController.abort(); this.abortController = null;
      if (this.lookupTimer !== undefined) this.clearTimer(this.lookupTimer); this.lookupTimer = undefined;
    }
    _clearPreview() {
      this.preview = null; this.restored = null; this.selected = null; this.confirmed = false; this.expiredPreview = false;
      this._renderCandidates();
    }
    _inputChanged() {
      if (!this._current() || this.busy) return;
      const key = normalizedOrRaw(this.input.value);
      if (key !== this.inputKey) {
        this._abortLookup(); this._clearPreview(); this.error = null; this.inputKey = key;
      }
      this._refresh();
    }
    _validResponse(data, address, requestId) {
      return data && data.clientRequestId === requestId && data.rawAddress === address &&
        typeof data.previewToken === 'string' && data.previewToken.length > 0 && Number.isFinite(data.previewExpiresAt) && data.previewExpiresAt > this.now() &&
        Array.isArray(data.candidates) && data.candidates.length > 0 && data.candidates.length <= 40 &&
        new Set(data.candidates.map(candidate => candidate && candidate.candidateId)).size === data.candidates.length &&
        data.candidates.every(candidate => candidate && typeof candidate.candidateId === 'string' && candidate.candidateId.length > 0 &&
          candidate.provider === 'nominatim_osm' && ['ADDRESS', 'APPROXIMATE'].includes(candidate.precision) && candidate.countryCode === 'VN' &&
          typeof candidate.formattedAddress === 'string' && candidate.formattedAddress.length > 0 && Array.from(candidate.formattedAddress).length <= 2000 &&
          typeof candidate.latitude === 'number' && Number.isFinite(candidate.latitude) && Math.abs(candidate.latitude) <= 90 &&
          typeof candidate.longitude === 'number' && Number.isFinite(candidate.longitude) && Math.abs(candidate.longitude) <= 180 &&
          Number.isFinite(candidate.expiresAt) && candidate.expiresAt > this.now());
    }
    async _lookup() {
      if (!this._current() || this.busy || this.loading) return;
      let address;
      try { address = normalizeAddress(this.input.value); }
      catch (error) { this.showError(error); this.input.focus(); return; }
      this._abortLookup(); this._clearPreview(); this.error = null; this.loading = true;
      const generation = this.generation, requestId = newId(), controller = new AbortController();
      this.abortController = controller;
      const latest = () => this._current() && generation === this.generation && normalizedOrRaw(this.input.value) === address;
      this.lookupTimer = this.setTimer(() => {
        if (!latest()) return;
        this._abortLookup(); this.error = failure('GEOCODING_TIMEOUT', 'Chưa nhận được kết quả sau 15 giây. Bạn có thể chủ động thử lại.');
        this._refresh();
      }, 15000);
      if (this.lookupTimer && this.lookupTimer.unref) this.lookupTimer.unref();
      this._refresh();
      try {
        const data = await this.request('/api/location/geocode', 'POST', {address, clientRequestId: requestId}, {signal: controller.signal});
        if (!latest()) return;
        if (!this._validResponse(data, address, requestId)) throw failure('LOCATION_RESPONSE_INVALID', 'Máy chủ trả kết quả vị trí không hợp lệ. Hãy thử lại.');
        this.preview = {rawAddress: address, previewToken: data.previewToken, previewExpiresAt: data.previewExpiresAt,
          candidates: data.candidates.map(candidate => ({...candidate}))};
        this.selected = null; this.confirmed = false; this._renderCandidates();
      } catch (error) {
        if (!latest()) return;
        this.error = error && error.message ? error : failure('GEOCODING_UNAVAILABLE', 'Chưa thể xác định vị trí. Hãy thử lại.');
      } finally {
        if (latest()) {
          this.loading = false; this.abortController = null;
          if (this.lookupTimer !== undefined) this.clearTimer(this.lookupTimer); this.lookupTimer = undefined;
          this._refresh();
        }
      }
    }
    _renderCandidates() {
      this.radios = []; this.candidateList.replaceChildren();
      if (!this.preview) { this.candidateBox.hidden = true; return; }
      const renderedPreview = this.preview;
      this.candidateBox.hidden = false;
      this.legend.textContent = 'Chọn một trong ' + this.preview.candidates.length + ' vị trí OpenStreetMap gợi ý';
      for (const candidate of this.preview.candidates) {
        const row = this._node('div', {'class': 'sx-location-result'});
        const label = this._node('label', {'class': 'sx-location-option'});
        const radio = this._node('input', {type: 'radio', name: this.radioName, 'data-location-candidate': candidate.candidateId});
        radio.type = 'radio'; radio.name = this.radioName; radio.value = candidate.candidateId; radio.checked = false;
        const text = this._node('span', {}, candidate.formattedAddress);
        const detail = this._node('small', {'class': 'form-hint'}, candidate.precision === 'APPROXIMATE' ?
          'Vị trí gần đúng · Có thể là đường, địa điểm hoặc khu vực.' : 'Địa chỉ/tòa nhà · Vị trí đại diện trên OpenStreetMap.');
        const content = this._node('span'); content.append(text, this._node('br'), detail); label.append(radio, content);
        radio.addEventListener('change', () => {
          if (!this._current() || this.busy || this.preview !== renderedPreview) return;
          this._expired();
          if (this.preview !== renderedPreview) { this._refresh(); return; }
          this.selected = candidate.candidateId; this.confirmed = false; this.error = null;
          this.radios.forEach(entry => { entry.radio.checked = entry.id === this.selected; }); this._refresh();
        });
        row.append(label, this._mapLink(candidate, candidate.candidateId));
        this.radios.push({id: candidate.candidateId, radio}); this.candidateList.appendChild(row);
      }
    }
    _payload() {
      if (!this._current()) throw failure('AUTH_REQUIRED', 'Phiên hiện tại đã thay đổi. Hãy mở lại form sau khi đăng nhập.');
      if (this.busy || this.loading) throw failure('LOCATION_BUSY', 'Hãy đợi thao tác đang xử lý trước khi lưu kế hoạch.');
      const inputAddress = normalizeAddress(this.input.value);
      if (this.expiredPreview) throw failure('PREVIEW_EXPIRED', 'Kết quả xác định đã hết hạn. Hãy xác định vị trí lại.');
      if(this.restored&&this.restored.expiresAt>this.now()&&this.restored.payload.inputAddress===inputAddress)return {...this.restored.payload};
      if (this.preview) {
        if (!this.selected || !this.confirmed || this.preview.rawAddress !== inputAddress) throw failure('LOCATION_SELECTION_REQUIRED', 'Hãy chọn và xác nhận đúng địa chỉ trước khi lưu kế hoạch.');
        return {intent: 'replace', inputAddress, previewToken: this.preview.previewToken, candidateId: this.selected, confirmed: true};
      }
      if (this._validProfile() && inputAddress === normalizedOrRaw(this._profileRaw())) return {intent: 'reuse', inputAddress};
      if (inputAddress === normalizedOrRaw(this._profileRaw())) {
        if (this.profile.status === 'expired') throw failure('LOCATION_EXPIRED', 'Nơi ở đã hết hiệu lực tọa độ. Hãy xác định lại trước khi lưu kế hoạch.');
        throw failure('LOCATION_REQUIRED', 'Nơi ở chưa được xác định tọa độ. Hãy xác định và xác nhận trước khi lưu kế hoạch.');
      }
      throw failure('LOCATION_SELECTION_REQUIRED', 'Hãy xác định vị trí, chọn và xác nhận địa chỉ mới trước khi lưu kế hoạch.');
    }
    getPayload() {
      if (this._expired()) this._refresh();
      try { return this._payload(); }
      catch (error) { if (this._current() && !this.busy && !this.loading) { this.showError(error); this.input.focus(); } throw error; }
    }
    _refresh() {
      if (!this._current()) return;
      this.heading.textContent = 'Nơi ở';
      this.label.textContent = 'Nơi ở — địa chỉ bắt buộc';
      this.input.setAttribute('autocomplete', 'street-address');
      this.input.placeholder = 'Số nhà, đường, phường/xã, tỉnh/thành phố';
      this.cancelButton.textContent = 'Hủy thay đổi nơi ở';
      this.guideText.textContent = this.serviceMode === 'public' ?
        'Địa chỉ bạn nhập sẽ được gửi tới máy chủ Nominatim công cộng khi bạn chọn Xác định vị trí. Chỉ nhập địa chỉ, không kèm họ tên, số điện thoại hoặc thông tin bí mật. ' :
        'Nhập địa chỉ, tên đường hoặc khu vực tại Việt Nam. Bạn có thể chọn vị trí gần đúng từ các gợi ý của OpenStreetMap.';
      this._expired();
      let payload = null; try { payload = this._payload(); } catch (_) { /* State is also displayed before it can be saved. */ }
      const candidate = this.preview && this.preview.candidates.find(item => item.candidateId === this.selected);
      const saved = this._validProfile() && normalizedOrRaw(this.input.value) === normalizedOrRaw(this._profileRaw()) && !this.preview;
      let status = 'unverified', message = 'Hãy xác định vị trí rồi chọn và xác nhận địa chỉ.';
      if (!this.input.value.trim()) { status = 'missing'; message = 'Nơi ở là thông tin bắt buộc khi lưu kế hoạch.'; }
      if (saved) { status = 'saved'; message = 'Đã lưu · Giữ nguyên địa chỉ sẽ dùng lại vị trí đã xác định.'; }
      if (normalizedOrRaw(this.input.value) === normalizedOrRaw(this._profileRaw()) && this.profile.status === 'expired') { status = 'expired'; message = 'Cần xác định lại · Địa chỉ gốc vẫn được giữ nguyên.'; }
      if (this.preview) { status = candidate ? 'awaiting-confirmation' : 'choosing'; message = candidate ? 'Hãy xác nhận vị trí đã chọn trước khi lưu.' : 'Có ' + this.preview.candidates.length + ' vị trí OpenStreetMap gợi ý. Hãy chọn vị trí phù hợp, có thể dùng vị trí gần đúng.'; }
      if (this.confirmed && candidate) { status = 'confirmed'; message = 'Đã xác nhận địa chỉ — chưa lưu. Địa chỉ sẽ được lưu cùng kế hoạch.'; }
      if(this.restored&&payload){status='confirmed';message='Đã khôi phục xác nhận nơi ở trong thời hạn gốc — chưa lưu.';}
      if (this.error) { status = 'error'; }
      if (this.loading) { status = 'loading'; message = 'Đang xác định vị trí… Bạn vẫn có thể sửa địa chỉ.'; }
      if (this.busy) { status = 'busy'; message = this.busyMessage || 'Đang xử lý lần lưu kế hoạch…'; }
      this.status.textContent = message;
      this.errorNode.textContent = this.error && !this.loading && !this.busy ? this.error.message : '';
      this.errorNode.hidden = !this.errorNode.textContent;
      this.input.setAttribute('aria-invalid', this.error && !this.loading ? 'true' : 'false');
      this.container.setAttribute('aria-busy', this.loading || this.busy ? 'true' : 'false');
      this.input.disabled = this.busy; this.lookupButton.disabled = this.busy || this.loading;
      this.cancelButton.hidden = !this._profileRaw(); this.cancelButton.disabled = this.busy;
      this.confirmButton.hidden = !this.preview; this.confirmButton.disabled = this.busy || !candidate || this.confirmed;
      this.confirmButton.textContent = this.confirmed && candidate ? 'Đã xác nhận địa chỉ' :
        this.preview && !candidate ? 'Chọn một địa chỉ ở trên' : 'Xác nhận địa chỉ này';
      this.radios.forEach(entry => { entry.radio.disabled = this.busy; });
      this.summary.hidden = !candidate && !saved && !this.restored;
      this.summaryText.textContent = candidate ? candidate.formattedAddress : this.restored ? this.restored.payload.inputAddress : saved ? String(this.profile.formattedAddress || this._profileRaw()) : '';
      this.positionHint.textContent = (candidate || (saved ? this.profile : null))?.precision === 'APPROXIMATE' ?
        'Vị trí gần đúng: tọa độ đại diện của đường, địa điểm hoặc khu vực; không phải vị trí chính xác của nhà.' :
        'Vị trí đại diện trên OpenStreetMap, có thể chưa đúng số nhà.';
      const mapUrl = markerUrl(candidate || (saved ? this.profile : null));
      this.summaryMapLink.hidden = !mapUrl;
      if (mapUrl) this.summaryMapLink.setAttribute('href', mapUrl); else this.summaryMapLink.removeAttribute('href');
      this.brand.hidden = !this.preview && !saved && !this.restored;
      this._scheduleExpiry();
      if (typeof this.options.onChange === 'function') this.options.onChange({status, canSave: Boolean(payload), rawAddress: normalizedOrRaw(this.input.value)});
    }
    _scheduleExpiry() {
      if (this.expiryTimer !== undefined) this.clearTimer(this.expiryTimer); this.expiryTimer = undefined;
      const times = [this.profile.status === 'verified' ? this.profile.expiresAt : null, this.preview && this.preview.previewExpiresAt,this.restored?.expiresAt].filter(time => Number.isFinite(time) && time > this.now());
      if (!times.length) return;
      const delay = Math.min(2147483647, Math.max(1, Math.ceil((Math.min(...times) - this.now()) * 1000)));
      this.expiryTimer = this.setTimer(() => { this.expiryTimer = undefined; this._refresh(); }, delay);
      if (this.expiryTimer && this.expiryTimer.unref) this.expiryTimer.unref();
    }
    cancelDraft() {
      if (!this._current() || this.busy) return;
      this._abortLookup(); this._clearPreview(); this.error = null;
      this.input.value = this._profileRaw(); this.inputKey = normalizedOrRaw(this.input.value); this._refresh();
    }
    setProfile(profile, options = {}) {
      if (this.disposed) return;
      this.profile = {...(profile || {status: 'missing', rawAddress: ''})};
      if (!options.preserveDraft) {
        this._abortLookup(); this._clearPreview(); this.error = null;
        this.input.value = this._profileRaw(); this.inputKey = normalizedOrRaw(this.input.value);
      }
      this._refresh();
    }
    restoreDraft(payload, options = {}) {
      if(!this._current()||this.busy||!payload||typeof payload.inputAddress!=='string')return false;
      let address;try{address=normalizeAddress(payload.inputAddress);}catch{return false;}
      this._abortLookup();this._clearPreview();this.input.value=address;this.inputKey=address;this.error=null;
      const expiresAt=options.expiresAt??payload.previewExpiresAt;
      const valid=payload.intent==='replace'&&payload.confirmed===true&&typeof payload.previewToken==='string'&&payload.previewToken&&
        typeof payload.candidateId==='string'&&payload.candidateId&&Number.isFinite(expiresAt)&&expiresAt>this.now()&&!options.confirmationRequired;
      if(valid)this.restored={expiresAt,payload:{intent:'replace',inputAddress:address,previewToken:payload.previewToken,candidateId:payload.candidateId,confirmed:true}};
      this._refresh();return Boolean(valid||(payload.intent==='reuse'&&this._validProfile()&&address===normalizedOrRaw(this._profileRaw())));
    }
    setBusy(value, message) { if (!this.disposed) { this.busy = Boolean(value); this.busyMessage = message || ''; this._refresh(); } }
    showError(error) {
      if (!this._current()) return;
      if (error && ['PREVIEW_INVALID', 'PREVIEW_EXPIRED'].includes(error.code)) { this._clearPreview(); this.expiredPreview = true; }
      if (error && error.code === 'LOCATION_EXPIRED') { this.profile.status = 'expired'; SOURCE_FIELDS.forEach(key => { this.profile[key] = null; }); }
      this.error = error && error.message ? error : failure('LOCATION_REQUIRED', String(error || 'Hãy hoàn tất nơi ở trước khi lưu.'));
      this._refresh();
    }
    dispose() {
      if (this.disposed) return;
      this._abortLookup(); this.disposed = true;
      if (this.expiryTimer !== undefined) this.clearTimer(this.expiryTimer);
      this.listeners.forEach(([node, type, fn]) => node.removeEventListener(type, fn)); this.listeners = [];
      this.input.value = ''; this.profile = {status: 'missing', rawAddress: ''}; this.preview = null;this.restored=null; this.radios = [];
      this.candidateList.replaceChildren(); this.summaryText.textContent = '';
      this.summaryMapLink.removeAttribute('href'); this.summaryMapLink.hidden = true;
      this.container.replaceChildren();
    }
  }
  return {mount: (container, options) => new Controller(container, options), normalizeAddress, createRecoveryStore, recovery: createRecoveryStore()};
});
