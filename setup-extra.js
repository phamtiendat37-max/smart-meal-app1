/* Thiết lập kế hoạch mở rộng — file JS MỚI.
   Cách hoạt động: khi mục "Thiết lập kế hoạch" được render bởi planner-ui.js,
   file này thay phần form bằng form mới (số ngày, 2/3 bữa, ngân sách, mức dinh dưỡng 0/1/2,
   món sở thích, dị ứng, tủ lạnh) và tự xử lý việc lưu kế hoạch.
   Không sửa bất kỳ file cũ nào. Phải nạp SAU planner-ui.js. */
(function () {
  'use strict';
  const A = window.UI, D = window.SetupService;
  if (!A || !D) return;
  const { esc, money } = A;
  const $ = (s, r = document) => r.querySelector(s);
  const norm = t => String(t == null ? '' : t).toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').trim();

  const LEVELS = [
    {
      v: 0, chip: 'Tiêu chuẩn', nutrition: 'Tiêu chuẩn', mult: 1,
      note: 'Dùng định lượng một suất trong công thức gốc.'
    },
    {
      v: 1, chip: 'Lớn hơn khoảng 25%', nutrition: 'Khẩu phần lớn hơn khoảng 25%', mult: 1.25,
      note: 'Tăng tổng lượng thực phẩm của mỗi bữa khoảng 25%. Giữ nguyên lượng nguyên liệu theo quả, trái, bó, chiếc, ổ, miếng… và gia vị; phần tăng được phân bổ vào thực phẩm tính bằng g/kg. Dự chi theo lượng cần mua và quy cách bán thực tế.'
    },
    {
      v: 2, chip: 'Lớn hơn khoảng 50%', nutrition: 'Khẩu phần lớn hơn khoảng 50%', mult: 1.5,
      note: 'Tăng tổng lượng thực phẩm của mỗi bữa khoảng 50%. Giữ nguyên lượng nguyên liệu theo quả, trái, bó, chiếc, ổ, miếng… và gia vị; phần tăng được phân bổ vào thực phẩm tính bằng g/kg. Dự chi theo lượng cần mua và quy cách bán thực tế.'
    }
  ];
  const VEHICLES = {
    true: { label: 'Có phương tiện', chip: 'Có phương tiện cá nhân', note: 'Tìm cửa hàng trong bán kính 5 km/chặng.' },
    false: { label: 'Không có phương tiện', chip: 'Không có phương tiện', note: 'Giả sử là đi bộ. Giới hạn tối đa 1,5 km/chặng (tổng chuyến đi ≤ 3 km); ưu tiên cửa hàng gần nhà, tránh đi xa chỉ để tiết kiệm nhỏ.' }
  };
  const DIET = ['Mặc định', 'Ăn chay'];
  const dietNote = vegetarian => vegetarian
    ? 'Ăn chay theo kiểu thuần chay: chỉ chọn món có nguyên liệu và gia vị phù hợp; loại trứng, sữa, mật ong, thành phần động vật hoặc chưa rõ nguồn gốc.'
    : 'Đề xuất đa dạng món theo ngân sách, dị ứng và sở thích của bạn.';
  let ui = null, groups = [];
  let residence = null, saveFlow = null, suggestion = null, activeForm = null, baseline = null;
  let baselineVersion = null, baselinePlanId = null, baselineHasPlan = false, baselineServerContext = null;
  let formGeneration = 0, posting = false, checking = false, recoveryMessage = '';
  let savedOutcome = null;
  let pendingAgentDraft = null;
  let nextCycleOpening = false;
  let residenceState = null;
  function setupDraftChanged() {
    if (!activeForm || baseline === null) return false;
    try {
      const locationChanged = residenceState && (residenceState.status !== 'saved' || !residenceState.canSave);
      return Boolean(locationChanged) || JSON.stringify(formProjection(activeForm)) !== JSON.stringify(baseline);
    }
    catch (_) { return true; }
  }
  function nextCycleControl() {
    const next = A.state.nextCycle;
    if (!next?.visible || !Number.isSafeInteger(next.start) || !Number.isSafeInteger(next.end)) return '';
    const period = next.start === next.end ? 'ngày ' + next.start : 'ngày ' + next.start + '–' + next.end;
    const busy = nextCycleOpening || posting || checking || A.busy || saveFlow?.blocked;
    const dirty = setupDraftChanged();
    const enabled = next.enabled === true && !busy && !dirty;
    const note = busy ? 'Hãy hoàn tất thao tác đang xử lý trước khi tìm đợt tiếp theo.' : dirty ? 'Hãy lưu hoặc hoàn tác thay đổi thiết lập trước khi tìm đợt tiếp theo.' :
      next.reason || (next.enabled ? 'Dùng thiết lập đã lưu để tìm phương án dự kiến cho đợt tiếp theo.' : 'Có thể tìm phương án đợt tiếp theo từ ngày ' + next.unlockDay + '.');
    return `<div class="sx-next-cycle"><button class="btn" id="sx-next-cycle-button" type="button" data-next-cycle="${next.start}" aria-describedby="sx-next-cycle-note" ${enabled ? '' : 'disabled'}>${A.icon('search')} Tìm phương án cho đợt tiếp theo — ${esc(period)}</button><p id="sx-next-cycle-note" class="form-hint" role="status">${esc(note)}</p></div>`;
  }
  function refreshNextCycleControl() {
    const host = $('#sx-next-cycle');
    if (host) host.innerHTML = nextCycleControl();
  }
  async function openNextCycle() {
    const next = A.state.nextCycle;
    if (!next?.visible || !next.enabled || setupDraftChanged() || nextCycleOpening || posting || checking || A.busy || saveFlow?.blocked) return;
    const isCurrent = currentContext();
    nextCycleOpening = true; refreshNextCycleControl();
    try { await window.SuggestionUI.openCycle({ targetCycleStart: next.start }); }
    catch (problem) { if (isCurrent()) { const error = $('#plan-error'); if (error) error.textContent = problem.message; } }
    finally { if (isCurrent()) { nextCycleOpening = false; refreshNextCycleControl(); } }
  }
  function savedPanel(){
    if(!savedOutcome||savedOutcome.accountId!==A.account?.id)return '';
    const samePlan=A.state.hasPlan&&savedOutcome.receiptPlanId===A.state.planId;
    return `<section id="sx-save-result" class="sx-save-result panel" role="status"><h2>${samePlan?'Đã lưu phương án':'Đã hoàn tất lần lưu trước'}</h2>
      <p>${samePlan?'Thực đơn và phương án mua đã được máy chủ lưu. Bạn có thể mở thực đơn để xem.':'Kế hoạch hiện tại đã thay đổi. Kết quả lưu trước không thay thế kế hoạch đang hoạt động.'}</p>
      ${savedOutcome.refreshError?'<p class="hint warn">Đã lưu, nhưng chưa tải được chi tiết món. Hãy thử tải lại danh mục.</p><button type="button" class="btn" data-retry-catalog>Tải lại chi tiết món</button>':''}
      ${samePlan?'<button type="button" class="btn primary" data-open-saved-menu>Xem thực đơn đã lưu</button>':''}</section>`;
  }
  function openSaved() {
    if (!savedOutcome || savedOutcome.accountId !== A.account?.id || !A.state.hasPlan || savedOutcome.receiptPlanId !== A.state.planId) return false;
    A.menu?.reset?.(); A.go('menu', true); return true;
  }
  function catalogRefreshed() {
    if (savedOutcome?.accountId === A.account?.id) savedOutcome.refreshError = false;
    const panel = $('#sx-save-result'); if (panel) panel.outerHTML = savedPanel();
  }
  async function showSaved(result, isCurrent = () => true) {
    const receipt = result?.receipt, owner = A.account?.id;
    if (!result?.state || !receipt?.planId || typeof receipt.operationId !== 'string' || !Number.isSafeInteger(receipt.appliedVersion))
      throw Object.assign(Error('Chưa xác nhận được biên nhận lưu.'), { code: 'INVALID_RESPONSE', unknownCommit: true });
    if (!isCurrent()) return { cancelled: true };
    const refreshed = await publishState(result.state, isCurrent);
    if (!isCurrent() || A.account?.id !== owner || refreshed.cancelled) return { cancelled: true };
    residence?.setProfile(A.state.location);
    savedOutcome = { accountId: owner, receiptPlanId: receipt.planId, operationId: receipt.operationId, appliedVersion: receipt.appliedVersion, phase: 'committed', refreshError: Boolean(refreshed.refreshError) };
    recoveryMessage = ''; A.render(); return refreshed;
  }

  /* ---------- Dữ liệu dùng chung ---------- */
  function dishGroups() {
    const map = new Map();
    D.dishes.forEach(d => { if (!map.has(d.name)) map.set(d.name, []); map.get(d.name).push(d.id); });
    return [...map].map(([name, ids]) => ({ name, ids }));
  }
  const idsOf = name => (groups.find(g => g.name === name) || { ids: [] }).ids;
  const dishHasKey = (id, keys) => {
    const dish = D.dish(id);
    if (!dish) return false;
    const rows = dish.recipeIngredients || [];
    const mains = rows.filter(row => row.role === 'main').map(row => String(row.ingredientId));
    const check = mains.length ? mains : Object.keys(dish.needs || {});
    const proteins = new Set(['egg', 'chicken', 'pork', 'beef', 'shrimp', 'fish', 'seafood', 'tofu', 'poultry']);
    const allergyGroups = new Set([...keys].map(key => D.ingredients[key]?.foodGroup).filter(group => proteins.has(group)));
    return check.some(key => keys.has(String(key)) || [D.ingredients[key]?.foodGroup, ...(D.ingredients[key]?.allergenGroups || [])].some(group => allergyGroups.has(group)));
  };
  const dishBlockedByAllergy = name => idsOf(name).length > 0 && idsOf(name).every(id => dishHasKey(id, ui.allergy));

  function init() {
    const s = A.state;
    groups = dishGroups();
    const favIds = new Set(s.favorites || []);
    ui = {
      allergy: new Set((s.allergies || []).filter(k => D.ingredients[k])),
      notes: (s.allergyNotes || []).slice(),
      fav: new Set(groups.filter(g => g.ids.some(id => favIds.has(id))).map(g => g.name)),
      diet: new Set((s.preferences || []).filter(p => p === 'Ăn chay')),
      hasFridge: s.hasFridge !== false,
      fridge: (s.fridge || []).filter(i => i.expiry >= s.day && D.ingredients[i.key])
        .map(i => ({ id: i.id, key: i.key, text: D.ingredients[i.key].name, qty: i.qty, qtyExact: i.qtyExact, life: i.expiry - s.day + 1 })),
      msg: {}
    };
  }

  /* Tìm theo tên người dùng gõ: nguyên liệu trước, rồi đến món ăn. */
  function resolve(text, kinds) {
    const t = norm(text);
    if (!t) return null;
    const pools = [];
    if (kinds.includes('ing')) pools.push(Object.entries(D.ingredients).map(([k, i]) => ({ type: 'ing', value: k, name: i.name })));
    if (kinds.includes('dish')) pools.push(groups.map(g => ({ type: 'dish', value: g.name, name: g.name })));
    for (const pool of pools) {
      const exact = pool.find(o => norm(o.name) === t);
      if (exact) return exact;
      const part = pool.filter(o => norm(o.name).includes(t));
      if (part.length === 1) return part[0];
      if (part.length > 1) return { type: 'many', options: part.slice(0, 5) };
    }
    return null;
  }

  /* ---------- Giao diện ---------- */
  const chip = (group, type, value, label, on, cls = '') =>
    `<button type="button" class="pill-chip sx-chip ${cls} ${on ? 'active' : ''}" data-sx-chip data-group="${group}" data-type="${type}" data-value="${esc(value)}" aria-pressed="${on}" ${on && group !== 'diet' ? `aria-label="Bỏ ${esc(label)}"` : ''}>${esc(label)}${on && group !== 'diet' ? A.icon('close') : ''}</button>`;

  const tagRow = (group, listId, placeholder) =>
    `<div class="sx-picker" data-sx-picker="${group}"><div class="sx-tag-row">${A.icon('search')}<input id="sx-input-${group}" data-sx-search="${group}" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="sx-options-${group}" aria-describedby="sx-msg-${group}" maxlength="100" placeholder="${placeholder}" autocomplete="off" aria-label="${placeholder}"></div><div class="sx-suggestions" id="sx-options-${group}" role="listbox" aria-label="Kết quả tìm kiếm" hidden></div></div><p class="sx-msg" id="sx-msg-${group}" role="status">${esc(ui.msg[group] || '')}</p>`;

  function dishChips(group, selectedSet, cls) {
    const shown = groups.filter(g => selectedSet.has(g.name));
    return `<div class="pill-group wrap sx-selected">${shown.map(g => chip(group, 'dish', g.name, g.name, true, cls)).join('')}</div>`;
  }

  const sections = {
    fav() {
      return tagRow('fav', '', 'Tìm món bạn thích…') +
        dishChips('fav', ui.fav, '') +
        `<p class="caption">Gõ tên món rồi chọn kết quả. Có thể thêm nhiều món.</p>`;
    },
    allergy() {
      const notes = ui.notes.length
        ? `<div class="sx-note-list">${ui.notes.map(n => `<span class="sx-note-chip">${esc(n)}<button type="button" data-sx-note-del data-value="${esc(n)}" aria-label="Bỏ ${esc(n)}">×</button></span>`).join('')}</div>` : '';
      return tagRow('allergy', '', 'Tìm nguyên liệu gây dị ứng…') +
        `<div class="pill-group wrap sx-selected">${Object.entries(D.ingredients).filter(([k]) => ui.allergy.has(k)).map(([k, i]) => chip('allergy', 'ing', k, i.name, true, 'is-allergy')).join('')}</div>` + notes;
    },
    diet() {
      return `<div class="pill-group wrap" role="radiogroup" aria-label="Chế độ ăn">${DIET.map(p => {
        const selected = p === 'Ăn chay' ? ui.diet.has(p) : !ui.diet.has('Ăn chay');
        return `<label class="pill-chip ${selected ? 'active' : ''}"><input type="radio" name="diet" value="${esc(p)}" ${selected ? 'checked' : ''}><span>${esc(p)}</span></label>`;
      }).join('')}</div><p class="form-hint" id="sx-diet-note">${dietNote(ui.diet.has('Ăn chay'))}</p>`;
    },
    fridge() {
      const rows = ui.fridge.length
        ? `<div class="sx-fridge-head" aria-hidden="true"><span>Tên nguyên liệu</span><span>Số lượng</span><span>Dùng được trong</span><span></span></div>` +
        ui.fridge.map((r, idx) => {
          const info = D.ingredients[r.key];
          return `<div class="sx-fridge-row" data-idx="${idx}">
              <div class="sx-name-cell"><strong>${esc(r.text)}</strong></div>
              <label class="sx-unit-wrap"><input type="text" inputmode="decimal" data-field="qty" value="${esc(!r.qtyEdited && r.qtyExact && A.decimalQuantity ? A.decimalQuantity(r.qtyExact, r.qty) : r.qty)}" aria-label="Số lượng" placeholder="Nhập số thập phân"><span>${info ? esc(info.unit) : '—'}</span></label>
              <label class="sx-unit-wrap"><input type="number" data-field="life" min="1" max="365" step="1" value="${esc(r.life)}" aria-label="Số ngày còn dùng được"><span>ngày</span></label>
              <button type="button" class="sx-del" data-sx-row-del aria-label="Xóa nguyên liệu">${A.icon('trash')}</button>
            </div>`;
        }).join('')
        : `<div class="sx-empty">Tìm nguyên liệu đang có, sau đó nhập số lượng và hạn dùng.</div>`;
      return tagRow('fridge', '', 'Tìm nguyên liệu để thêm vào tủ lạnh…') +
        rows;
    }
  };

  function renderSection(name) {
    const el = $('#sx-' + name);
    if (el) el.innerHTML = sections[name]();
  }
  const renderAll = () => Object.keys(sections).forEach(renderSection);

  function build() {
    const s = A.state;
    const budgetVal = s.hasPlan ? s.budget : 300000;
    const daysVal = s.hasPlan ? s.days : 7;
    const mealsVal = s.meals === 2 ? 2 : 3;
    const level = LEVELS[s.nutritionLevel] || LEVELS[0];
    const hasVehicleVal = s.hasPlan ? s.hasVehicle !== false : true;
    return `
      <form class="panel setup-plan-card" id="plan-form" data-sx="1" novalidate>
        <section id="sx-location-host" aria-label="Nơi ở của bạn"></section>
        <section class="form-section">
          <h2>Thông tin kế hoạch ăn uống</h2>
          <p class="mt form-hint">Hệ thống dựa trên ngân sách, số bữa, khẩu phần và các lựa chọn bên dưới để xây dựng thực đơn từng ngày.</p>
          <div class="form-grid two-cols">
            <label class="field"><span>Tổng ngân sách (đồng)</span>
              <input name="budget" type="number" min="1" max="100000000" step="1" required value="${budgetVal}" placeholder="300000"></label>
            <label class="field"><span>Số ngày lập kế hoạch</span>
              <input name="days" type="number" min="1" max="365" step="1" required value="${daysVal}" placeholder="7"></label>
          </div>
        </section>

        <section class="form-section">
          <label class="pill-title">Số bữa ăn mỗi ngày</label>
          <div class="pill-group" role="radiogroup" aria-label="Số bữa ăn mỗi ngày">
            ${[2, 3].map(n => `<label class="pill-chip ${mealsVal === n ? 'active' : ''}"><input type="radio" name="meals" value="${n}" ${mealsVal === n ? 'checked' : ''}><span>${n} bữa</span></label>`).join('')}
          </div>
        </section>

        <section class="form-section">
          <label class="pill-title">Bạn có tủ lạnh không?</label>
          <div class="pill-group" role="radiogroup" aria-label="Bạn có tủ lạnh không?">
            ${[[true,'Có tủ lạnh'],[false,'Không có tủ lạnh']].map(([value,label]) => `<label class="pill-chip ${ui.hasFridge===value?'active':''}"><input type="radio" name="hasFridge" value="${value}" ${ui.hasFridge===value?'checked':''}><span>${label}</span></label>`).join('')}
          </div>
          <p class="form-hint">Khi không có tủ lạnh, hệ thống tạo danh sách đi chợ riêng cho từng ngày và không trừ tồn kho. Chỉ đổi chế độ trước lần mua đầu tiên của kế hoạch.</p>
        </section>

        <section class="form-section">
          <label class="pill-title">Khẩu phần</label>
          <div class="pill-group wrap" role="radiogroup" aria-label="Khẩu phần">
            ${LEVELS.map(l => `<label class="pill-chip ${level.v === l.v ? 'active' : ''}"><input type="radio" name="level" value="${l.v}" ${level.v === l.v ? 'checked' : ''}><span>${l.chip}</span></label>`).join('')}
          </div>
          <p class="form-hint sx-level-note" id="sx-level-note">${esc(level.note)}</p>
          ${s.hasPlan&&!s.completed&&level.v>0&&s.portionPolicy!=='meal-mass-v2'?'<p class="form-hint">Kế hoạch này chưa áp dụng cách tính khẩu phần mới. Hãy kiểm tra cập nhật kế hoạch và chấp nhận phương án để áp dụng; những ngày đã mua vẫn giữ nguyên.</p>':''}
        </section>

        <section class="form-section">
          <label class="pill-title">Phương tiện di chuyển đi chợ</label>
          <div class="pill-group wrap" role="radiogroup" aria-label="Phương tiện di chuyển đi chợ">
            ${[true, false].map(v => `<label class="pill-chip ${hasVehicleVal === v ? 'active' : ''}"><input type="radio" name="hasVehicle" value="${v ? '1' : '0'}" ${hasVehicleVal === v ? 'checked' : ''}><span>${VEHICLES[v].chip}</span></label>`).join('')}
          </div>
          <p class="form-hint sx-vehicle-note" id="sx-vehicle-note">${esc(VEHICLES[hasVehicleVal].note)}</p>
        </section>

        <section class="form-section">
          <label class="pill-title">Chế độ ăn</label>
          <div id="sx-diet"></div>
        </section>

        <section class="form-section">
          <label class="pill-title">Món ăn sở thích</label>
          <p class="form-hint">Món thích đủ điều kiện được ưu tiên ở bữa đầu chu kỳ theo quy tắc đề xuất.</p>
          <div id="sx-fav"></div>
        </section>

        <section class="form-section">
          <label class="pill-title">Dị ứng <small>(bắt buộc loại trừ)</small></label>
          <p class="form-hint">Nếu là nguyên liệu chính, món sẽ bị loại. Nếu là nguyên liệu phụ, hệ thống sẽ bỏ nguyên liệu đó khỏi công thức và danh sách đi chợ.</p>
          <div id="sx-allergy"></div>
        </section>

        <section class="form-section" id="sx-fridge-section" ${ui.hasFridge?'':'hidden'}>
          <label class="pill-title">Nguyên liệu có sẵn trong tủ lạnh</label>
          <p class="form-hint">Nhập tên và số lượng. Nguyên liệu này được ưu tiên dùng và được trừ khi tính danh sách đi chợ.</p>
          <div id="sx-fridge"></div>
        </section>

        <section class="form-section setup-actions">
          <div class="actions">
            <button class="btn primary btn-start-plan" type="submit" name="mode" value="new">${A.icon('search')} Tìm phương án cho kế hoạch mới</button>
            <button class="btn" type="submit" name="mode" value="edit">${s.hasPlan ? 'Kiểm tra cập nhật kế hoạch' : 'Tìm phương án'}</button>
          </div>
          <div id="sx-next-cycle">${nextCycleControl()}</div>
          <p class="form-error" id="plan-error" role="alert"></p>
          <div class="hint warn" id="sx-save-review" hidden>
            <p id="sx-save-review-message" role="status"></p>
            <div class="actions mt">
              <button type="button" class="btn small" id="sx-check-save">Kiểm tra kết quả lưu</button>
              <button type="button" class="btn small" id="sx-review-state">Tải trạng thái để rà soát</button>
            </div>
          </div>
        </section>
        <div id="sx-suggestion-host" class="suggestion-host"></div>
      </form>

      <aside class="stack" style="align-content:start">
        <section class="panel plan-quickview-card" id="sx-preview"></section>
        <div class="hint">Số bữa 2 hoặc 3 mỗi ngày. Hệ thống tìm phương án phù hợp với ngân sách cho từng đợt.</div>
      </aside>`;
  }

  /* ---------- Đọc form & xem nhanh ---------- */
  function readBasics(form) {
    const f = new FormData(form);
    const level = LEVELS[Number(f.get('level'))] || LEVELS[0];
    return { n: Number(f.get('budget')), x: Number(f.get('days')), m: Number(f.get('meals')) || 3, level, hasVehicle: f.get('hasVehicle') !== '0', mode: f.get('mode') };
  }

  /* Chi phí tối thiểu/ngày: món rẻ nhất còn được phép cho từng bữa, nhân hệ số dinh dưỡng. */
  function minDayCost(m, level) {
    const probe = { excluded: [], allergies: [...ui.allergy], preferences: [...ui.diet] };
    let total = 0;
    for (let slot = 0; slot < m; slot++) {
      const pool = D.dishes.filter(d => D.allowed(d, probe));
      if (!pool.length) return null;
      total += Math.min(...pool.map(d => d.cost));
    }
    return Math.round(total * level.mult / 1000) * 1000;
  }

  function allergyImpact() {
    const allergies = [...ui.allergy];
    const proteins = new Set(['egg', 'chicken', 'pork', 'beef', 'shrimp', 'fish', 'seafood', 'tofu', 'poultry']);
    const ingredientGroups = ingredient => [ingredient?.foodGroup, ...(ingredient?.allergenGroups || [])].filter(Boolean);
    const groups = new Set(allergies.map(key => D.ingredients[key]?.foodGroup).filter(group => proteins.has(group)));
    const aliases = {'hành hoa':'hành lá','hành khô':'hành tím','tỏi băm':'tỏi','ớt cay':'ớt','ớt lát':'ớt',
      'tiêu xay':'tiêu','tiêu đen':'tiêu','hạt tiêu':'tiêu','tiêu cay':'tiêu','gừng tươi':'gừng','nấm mèo':'mộc nhĩ'};
    const normalize = name => {
      const value = String(name || '').toLowerCase().trim();
      return aliases[value] || value;
    };
    const names = new Set(allergies.map(key => D.ingredients[key]?.name).filter(Boolean).map(normalize));
    const allergyIds = new Set(Object.entries(D.ingredients)
      .filter(([, ingredient]) => names.has(normalize(ingredient.name)) || ingredientGroups(ingredient).some(group => groups.has(group)))
      .map(([key]) => String(key)));
    let blocked = 0, adjusted = 0;
    D.dishes.forEach(dish => {
      const rows = dish.recipeIngredients || [];
      const mains = rows.filter(row => row.role === 'main').map(row => String(row.ingredientId));
      const check = mains.length ? mains : Object.keys(dish.needs || {});
      if (check.some(key => allergyIds.has(String(key)))) { blocked++; return; }
      if (rows.some(row => row.role === 'secondary' && allergyIds.has(String(row.ingredientId)))) adjusted++;
    });
    return { total: D.dishes.length, blocked, adjusted };
  }

  function renderPreview(form) {
    refreshNextCycleControl();
    const el = $('#sx-preview');
    if (!el || !form) return;
    const { n, x, m, level, hasVehicle } = readBasics(form);
    const okNums = Number.isFinite(n) && n > 0 && x > 0;
    const allowance = okNums ? Math.floor(n / x) : 0;
    const fridgeCount = ui.fridge.filter(r => r.key).length;
    const impact = allergyImpact();
    el.innerHTML = `
      <h2>Kế hoạch nhìn nhanh</h2>
      <div class="summary-line"><span>Tổng ngân sách</span><strong class="number">${Number.isFinite(n) ? money(n) : '—'}</strong></div>
      <div class="summary-line"><span>Thời gian</span><strong>${x > 0 ? x + ' ngày' : '—'}</strong></div>
      <div class="summary-line"><span>Số bữa mỗi ngày</span><strong>${m} bữa</strong></div>
      <div class="summary-line"><span>Khẩu phần</span><strong>${esc(level.nutrition)}</strong></div>
      <div class="summary-line"><span>Phương tiện đi chợ</span><strong>${esc(VEHICLES[hasVehicle].label)}</strong></div>
      <div class="summary-line"><span>Món sở thích</span><strong>${ui.fav.size}</strong></div>
      <div class="summary-line"><span>Dị ứng loại trừ</span><strong>${ui.allergy.size + ui.notes.length}</strong></div>
      ${ui.allergy.size ? `<div class="summary-line"><span>Món bị loại do nguyên liệu chính</span><strong>${impact.blocked}</strong></div>
      <div class="summary-line"><span>Món sẽ bỏ nguyên liệu phụ</span><strong>${impact.adjusted}</strong></div>
      <p class="hint">Trong ${impact.total} món ở danh mục; ghi chú dị ứng tự do chưa thể lọc tự động.</p>` : ''}
      <div class="summary-line"><span>${ui.hasFridge?'Nguyên liệu trong tủ lạnh':'Chế độ tủ lạnh'}</span><strong>${ui.hasFridge?fridgeCount:'Đã tắt tồn kho'}</strong></div>
      <div class="summary-total"><small>Ngân sách trung bình mỗi ngày</small><strong class="number">${okNums ? money(allowance) : 'Nhập số ngày hợp lệ'}${okNums ? '<small>/ ngày</small>' : ''}</strong></div>
      <p class="hint">${ui.hasFridge?'Dự chi được xác định từ cửa hàng và quy cách gói sau khi tìm phương án cho đợt hiện tại.':'Khi không có tủ lạnh, dự chi và danh sách mua được tính riêng cho từng ngày.'}</p>`;
  }

  /* ---------- Helper sở thích cũ; không nối vào luồng đề xuất mới ---------- */
  function applyTasteRules(s, favNames, legacyDislikeKeys, legacyDislikeNames, targetDay) {
    const slots = D.slots(s);
    const allowance = s.days ? Math.floor(s.budget / s.days) : 0;
    const cost = id => (D.dish(id) ? D.dish(id).cost : 0);
    const asArr = v => Array.isArray(v) ? v.slice() : (v ? [v] : []);
    const dayTotal = menu => slots.reduce((t, sl) => t + asArr(menu[sl]).reduce((a, id) => a + cost(id), 0), 0);
    const stat = { replaced: 0, kept: 0, favPlaced: 0 };

    // Món ưu tiên: lấy một id còn hợp lệ cho mỗi tên món.
    const favDishes = [...favNames].map(n => idsOf(n).map(id => D.dish(id)).find(d => d && D.allowed(d, s))).filter(Boolean);

    for (let d = targetDay || 1; d <= (targetDay || s.days); d++) {
      const menu = s.dailyMenus[d];
      if (!menu || ((s.checkedOut || s.consumed) && d === s.day)) continue;

      // 2) Xếp món sở thích xen kẽ (ngày lẻ), chỉ khi còn trong định mức ngày.
      if (favDishes.length && d % 2 === 1) {
        const fav = favDishes[Math.floor((d - 1) / 2) % favDishes.length];
        const inDay = new Set(slots.flatMap(sl => asArr(menu[sl])));
        if (inDay.has(fav.id)) continue;
        const prev = s.dailyMenus[d - 1];
        if (prev && slots.some(sl => asArr(prev[sl]).includes(fav.id))) continue;
        if (fav.meal === 'Món phụ') {
          const slot = slots[slots.length - 1], cur = asArr(menu[slot]);
          if (dayTotal(menu) + fav.cost <= allowance) { cur.push(fav.id); menu[slot] = cur; stat.favPlaced++; }
          continue;
        }
        for (const slot of slots) {
          if (!D.candidates(s, slot, '', false, d).some(x => x.id === fav.id)) continue;
          const cur = asArr(menu[slot]), old = D.dish(cur[0]);
          if (!old || fav.cost <= old.cost || dayTotal(menu) - old.cost + fav.cost <= allowance) {
            cur[0] = fav.id; menu[slot] = cur; stat.favPlaced++;
          }
          break;
        }
      }
    }
    return stat;
  }

  function syncSelected(s) {
    const slots = D.slots(s), todays = s.dailyMenus[s.day] || [];
    s.selected = slots.map(i => { const v = todays[i]; return Array.isArray(v) ? (v[0] || '') : (v || ''); });
    s.unfilled = slots.filter(i => !s.selected[i]);
  }

  /* ---------- Lưu kế hoạch ---------- */
  function collectFridge() {
    const out = [];
    ui.fridge.forEach(r => {
      if (!r.key) throw Error('Nguyên liệu “' + r.text + '” chưa có trong danh sách. Hãy chọn từ gợi ý.');
      if (!Number.isFinite(Number(r.qty)) || Number(r.qty) <= 0 || Number(r.qty) > 1000000) throw Error('Số lượng của ' + D.ingredients[r.key].name + ' không hợp lệ.');
      if (!Number.isInteger(r.life) || r.life < 1 || r.life > 365) throw Error('Số ngày dùng được của ' + D.ingredients[r.key].name + ' phải từ 1 đến 365.');
      const preserved = !r.qtyEdited && r.qtyExact && r.id;
      out.push({ key: r.key, qty: preserved ? r.qty : String(r.qty), life: r.life, ...(!r.qtyEdited && r.qtyExact ? { qtyExact: r.qtyExact } : {}), ...(!r.qtyEdited && r.id ? { id: r.id } : {}) });
    });
    return out;
  }

  function formProjection(form) {
    const { n, x, m, level, hasVehicle } = readBasics(form);
    return D.projectForm({
      budget: n, days: x, meals: m, nutritionLevel: level.v, hasVehicle,
      preferences: [...ui.diet], favoriteNames: [...ui.fav], allergies: [...ui.allergy], allergyNotes: ui.notes,
      hasFridge: ui.hasFridge, fridge: ui.hasFridge ? ui.fridge : []
    });
  }
  // Ignore only display metadata; keep plan, inventory, location and shopping changes visible.
  const serverMetadata = new Set(['version', 'theme', 'unit', 'reminders', 'readNotifications', 'overview']);
  function serverPlanContext(snapshot) {
    const ordered = value => Array.isArray(value) ? value.map(ordered) : value && typeof value === 'object' ?
      Object.fromEntries(Object.keys(value).sort().map(key => [key, ordered(value[key])])) : value;
    return JSON.stringify(ordered(Object.fromEntries(Object.entries(snapshot).filter(([key]) => !serverMetadata.has(key)))));
  }
  function currentContext() {
    const generation = formGeneration, accountId = A.account?.id;
    return () => formGeneration === generation && A.account?.id === accountId && A.tab === 'setup' && Boolean(activeForm);
  }
  function renderRecovery() {
    refreshNextCycleControl();
    const panel = $('#sx-save-review'); if (!panel || !saveFlow) return;
    panel.hidden = !saveFlow.blocked;
    const phase = saveFlow.phase;
    const message = recoveryMessage || (phase === 'sending' ? 'Đang lưu kế hoạch và nơi ở…' : phase === 'blocked' ?
      'Dữ liệu lưu cần được đối chiếu phía máy chủ. Hãy kiểm tra kết quả lại sau khi được xử lý.' : phase === 'review' ?
        'Mã phục hồi đã hết hạn hoặc không còn đối chiếu được. Hãy tải trạng thái và rà soát trước khi lưu tiếp.' : phase === 'conflict' ?
          'Dữ liệu đã thay đổi. Nháp vẫn được giữ; hãy tải trạng thái và rà soát trước khi lưu tiếp.' :
          'Chưa xác nhận được kết quả lưu. Thao tác trước có thể đã hoàn tất; hãy kiểm tra trước lần lưu mới.');
    $('#sx-save-review-message').textContent = message;
    $('#sx-check-save').disabled = posting || checking || phase === 'sending' || phase === 'review';
    $('#sx-review-state').disabled = posting || checking || phase === 'sending' || phase === 'blocked';
  }
  function lockControls(form) {
    const controls = Array.from(form.querySelectorAll('input,select,textarea,button')).map(node => [node, node.disabled]);
    controls.forEach(([node]) => { node.disabled = true; });
    return () => controls.forEach(([node, disabled]) => { node.disabled = disabled; });
  }

  async function submit(form, e) {
    e.preventDefault();
    if (form.dataset.saving || posting || !residence || !saveFlow) return;
    const errEl = $('#plan-error');
    errEl.textContent = '';
    if (A.busy) { errEl.textContent = 'Đang xử lý thay đổi khác. Hãy đợi một chút.'; return; }
    if (A.state.version !== baselineVersion || serverPlanContext(A.state) !== baselineServerContext) onServerState(A.state);
    if (saveFlow.blocked) { renderRecovery(); errEl.textContent = 'Hãy kiểm tra kết quả hoặc rà soát trạng thái trước lần lưu mới.'; if (saveFlow.phase === 'review') void recoverPending(); return; }
    const isCurrent = currentContext(); let unlock = () => { };
    try {
      const { n, x, m, level, hasVehicle } = readBasics(form);
      const mode = baselineHasPlan ? ((e.submitter && e.submitter.value) || 'new') : 'new';
      const locationPayload = residence.getPayload();
      const intent = D.choosePlanIntent(mode, baselineHasPlan, baseline, formProjection(form),
        (level.v > 0 && A.state.portionPolicy !== 'meal-mass-v2') || ui.diet.has('Ăn chay'));
      let request, dropped = [];
      if (intent === 'unchanged') {
        request = D.makeSaveRequest({ hasPlan: baselineHasPlan, planId: baselinePlanId }, mode, baselineVersion,
          { planIntent: 'unchanged', planId: baselinePlanId, location: locationPayload });
      }
      posting = true; form.dataset.saving = '1'; A.busy = true; unlock = lockControls(form); residence.setBusy(true);
      if (intent === 'apply') {
        savedOutcome = null;
        await D.prepare(true);
        if (!isCurrent()) return;
        if (![2, 3].includes(m)) throw Error('Số bữa mỗi ngày chỉ nhận 2 hoặc 3.');
        D.newPlan(n, x, m, level.nutrition, [...ui.diet]);          // kiểm tra số tiền, số ngày và số bữa hợp lệ
        const fridgeRows = ui.hasFridge ? collectFridge() : [];

        // Món sở thích chứa nguyên liệu dị ứng thì bỏ.
        dropped = [...ui.fav].filter(name => idsOf(name).every(id => dishHasKey(id, ui.allergy)));
        dropped.forEach(name => ui.fav.delete(name));

        let s;
        if (mode === 'edit') {
          s = JSON.parse(JSON.stringify(A.state));
          if (x < s.day || n < D.summary(s).spent) throw Error('Số ngày không được nhỏ hơn ngày hiện tại, ngân sách không được nhỏ hơn số tiền đã chi.');
          const todayMenu = (s.checkedOut || s.consumed) ? D.ensureDayMenu(s, s.day) : null;   // ngày đã ghi mua/dùng thì giữ nguyên
          Object.assign(s, { budget: n, days: x, meals: m, preferences: [...ui.diet], dailyMenus: {}, unfilled: [], confirmed: false });
          if (todayMenu) s.dailyMenus[s.day] = todayMenu;
          delete s.mealSlots;
        } else {
          s = D.newPlan(n, x, m, level.nutrition, [...ui.diet]);
          Object.assign(s, { theme: A.state.theme, unit: A.state.unit, reminders: A.state.reminders, area: A.state.area });
        }
        const stamp = Date.now();
        Object.assign(s, {
          nutrition: level.nutrition,
          nutritionLevel: level.v,
          hasVehicle, hasFridge: ui.hasFridge,
          excluded: [],
          allergies: [...ui.allergy],
          allergyNotes: ui.notes.slice(),
          favorites: [...ui.fav].flatMap(idsOf).filter(id => D.dish(id)),
          fridge: fridgeRows.map((r, i) => ({ id: 'sx' + stamp + '-' + i, key: r.key, qty: r.qty, expiry: s.day + r.life - 1 }))
        });

        // Kien generates on the server; Vi retains form, validation and save.
        syncSelected(s);

        const draft = {
          budget: s.budget, days: s.days, meals: s.meals, nutritionLevel: s.nutritionLevel, hasVehicle: s.hasVehicle, hasFridge: s.hasFridge, preferences: s.preferences,
          allergies: s.allergies, allergyNotes: s.allergyNotes,
          favorites: s.favorites, fridge: fridgeRows
        };
        if (!suggestion) throw Error('Chưa tải được vùng đề xuất. Hãy mở lại biểu mẫu.');
        await suggestion.start(window.SuggestionService.makeStartRequest({
          version: A.state.version, intent: mode === 'edit' ? 'setup-edit' : 'setup-new',
          ...(mode === 'edit' ? { planId: A.state.planId } : {}), draft, location: locationPayload
        }));
        return;
      }
      const result = await saveFlow.send(request);
      if (!isCurrent()) return;
      await showSaved(result, isCurrent);
    } catch (err) {
      if (!isCurrent()) return;
      if (err.unknownCommit) { recoveryMessage = 'Chưa xác nhận được kết quả lưu. Không gửi lần lưu mới trước khi kiểm tra hoặc rà soát.'; }
      else if (err.status === 409) {
        recoveryMessage = err.code === 'STORAGE_RECONCILIATION_REQUIRED' ? 'Cần đối chiếu dữ liệu phía máy chủ trước khi lưu tiếp.' :
          'Dữ liệu đã thay đổi. Nháp vẫn được giữ; hãy rà soát trạng thái máy chủ trước khi lưu lại.';
        try { const fresh = await saveFlow.reviewState(); if (isCurrent()) { A.state = fresh; residence.setProfile(fresh.location, { preserveDraft: true }); A.header(); } }
        catch (_) {/* Keep the original conflict and the visible draft. */ }
      } else if (err.code && (/^(LOCATION|ADDRESS|PREVIEW|GEOCODING)_/.test(err.code))) residence.showError(err);
      (document.getElementById('plan-error') || errEl).textContent = err.message;
      renderRecovery();
    } finally {
      if (!isCurrent()) return;
      unlock(); posting = false; A.busy = false; residence.setBusy(false);
      delete form.dataset.saving;
      renderRecovery();
    }
  }

  /* ---------- Gắn sự kiện ---------- */
  function setMsg(group, text, ok) {
    ui.msg[group] = text;
    const el = $('#sx-msg-' + group);
    if (el) { el.textContent = text; el.classList.toggle('ok', !!ok); }
  }

  function toggleChip(group, type, value) {
    if (!['fav', 'allergy', 'diet', 'fridge'].includes(group)) return;
    if (group === 'diet' && !DIET.includes(value)) return;
    suggestion?.invalidate();
    if (group === 'allergy') {
      if (ui.allergy.has(value)) ui.allergy.delete(value);
      else ui.allergy.add(value);
    } else if (group === 'fav') {
      if (ui.fav.has(value)) ui.fav.delete(value); else ui.fav.add(value);
    } else if (group === 'diet') {
      ui.diet = new Set(value === 'Ăn chay' ? ['Ăn chay'] : []);
    } else if (group === 'fridge') {
      const i = ui.fridge.findIndex(r => r.key === value);
      if (i >= 0) ui.fridge.splice(i, 1);
      else { const info = D.ingredients[value]; ui.fridge.push({ key: value, text: info.name, qty: info.pack, life: info.life }); }
    }
  }

  function searchOptions(group, text) {
    if (!['fav', 'allergy', 'fridge'].includes(group)) return [];
    const query = norm(text);
    if (!query) return [];
    const pool = [];
    if (group === 'allergy' || group === 'fridge') Object.entries(D.ingredients).forEach(([value, item]) => {
      const selected = group === 'allergy' ? ui.allergy.has(value) : group === 'fridge'
        ? ui.fridge.some(row => row.key === value) : false;
      if (!selected) pool.push({ type: 'ing', value, name: item.name });
    });
    if (group === 'fav') groups.forEach(item => {
      if (!ui.fav.has(item.name) && !dishBlockedByAllergy(item.name))
        pool.push({ type: 'dish', value: item.name, name: item.name });
    });
    return pool.filter(item => query.split(/\s+/).every(word => norm(item.name).includes(word)))
      .sort((a, b) => Number(norm(b.name).startsWith(query)) - Number(norm(a.name).startsWith(query)));
  }

  function closeSearch(input) {
    if (!input || !['fav', 'allergy', 'fridge'].includes(input.dataset.sxSearch)) return;
    const list = $('#sx-options-' + input.dataset.sxSearch);
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    delete input.dataset.optionIndex;
  }

  function showSearch(input) {
    if (!['fav', 'allergy', 'fridge'].includes(input.dataset.sxSearch)) return;
    const group = input.dataset.sxSearch, list = $('#sx-options-' + group);
    if (!input.value.trim()) return closeSearch(input);
    const matches = searchOptions(group, input.value);
    list.innerHTML = matches.slice(0, 8).map((item, index) =>
      `<button type="button" class="sx-suggestion" id="sx-option-${group}-${index}" role="option" aria-selected="false" tabindex="-1" data-sx-option data-group="${group}" data-type="${item.type}" data-value="${esc(item.value)}"><span>${esc(item.name)}</span><small>${item.type === 'dish' ? 'Món ăn' : 'Nguyên liệu'}</small>${A.icon('plus')}</button>`).join('') +
      (!matches.length ? `<p class="sx-search-note">Không có kết quả mới phù hợp. Thử tên khác hoặc kiểm tra các thẻ đã chọn.</p>${group === 'allergy' && !resolve(input.value, ['ing']) ? `<button type="button" class="sx-suggestion" role="option" aria-selected="false" tabindex="-1" data-sx-add data-group="allergy">Ghi chú dị ứng: ${esc(input.value.trim())}</button>` : ''}` :
        matches.length > 8 ? `<p class="sx-search-note">Còn ${matches.length - 8} kết quả. Nhập thêm để tìm chính xác hơn.</p>` : '');
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    input.removeAttribute('aria-activedescendant');
    delete input.dataset.optionIndex;
  }

  function addByText(group, picked) {
    if (!['fav', 'allergy', 'fridge'].includes(group)) return;
    const input = $('#sx-input-' + group);
    const text = input.value.trim();
    if (!text && !picked) return;
    suggestion?.invalidate();
    const kinds = group === 'allergy' || group === 'fridge' ? ['ing'] : group === 'fav' ? ['dish'] : ['ing', 'dish'];
    const hit = picked || resolve(text, kinds);
    if (hit && hit.type === 'many') { showSearch(input); return setMsg(group, 'Chọn một kết quả bên dưới hoặc nhập thêm tên.'); }
    if (!hit) {
      if (group === 'allergy') {
        if (!ui.notes.some(n => norm(n) === norm(text))) ui.notes.push(text.slice(0, 40));
        input.value = '';
        renderSection('allergy'); renderPreview($('#plan-form'));
        $('#sx-input-allergy').focus();
        return setMsg('allergy', 'Đã ghi nhận “' + text + '”. Mục này chưa có trong dữ liệu món mẫu nên chỉ được lưu làm ghi chú.', true);
      }
      showSearch(input);
      return setMsg(group, 'Chưa tìm thấy mục này. Hãy chọn một kết quả trong danh sách.');
    }
    if (group === 'fridge') {
      if (!ui.fridge.some(r => r.key === hit.value)) toggleChip('fridge', 'ing', hit.value);
    } else if (group === 'fav' && dishBlockedByAllergy(hit.value)) {
      return setMsg(group, 'Món này chứa nguyên liệu bạn dị ứng.');
    } else if (group === 'allergy') {
      ui.allergy.add(hit.value);
    } else if (group === 'fav') {
      ui.fav.add(hit.value);
    }
    input.value = '';
    ui.msg[group] = '';
    renderAll(); renderPreview($('#plan-form'));
    $('#sx-input-' + group).focus();
  }

  function bind(form) {
    form.addEventListener('click', e => {
      if (e.target.closest('[data-next-cycle]')) { e.preventDefault(); void openNextCycle(); return; }
      const selection = e.target.closest('[data-sx-option],[data-sx-chip],[data-sx-add]');
      if (selection && !['fav', 'allergy', 'diet', 'fridge'].includes(selection.dataset.group)) return;
      if (e.target.closest('[data-sx-option],[data-sx-chip],[data-sx-add],[data-sx-note-del],[data-sx-row-del]')) suggestion?.invalidate();
      const option = e.target.closest('[data-sx-option]');
      if (option) return addByText(option.dataset.group, { type: option.dataset.type, value: option.dataset.value });
      const chipEl = e.target.closest('[data-sx-chip]');
      if (chipEl) {
        toggleChip(chipEl.dataset.group, chipEl.dataset.type, chipEl.dataset.value);
        renderAll(); renderPreview(form);
        return;
      }
      const add = e.target.closest('[data-sx-add]');
      if (add) return addByText(add.dataset.group);
      const note = e.target.closest('[data-sx-note-del]');
      if (note) { ui.notes = ui.notes.filter(n => n !== note.dataset.value); renderSection('allergy'); return renderPreview(form); }
      const del = e.target.closest('[data-sx-row-del]');
      if (del) {
        ui.fridge.splice(Number(del.closest('.sx-fridge-row').dataset.idx), 1);
        renderSection('fridge'); renderPreview(form);
      }
    });

    // Giữ focus ở combobox; dùng mũi tên/Enter để chọn, Escape đóng gợi ý.
    form.addEventListener('keydown', e => {
      const input = e.target.closest('[data-sx-search]');
      if (!input || e.isComposing || !['fav', 'allergy', 'fridge'].includes(input.dataset.sxSearch)) return;
      const list = $('#sx-options-' + input.dataset.sxSearch);
      if (e.key === 'Escape') { e.preventDefault(); closeSearch(input); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (list.hidden) showSearch(input);
        const options = [...list.querySelectorAll('[role="option"]')];
        if (!options.length) return;
        const previous = Number(input.dataset.optionIndex ?? -1);
        const index = (previous + (e.key === 'ArrowDown' ? 1 : previous < 0 ? 0 : -1) + options.length) % options.length;
        input.dataset.optionIndex = index;
        options.forEach((option, i) => option.setAttribute('aria-selected', String(i === index)));
        if (!options[index].id) options[index].id = 'sx-option-' + input.dataset.sxSearch + '-' + index;
        input.setAttribute('aria-activedescendant', options[index].id);
        options[index].scrollIntoView({ block: 'nearest' });
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const selected = !list.hidden && list.querySelector('[aria-selected="true"]');
        if (selected) selected.click(); else addByText(input.dataset.sxSearch);
      }
    });

    form.addEventListener('focusin', e => { if (e.target.matches('[data-sx-search]')) showSearch(e.target); });
    form.addEventListener('focusout', e => {
      const picker = e.target.closest('[data-sx-picker]');
      if (picker && !picker.contains(e.relatedTarget)) closeSearch(picker.querySelector('input'));
    });
    // Giữ focus ô tìm kiếm để nhấn gợi ý không làm đóng danh sách trước khi chọn.
    form.addEventListener('pointerdown', e => { if (e.target.closest('.sx-suggestions button')) e.preventDefault(); });

    form.addEventListener('input', e => {
      const t = e.target, row = t.closest('.sx-fridge-row');
      if (t.matches('[data-sx-search]')) { showSearch(t); return; }
      if (row && t.dataset.field && t.dataset.field !== 'text') {
        const item = ui.fridge[Number(row.dataset.idx)]; item[t.dataset.field] = t.dataset.field === 'qty' ? t.value : Number(t.value);
        if (t.dataset.field === 'qty') { item.qtyEdited = true; delete item.qtyExact; delete item.id; }
      }
      suggestion?.invalidate();
      renderPreview(form);
    });

    form.addEventListener('change', e => {
      const t = e.target;
      if (t.matches('.pill-chip input[type=radio]')) {
        suggestion?.invalidate();
        form.querySelectorAll('input[name="' + t.name + '"]').forEach(r => r.closest('.pill-chip').classList.toggle('active', r.checked));
        if (t.name === 'level') $('#sx-level-note').textContent = (LEVELS[Number(t.value)] || LEVELS[0]).note;
        if (t.name === 'hasFridge') { ui.hasFridge = t.value === 'true'; $('#sx-fridge-section').hidden = !ui.hasFridge; }
        if (t.name === 'hasVehicle') $('#sx-vehicle-note').textContent = VEHICLES[t.value !== '0'].note;
        if (t.name === 'diet') {
          ui.diet = new Set(t.value === 'Ăn chay' ? ['Ăn chay'] : []);
          $('#sx-diet-note').textContent = dietNote(ui.diet.has('Ăn chay'));
        }
        renderPreview(form);
        return;
      }
      const row = t.closest('.sx-fridge-row');
      if (row && t.dataset.field === 'text') {
        const r = ui.fridge[Number(row.dataset.idx)];
        const hit = resolve(t.value, ['ing']);
        if (hit && hit.type === 'ing') {
          if (hit.value !== r.key) { const info = D.ingredients[hit.value]; Object.assign(r, { key: hit.value, text: info.name, qty: info.pack, life: info.life, qtyEdited: true }); delete r.id; delete r.qtyExact; }
          else r.text = D.ingredients[hit.value].name;
        } else { r.key = ''; r.text = t.value.trim(); }
        renderSection('fridge'); renderPreview(form);
      }
    });

    form.addEventListener('submit', e => submit(form, e));
  }

  /* ---------- Form Vi là màn thiết lập chính, không thay thế form cũ sau render ---------- */
  async function publishState(saved, isCurrent = () => true) {
    if (!isCurrent()) return { cancelled: true };
    if (Number.isSafeInteger(saved.version) && Number.isSafeInteger(A.state.version) && saved.version < A.state.version) { saved = await AppApi.request('/api/state'); if (!isCurrent()) return { cancelled: true }; }
    A.state = saved;
    document.documentElement.dataset.theme = saved.theme;
    A.header(); A.syncNavigation?.();
    try {
      if (A.catalogView) { A.catalogView.invalidate(); const result = await A.catalogView.load(isCurrent); if (result.cancelled) return result; }
      else { const catalog = await D.accountCatalog(); if (isCurrent()) window.Demo.hydrate(catalog); }
      return {};
    }
    catch (refreshError) { return { refreshError }; }
  }

  async function recoverPending() {
    if (!saveFlow || checking || posting) return;
    const isCurrent = currentContext(); checking = true; renderRecovery();
    try {
      const result = await saveFlow.recover(); if (!isCurrent()) return;
      if (result.status === 'committed' && !saveFlow.blocked) { await showSaved(result, isCurrent); return; }
      if (result.state) await publishState(result.state, isCurrent);
      if (!isCurrent()) return;
      recoveryMessage = result.status === 'review' ? 'Mã phục hồi đã hết hạn hoặc không còn đối chiếu được. Đã tải trạng thái hiện tại; hãy chọn tải trạng thái để rà soát và xác nhận trước lần lưu mới.' :
        'Chưa xác định được kết quả thao tác trước. Bạn có thể kiểm tra lại hoặc tải trạng thái để tự rà soát; hệ thống không tự gửi lại.';
    } catch (problem) {
      if (isCurrent()) recoveryMessage = problem.code === 'STORAGE_RECONCILIATION_REQUIRED' ?
        'Cần đối chiếu dữ liệu phía máy chủ trước khi lưu tiếp.' : problem.message;
    }
    finally { if (isCurrent()) { checking = false; renderRecovery(); } }
  }
  async function reviewCurrentState() {
    if (!saveFlow || checking || posting || saveFlow.phase === 'blocked') return;
    const isCurrent = currentContext(); checking = true; renderRecovery();
    try {
      const fresh = await saveFlow.reviewState(); if (!isCurrent()) return;
      const detail = fresh.hasPlan ? `Máy chủ đang lưu kỳ ${fresh.days} ngày, ngân sách ${money(fresh.budget)} và ngày hiện tại ${fresh.day}.` : 'Máy chủ hiện chưa có kỳ kế hoạch đang hoạt động.';
      const accepted = await A.confirm('Rà soát trước khi lưu tiếp', detail + ' Thao tác trước có thể đã được lưu. Mở lại biểu mẫu từ trạng thái này sẽ bỏ nháp đang nhập và không tự gửi yêu cầu mới.');
      if (!accepted || !isCurrent()) return;
      saveFlow.acceptReview(); await publishState(fresh, isCurrent); if (!isCurrent()) return;
      A.render(); A.toast('Đã mở lại thông tin từ máy chủ. Hãy kiểm tra trước khi thực hiện thao tác mới.');
    } catch (problem) { if (isCurrent()) recoveryMessage = problem.message; }
    finally { if (isCurrent()) { checking = false; renderRecovery(); } }
  }
  function onServerState(saved) {
    if (!activeForm || !residence || !saveFlow) return false;
    refreshNextCycleControl();
    residence.setProfile(saved.location, { preserveDraft: true });
    if (serverPlanContext(saved) === baselineServerContext) {
      if (Number.isSafeInteger(saved.version) && saved.version > baselineVersion) baselineVersion = saved.version;
      return true;
    }
    saveFlow.requireReview();
    if (suggestion?.job) suggestion.invalidate();
    if (saveFlow.phase === 'conflict') recoveryMessage = 'Dữ liệu kế hoạch, tồn kho hoặc nơi ở đã thay đổi. Nháp vẫn được giữ; hãy rà soát trước khi lưu tiếp.';
    renderRecovery();
    return true;
  }
  function dispose() {
    formGeneration++;
    if (residence) residence.dispose(); if (saveFlow) saveFlow.dispose(); if (suggestion) suggestion.dispose();
    residence = null; saveFlow = null; suggestion = null; activeForm = null; baseline = null; baselineServerContext = null; ui = null;
    if (posting) A.busy = false; posting = false; checking = false; recoveryMessage = ''; nextCycleOpening = false; residenceState = null;
  }

  function render() {
    dispose();
    const heading = '<div class="view-title"><div><h1>Thiết lập kế hoạch ăn uống</h1></div></div>';
    if (!D.ready) return heading + '<section class="panel"><p id="setup-load-error" role="status">Đang tải danh mục cho kế hoạch…</p><button class="text-btn" data-go="setup">Tải lại</button></section>';
    init();
    return heading + savedPanel() + '<div class="setup-grid">' + build() + '</div>';
  }

  function mount() {
    if (!D.ready) {
      D.prepare().then(() => { if (A.tab === 'setup') A.render(); }).catch(error => {
        const message = $('#setup-load-error'); if (message) message.textContent = error.message;
      });
      return;
    }
    renderAll();
    const form = $('#plan-form');
    activeForm = form;
    renderPreview(form);
    bind(form);
    baseline=formProjection(form);baselineVersion=A.state.version;baselinePlanId=A.state.planId;baselineHasPlan=Boolean(A.state.hasPlan&&!A.state.completed);
    baselineServerContext=serverPlanContext(A.state);
    let incoming = null;
    if (pendingAgentDraft !== null) {
      incoming = pendingAgentDraft;
      pendingAgentDraft = null;
      restoreDraft({ draft: incoming });
      renderPreview(form);
    }
    const accountId=A.account?.id,isCurrent=currentContext();
    residence=window.LocationForm.mount($('#sx-location-host'),{profile:A.state.location,accountId,isCurrent,serviceMode:A.state.locationServiceMode||'private',
      onChange: status => { residenceState = status; refreshNextCycleControl(); }});
    if (incoming) {
      if (typeof incoming.address === 'string' && incoming.address.trim() && residence?.restoreDraft) {
        residence.restoreDraft({ inputAddress: incoming.address.trim() });
      }
      if (A.state.location?.status !== 'verified') {
        document.querySelector('[data-location-address]')?.focus?.();
      }
    }
    saveFlow=D.createSaveFlow({accountId,isCurrent,onChange:renderRecovery});
    suggestion=window.SuggestionUI.mount($('#sx-suggestion-host'),{isCurrent,isBlocked:()=>saveFlow.blocked,
      matches:job=>['starting','running'].includes(job.status)||String(job.intent||'').startsWith('setup-')&&(!job.planId||job.planId===A.state.planId),
      canApply:job=>String(job?.intent||'').startsWith('setup-')&&(job.intent==='setup-new'||job.planId===A.state.planId),
      onDraft:(request,job)=>restoreDraft(request,job),
      onAccept:async job=>{
        if(saveFlow.blocked)throw Error('Hãy kiểm tra kết quả lưu trước thao tác mới.');
        const mode=(job.intent||job.draft?.request?.intent)==='setup-edit'?'edit':'new';
        const request=D.makeSaveRequest(A.state,mode,A.state.version,{planIntent:'apply',location:residence.getPayload(),
          proposalId:job.jobId,proposalRevision:job.revision,planId:A.state.planId});
        A.busy=true;residence.setBusy(true);
        try{return await saveFlow.send(request);}finally{A.busy=false;residence.setBusy(false);}
      },
      onApplied: result => showSaved(result, isCurrent),
      onError: problem => {
        if (problem.unknownCommit) recoveryMessage = 'Chưa xác nhận được kết quả lưu. Hãy kiểm tra biên nhận trước lần lưu mới.';
        if (/^(LOCATION|ADDRESS|PREVIEW|GEOCODING)_/.test(problem.code || '')) residence.showError(problem); renderRecovery();
      }
    });
    $('#sx-check-save').onclick=recoverPending;$('#sx-review-state').onclick=reviewCurrentState;
    renderRecovery();if(saveFlow.blocked)void recoverPending();else if(!incoming)void suggestion.recover();
  }

  function restoreDraft(request, job) {
    const draft = request?.draft, form = activeForm; if (!draft || !form || !ui) return;
    for (const key of ['budget', 'days']) if (form.elements?.[key]) form.elements[key].value = draft[key];
    for (const [name, value] of [['meals', draft.meals], ['level', draft.nutritionLevel || 0], ['hasVehicle', draft.hasVehicle !== false ? '1' : '0']]) form.querySelectorAll(`input[name="${name}"]`).forEach(input => { input.checked = String(input.value) === String(value); input.closest('.pill-chip')?.classList.toggle('active', input.checked); });
    const lvlNote = $('#sx-level-note'); if (lvlNote) lvlNote.textContent = (LEVELS[Number(draft.nutritionLevel || 0)] || LEVELS[0]).note;
    const vehNote = $('#sx-vehicle-note'); if (vehNote) vehNote.textContent = VEHICLES[draft.hasVehicle !== false].note;
    ui.diet = new Set((draft.preferences || []).filter(p => p === 'Ăn chay')); ui.allergy = new Set((draft.allergies || []).map(String)); ui.notes = (draft.allergyNotes || []).slice();
    const ids = new Set(draft.favorites || []); ui.fav = new Set(groups.filter(group => group.ids.some(id => ids.has(id))).map(group => group.name));
    ui.hasFridge = draft.hasFridge !== false;
    form.querySelectorAll('input[name="hasFridge"]').forEach(input => { input.checked = (input.value === 'true') === ui.hasFridge; input.closest('.pill-chip')?.classList.toggle('active', input.checked); });
    $('#sx-fridge-section').hidden = !ui.hasFridge;
    ui.fridge = (draft.fridge || []).map(row => ({ ...row, text: D.ingredients[row.key]?.name || row.key, qtyEdited: false }));
    if (request.location && residence.restoreDraft) residence.restoreDraft(request.location, { expiresAt: job?.locationProofExpiresAt, confirmationRequired: job?.locationConfirmationRequired });
    renderAll(); renderPreview(form);
  }

  async function regenerate(day) {
    if (window.SuggestionUI?.isExact(A.state)) return window.SuggestionUI.editMenu('generate', { day });
    await D.prepare(true);
    init();
    await publishState(await AppApi.request('/api/commands', 'POST', { version: A.state.version, action: 'generate', payload: { day } }));
    A.render();
  }

  async function applyAgentDraft(draft) {
    await D.prepare();
    pendingAgentDraft = JSON.parse(JSON.stringify(draft || {}));
    if (A.tab === 'setup') A.render();
    else A.go('setup', true);
  }

  document.addEventListener('click',e=>{if(A.tab==='setup'&&e.target.closest('[data-open-saved-menu]'))openSaved();});
  A.setupExtra = { render, mount, regenerate, applyTasteRules, minDayCost, resolve, init, dispose, onServerState, publishState, showSaved, savedPanel, openSaved, catalogRefreshed, applyAgentDraft };
})();
