const state = {
  dashboard: null,
  statusFilter: 'all',
  pendingSubmit: null
};

const money = new Intl.NumberFormat('zh-CN', {
  style: 'currency',
  currency: 'CNY',
  maximumFractionDigits: 0
});

const els = {
  statusFilter: document.querySelector('#statusFilter'),
  refreshBtn: document.querySelector('#refreshBtn'),
  intakeForm: document.querySelector('#intakeForm'),
  formMessage: document.querySelector('#formMessage'),
  orderList: document.querySelector('#orderList'),
  totalOrders: document.querySelector('#totalOrders'),
  pendingDiagnosis: document.querySelector('#pendingDiagnosis'),
  inRefurbishment: document.querySelector('#inRefurbishment'),
  readyCount: document.querySelector('#readyCount'),
  quotedAmount: document.querySelector('#quotedAmount'),
  grossProfit: document.querySelector('#grossProfit'),
  actionDialog: document.querySelector('#actionDialog'),
  actionForm: document.querySelector('#actionForm'),
  closeDialogBtn: document.querySelector('#closeDialogBtn'),
  dialogCancelBtn: document.querySelector('#dialogCancelBtn'),
  dialogTitle: document.querySelector('#dialogTitle'),
  dialogBody: document.querySelector('#dialogBody'),
  dialogSubmitBtn: document.querySelector('#dialogSubmitBtn')
};

async function request(url, options = {}) {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || '请求失败');
  }
  return data;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function badgeClass(order) {
  if (['delivered', 'ready'].includes(order.status)) return 'done';
  if (['intake', 'quoted', 'approved'].includes(order.status)) return 'warning';
  if (order.status === 'cancelled') return 'danger';
  return '';
}

async function loadDashboard() {
  state.dashboard = await request('/api/dashboard');
  render();
}

function renderStatusOptions() {
  const current = state.statusFilter;
  els.statusFilter.innerHTML = [
    '<option value="all">全部状态</option>',
    ...Object.entries(state.dashboard.statuses).map(([value, label]) => `<option value="${value}">${label}</option>`)
  ].join('');
  els.statusFilter.value = current;
}

function renderStats() {
  const stats = state.dashboard.stats;
  els.totalOrders.textContent = stats.total;
  els.pendingDiagnosis.textContent = stats.pendingDiagnosis;
  els.inRefurbishment.textContent = stats.inRefurbishment;
  els.readyCount.textContent = stats.ready;
  els.quotedAmount.textContent = money.format(stats.quotedAmount);
  els.grossProfit.textContent = money.format(stats.grossProfit);
}

function renderOrders() {
  const orders = state.dashboard.orders.filter(order => {
    return state.statusFilter === 'all' || order.status === state.statusFilter;
  });

  if (!orders.length) {
    els.orderList.innerHTML = '<div class="empty">当前筛选下没有工单</div>';
    return;
  }

  els.orderList.innerHTML = orders.map(order => {
    const quote = order.quote;
    const qcText = order.qualityCheck
      ? `${order.qualityCheck.result === 'pass' ? '质检通过' : '质检退回'}：${escapeHtml(order.qualityCheck.notes || '无备注')}`
      : '尚未质检';
    const refurbishText = order.refurbishments.length
      ? order.refurbishments.map(item => `${escapeHtml(item.operator)} ${escapeHtml(item.content)} (${item.hours}h)`).join('；')
      : '尚未记录翻新动作';

    return `
      <article class="order-card">
        <div class="card-main">
          <div>
            <div class="badge-row">
              <span class="badge ${badgeClass(order)}">${escapeHtml(order.statusLabel)}</span>
              <span class="badge">${order.priority === 'urgent' ? '加急' : order.priority === 'low' ? '低优先级' : '普通'}</span>
              <span class="badge">${escapeHtml(order.source)}</span>
            </div>
            <h3>${escapeHtml(order.orderNo)} · ${escapeHtml(order.device.brand)} ${escapeHtml(order.device.model)}</h3>
            <p class="meta">
              ${escapeHtml(order.customer.name)} ${escapeHtml(order.customer.phone)}<br>
              ${escapeHtml(order.device.category)} · ${escapeHtml(order.device.appearance)} · 序列号 ${escapeHtml(order.device.serialNo || '未填')}
            </p>
          </div>
          <div class="quote-row">
            <span class="quote-chip">报价<strong>${money.format(quote?.priceTotal || 0)}</strong></span>
            <span class="quote-chip">成本<strong>${money.format(quote?.costTotal || 0)}</strong></span>
            <span class="quote-chip">毛利<strong>${money.format(order.grossProfit || 0)}</strong></span>
          </div>
        </div>

        <div class="info-row">
          <span class="info-chip">诊断：${escapeHtml(order.diagnosis?.result || '未诊断')}</span>
          <span class="info-chip">翻新：${order.refurbishments.length} 条记录</span>
          <span class="info-chip">${qcText}</span>
        </div>

        <div class="timeline">
          <p><strong>问题：</strong>${escapeHtml(order.diagnosis?.fault || '等待技师诊断')}</p>
          <p><strong>翻新记录：</strong>${refurbishText}</p>
          <p><strong>更新：</strong>${formatTime(order.updatedAt)}</p>
        </div>

        <div class="card-actions">
          <button class="secondary-btn" data-action="diagnosis" data-id="${order.id}" ${order.status === 'cancelled' || order.status === 'delivered' ? 'disabled' : ''}>诊断</button>
          <button class="secondary-btn" data-action="quote" data-id="${order.id}" ${!order.canQuote ? 'disabled' : ''}>报价</button>
          <button class="primary-btn" data-action="approve" data-id="${order.id}" ${!order.canApprove ? 'disabled' : ''}>确认报价</button>
          <button class="secondary-btn" data-action="refurbishment" data-id="${order.id}" ${!order.canRefurbish ? 'disabled' : ''}>翻新记录</button>
          <button class="secondary-btn" data-action="quality-check" data-id="${order.id}" ${!order.canQualityCheck ? 'disabled' : ''}>质检</button>
          <button class="primary-btn" data-action="deliver" data-id="${order.id}" ${!order.canDeliver ? 'disabled' : ''}>交付</button>
          <button class="danger-btn" data-action="cancel" data-id="${order.id}" ${order.status === 'delivered' || order.status === 'cancelled' ? 'disabled' : ''}>取消</button>
        </div>
      </article>
    `;
  }).join('');
}

function render() {
  if (!state.dashboard) return;
  renderStatusOptions();
  renderStats();
  renderOrders();
}

function formValues(form) {
  return Object.fromEntries(new FormData(form).entries());
}

async function submitIntake(event) {
  event.preventDefault();
  els.formMessage.textContent = '';
  try {
    await request('/api/workorders', {
      method: 'POST',
      body: JSON.stringify(formValues(els.intakeForm))
    });
    els.formMessage.textContent = '工单已创建';
    await loadDashboard();
  } catch (error) {
    els.formMessage.textContent = error.message;
  }
}

function findOrder(id) {
  return state.dashboard.orders.find(order => order.id === id);
}

function openDialog(title, bodyHtml, submitText, onSubmit) {
  els.dialogTitle.textContent = title;
  els.dialogBody.innerHTML = bodyHtml;
  els.dialogSubmitBtn.textContent = submitText;
  state.pendingSubmit = onSubmit;
  els.actionDialog.showModal();
}

function diagnosisDialog(order) {
  openDialog(`诊断 ${order.orderNo}`, `
    <label class="full">故障描述<textarea name="fault" required>${escapeHtml(order.diagnosis?.fault || '')}</textarea></label>
    <label class="full">诊断结果<textarea name="result" required>${escapeHtml(order.diagnosis?.result || '')}</textarea></label>
    <label>技师<input name="technician" required value="${escapeHtml(order.diagnosis?.technician || '周岚')}" /></label>
  `, '保存诊断', async payload => {
    await request(`/api/workorders/${order.id}/diagnosis`, { method: 'POST', body: JSON.stringify(payload) });
  });
}

function quoteDialog(order) {
  const items = order.quote?.items?.length ? order.quote.items : [
    { name: '主要配件', cost: 120, price: 220 },
    { name: '清洁检测', cost: 30, price: 90 }
  ];
  openDialog(`报价 ${order.orderNo}`, `
    <div class="quote-lines">
      ${items.map(item => `
        <div class="quote-line">
          <input name="itemName" required value="${escapeHtml(item.name)}" placeholder="项目" />
          <input name="itemCost" type="number" min="0" required value="${item.cost}" placeholder="成本" />
          <input name="itemPrice" type="number" min="0" required value="${item.price}" placeholder="报价" />
        </div>
      `).join('')}
      <div class="quote-line">
        <input name="itemName" value="" placeholder="项目" />
        <input name="itemCost" type="number" min="0" value="" placeholder="成本" />
        <input name="itemPrice" type="number" min="0" value="" placeholder="报价" />
      </div>
    </div>
  `, '保存报价', async payload => {
    const form = els.actionForm;
    const names = new FormData(form).getAll('itemName');
    const costs = new FormData(form).getAll('itemCost');
    const prices = new FormData(form).getAll('itemPrice');
    const itemsPayload = names.map((name, index) => ({
      name,
      cost: Number(costs[index] || 0),
      price: Number(prices[index] || 0)
    })).filter(item => item.name && item.price > 0);
    await request(`/api/workorders/${order.id}/quote`, {
      method: 'POST',
      body: JSON.stringify({ items: itemsPayload })
    });
  });
}

function approveDialog(order) {
  openDialog(`确认报价 ${order.orderNo}`, `
    <p class="full">客户已确认报价 ${money.format(order.quote?.priceTotal || 0)}，确认后工单进入待翻新。</p>
  `, '确认', async () => {
    await request(`/api/workorders/${order.id}/approve`, { method: 'POST', body: '{}' });
  });
}

function refurbishmentDialog(order) {
  openDialog(`翻新记录 ${order.orderNo}`, `
    <label class="full">处理内容<textarea name="content" required>更换损耗件并完成整机清洁，功能复测正常。</textarea></label>
    <label>操作人<input name="operator" required value="陈一" /></label>
    <label>工时<input name="hours" type="number" min="0" step="0.5" value="1.5" /></label>
  `, '保存记录', async payload => {
    await request(`/api/workorders/${order.id}/refurbishment`, { method: 'POST', body: JSON.stringify(payload) });
  });
}

function qualityCheckDialog(order) {
  openDialog(`质检 ${order.orderNo}`, `
    <label>结果
      <select name="result">
        <option value="pass">通过</option>
        <option value="fail">退回翻新</option>
      </select>
    </label>
    <label>质检人<input name="inspector" required value="秦望" /></label>
    <label class="full">备注<textarea name="notes">外观、开机、充电、联网、核心功能测试通过。</textarea></label>
  `, '保存质检', async payload => {
    await request(`/api/workorders/${order.id}/quality-check`, { method: 'POST', body: JSON.stringify(payload) });
  });
}

function deliverDialog(order) {
  openDialog(`交付 ${order.orderNo}`, `
    <label>接收人<input name="receiver" required value="${escapeHtml(order.customer.name)}" /></label>
    <label>交付方式
      <select name="method">
        <option>门店自提</option>
        <option>顺丰寄送</option>
        <option>批量出库</option>
      </select>
    </label>
    <label class="full">备注<textarea name="notes">已告知质保范围和设备检测结果。</textarea></label>
  `, '确认交付', async payload => {
    await request(`/api/workorders/${order.id}/deliver`, { method: 'POST', body: JSON.stringify(payload) });
  });
}

function cancelDialog(order) {
  openDialog(`取消 ${order.orderNo}`, `
    <label class="full">取消原因<textarea name="reason" required>客户取消翻新。</textarea></label>
  `, '确认取消', async payload => {
    await request(`/api/workorders/${order.id}/cancel`, { method: 'POST', body: JSON.stringify(payload) });
  });
}

function handleOrderAction(event) {
  const button = event.target.closest('button[data-action]');
  if (!button || button.disabled) return;
  const order = findOrder(button.dataset.id);
  if (!order) return;

  const dialogs = {
    diagnosis: diagnosisDialog,
    quote: quoteDialog,
    approve: approveDialog,
    refurbishment: refurbishmentDialog,
    'quality-check': qualityCheckDialog,
    deliver: deliverDialog,
    cancel: cancelDialog
  };
  dialogs[button.dataset.action]?.(order);
}

async function submitAction(event) {
  event.preventDefault();
  if (!state.pendingSubmit) return;
  const payload = formValues(els.actionForm);
  els.dialogSubmitBtn.disabled = true;
  try {
    await state.pendingSubmit(payload);
    els.actionDialog.close();
    await loadDashboard();
  } catch (error) {
    alert(error.message);
  } finally {
    els.dialogSubmitBtn.disabled = false;
  }
}

els.refreshBtn.addEventListener('click', loadDashboard);
els.statusFilter.addEventListener('change', event => {
  state.statusFilter = event.target.value;
  renderOrders();
});
els.intakeForm.addEventListener('submit', submitIntake);
els.orderList.addEventListener('click', handleOrderAction);
els.actionForm.addEventListener('submit', submitAction);
els.closeDialogBtn.addEventListener('click', () => els.actionDialog.close());
els.dialogCancelBtn.addEventListener('click', () => els.actionDialog.close());

loadDashboard().catch(error => {
  els.orderList.innerHTML = `<div class="empty">${escapeHtml(error.message)}</div>`;
});
