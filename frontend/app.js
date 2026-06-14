const state = {
  dashboard: null,
  statusFilter: 'all',
  pendingSubmit: null,
  currentView: 'dashboard',
  customers: [],
  currentCustomerId: null,
  customerProfile: null,
  selectedLookupCustomerId: null,
  lookupSearchTimer: null,
  listSearchTimer: null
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
  dialogSubmitBtn: document.querySelector('#dialogSubmitBtn'),
  navTabs: document.querySelectorAll('.nav-tab'),
  dashboardView: document.querySelector('#dashboardView'),
  customersView: document.querySelector('#customersView'),
  customerListView: document.querySelector('#customerListView'),
  customerProfileView: document.querySelector('#customerProfileView'),
  customerList: document.querySelector('#customerList'),
  customerSearchInput: document.querySelector('#customerSearchInput'),
  customerProfile: document.querySelector('#customerProfile'),
  backToCustomerList: document.querySelector('#backToCustomerList'),
  customerLookup: document.querySelector('#customerLookup'),
  customerLookupResults: document.querySelector('#customerLookupResults'),
  customerId: document.querySelector('#customerId'),
  customerNameInput: document.querySelector('#customerNameInput'),
  customerPhoneInput: document.querySelector('#customerPhoneInput'),
  customerMatchHint: document.querySelector('#customerMatchHint')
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

async function loadCustomers() {
  state.customers = await request('/api/customers');
  renderCustomerList();
}

async function loadCustomerProfile(id) {
  state.currentCustomerId = id;
  state.customerProfile = await request(`/api/customers/${id}`);
  els.customerProfileView.classList.remove('hidden');
  els.customerListView.classList.add('hidden');
  renderCustomerProfile();
}

function switchView(view) {
  state.currentView = view;
  els.navTabs.forEach(tab => {
    tab.classList.toggle('active', tab.dataset.view === view);
  });
  if (view === 'dashboard') {
    els.dashboardView.classList.remove('hidden');
    els.customersView.classList.add('hidden');
    render();
  } else {
    els.dashboardView.classList.add('hidden');
    els.customersView.classList.remove('hidden');
    els.customerProfileView.classList.add('hidden');
    els.customerListView.classList.remove('hidden');
    state.currentCustomerId = null;
    state.customerProfile = null;
    loadCustomers();
  }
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
              <a href="#" class="customer-link" data-customer-id="${escapeHtml(order.customerId)}" style="color: var(--primary); text-decoration: none; font-weight: 600;">${escapeHtml(order.customer.name)}</a> ${escapeHtml(order.customer.phone)}<br>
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

function renderCustomerList() {
  const q = (els.customerSearchInput.value || '').trim().toLowerCase();
  const list = q
    ? state.customers.filter(c =>
        String(c.name || '').toLowerCase().includes(q) ||
        String(c.phone || '').toLowerCase().includes(q)
      )
    : state.customers;

  if (!list.length) {
    els.customerList.innerHTML = '<div class="empty">没有匹配的客户，请在右侧登记设备时创建</div>';
    return;
  }

  els.customerList.innerHTML = list.map(c => `
    <div class="customer-row" data-customer-id="${escapeHtml(c.id)}">
      <div>
        <h3>${escapeHtml(c.name)}</h3>
        <p class="meta">${escapeHtml(c.phone)} · 建档 ${formatTime(c.createdAt)}${c.lastOrderAt ? ` · 最近工单 ${formatTime(c.lastOrderAt)}` : ''}</p>
      </div>
      <div class="customer-stats">
        <span class="stat-chip">工单数<strong>${c.orderCount}</strong></span>
      </div>
      <button class="primary-btn" data-customer-id="${escapeHtml(c.id)}">查看档案</button>
    </div>
  `).join('');
}

function renderCustomerProfile() {
  const p = state.customerProfile;
  if (!p) return;
  const { customer, stats, devices, deliveries, orders } = p;

  els.customerProfile.innerHTML = `
    <div class="profile-header">
      <div>
        <h2>${escapeHtml(customer.name)}</h2>
        <p class="meta">${escapeHtml(customer.phone)} · 建档时间 ${formatTime(customer.createdAt)}</p>
        <button class="secondary-btn" type="button" id="prefillIntakeBtn">用该客户信息登记新设备</button>
      </div>
    </div>

    <div class="stats-grid profile-stats">
      <div class="stat-tile">
        <span>累计工单</span>
        <strong>${stats.totalOrders}</strong>
      </div>
      <div class="stat-tile">
        <span>进行中</span>
        <strong>${stats.activeOrders}</strong>
      </div>
      <div class="stat-tile">
        <span>已交付</span>
        <strong>${stats.deliveredOrders}</strong>
      </div>
      <div class="stat-tile">
        <span>已取消</span>
        <strong>${stats.cancelledOrders}</strong>
      </div>
      <div class="stat-tile">
        <span>累计报价</span>
        <strong>${money.format(stats.quotedAmount)}</strong>
      </div>
      <div class="stat-tile">
        <span>累计毛利</span>
        <strong>${money.format(stats.grossProfit)}</strong>
      </div>
    </div>

    <div class="profile-section">
      <h3>设备型号（${stats.deviceCount}）</h3>
      ${devices.length ? `
        <div class="device-list">
          ${devices.map(d => `
            <div class="device-chip">
              <strong>${escapeHtml(d.brand)} ${escapeHtml(d.model)}</strong>
              <span> · ${escapeHtml(d.category)} · 送修 ${d.count} 次${d.serialNo ? ` · 序列号 ${escapeHtml(d.serialNo)}` : ''}</span>
            </div>
          `).join('')}
        </div>
      ` : '<div class="empty">暂无设备记录</div>'}
    </div>

    <div class="profile-section">
      <h3>最终交付结论（${deliveries.length}）</h3>
      ${deliveries.length ? `
        <div class="delivery-list">
          ${deliveries.map(d => `
            <div class="delivery-row">
              <strong>${escapeHtml(d.orderNo)} · ${escapeHtml(d.device.brand)} ${escapeHtml(d.device.model)}</strong>
              <div class="delivery-meta">
                交付方式：${escapeHtml(d.method)} · 接收人：${escapeHtml(d.receiver)} · 时间：${formatTime(d.deliveredAt)}<br>
                诊断结论：${escapeHtml(d.diagnosis || '—')}${d.quote ? ` · 报价 ${money.format(d.quote.priceTotal)}` : ''}<br>
                ${d.notes ? `备注：${escapeHtml(d.notes)}` : ''}
              </div>
            </div>
          `).join('')}
        </div>
      ` : '<div class="empty">暂无已交付工单</div>'}
    </div>

    <div class="profile-section">
      <h3>全部工单（${orders.length}）</h3>
      <div class="order-list-inline">
        ${orders.map(o => `
          <div class="order-inline-row">
            <strong>${escapeHtml(o.orderNo)} · ${escapeHtml(o.device.brand)} ${escapeHtml(o.device.model)}</strong>
            <span class="badge ${badgeClass(o)}" style="margin-left: 8px;">${escapeHtml(o.statusLabel)}</span>
            <div class="order-meta">
              创建：${formatTime(o.createdAt)} · 更新：${formatTime(o.updatedAt)} · 来源：${escapeHtml(o.source)}<br>
              诊断：${escapeHtml(o.diagnosis?.result || '—')}${o.quote ? ` · 报价 ${money.format(o.quote.priceTotal)} / 毛利 ${money.format(o.grossProfit || 0)}` : ''}
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  const prefillBtn = document.querySelector('#prefillIntakeBtn');
  if (prefillBtn) {
    prefillBtn.addEventListener('click', () => {
      state.selectedLookupCustomerId = customer.id;
      els.customerId.value = customer.id;
      els.customerNameInput.value = customer.name;
      els.customerPhoneInput.value = customer.phone;
      els.customerMatchHint.textContent = `已关联客户：${customer.name} ${customer.phone}，新工单将归入该客户档案。`;
      els.customerLookup.value = `${customer.name} ${customer.phone}`;
      els.customerLookupResults.classList.add('hidden');
      switchView('dashboard');
    });
  }
}

function formValues(form) {
  return Object.fromEntries(new FormData(form).entries());
}

async function submitIntake(event) {
  event.preventDefault();
  els.formMessage.textContent = '';
  try {
    const payload = formValues(els.intakeForm);
    await request('/api/workorders', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    els.formMessage.textContent = '工单已创建，并已归入对应客户档案';
    state.selectedLookupCustomerId = null;
    els.customerId.value = '';
    els.customerLookup.value = '';
    els.customerMatchHint.textContent = '';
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
  const customerLink = event.target.closest('.customer-link');
  if (customerLink) {
    event.preventDefault();
    const id = customerLink.dataset.customerId;
    if (id) {
      switchView('customers');
      loadCustomerProfile(id);
    }
    return;
  }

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
    if (state.currentView === 'customers' && state.currentCustomerId) {
      await loadCustomerProfile(state.currentCustomerId);
    }
  } catch (error) {
    alert(error.message);
  } finally {
    els.dialogSubmitBtn.disabled = false;
  }
}

async function performLookup(q) {
  if (!q || q.length < 1) {
    els.customerLookupResults.classList.add('hidden');
    return;
  }
  const results = await request(`/api/customers/search?q=${encodeURIComponent(q)}`);
  if (!results.length) {
    els.customerLookupResults.innerHTML = '<div class="lookup-item">未找到匹配客户，将在提交时按下方信息新建</div>';
    els.customerLookupResults.classList.remove('hidden');
    return;
  }
  els.customerLookupResults.innerHTML = results.map(c => `
    <div class="lookup-item" data-customer-id="${escapeHtml(c.id)}" data-name="${escapeHtml(c.name)}" data-phone="${escapeHtml(c.phone)}">
      <strong>${escapeHtml(c.name)}</strong><small>${escapeHtml(c.phone)}</small>
    </div>
  `).join('');
  els.customerLookupResults.classList.remove('hidden');
}

function handleLookupResultClick(event) {
  const item = event.target.closest('.lookup-item[data-customer-id]');
  if (!item) return;
  const id = item.dataset.customerId;
  const name = item.dataset.name;
  const phone = item.dataset.phone;
  state.selectedLookupCustomerId = id;
  els.customerId.value = id;
  els.customerNameInput.value = name;
  els.customerPhoneInput.value = phone;
  els.customerLookup.value = `${name} ${phone}`;
  els.customerMatchHint.textContent = `已命中客户：${name} ${phone}，新工单将归入该客户档案，不重复创建。`;
  els.customerLookupResults.classList.add('hidden');
}

function clearLookupIfEditing() {
  if (state.selectedLookupCustomerId) {
    state.selectedLookupCustomerId = null;
    els.customerId.value = '';
    els.customerMatchHint.textContent = '';
  }
}

els.navTabs.forEach(tab => {
  tab.addEventListener('click', () => switchView(tab.dataset.view));
});

els.refreshBtn.addEventListener('click', async () => {
  if (state.currentView === 'dashboard') {
    await loadDashboard();
  } else {
    if (state.currentCustomerId) {
      await loadCustomerProfile(state.currentCustomerId);
    } else {
      await loadCustomers();
    }
  }
});

els.statusFilter.addEventListener('change', event => {
  state.statusFilter = event.target.value;
  renderOrders();
});

els.intakeForm.addEventListener('submit', submitIntake);
els.orderList.addEventListener('click', handleOrderAction);
els.actionForm.addEventListener('submit', submitAction);
els.closeDialogBtn.addEventListener('click', () => els.actionDialog.close());
els.dialogCancelBtn.addEventListener('click', () => els.actionDialog.close());

els.customerLookup.addEventListener('input', event => {
  clearLookupIfEditing();
  clearTimeout(state.lookupSearchTimer);
  const q = event.target.value.trim();
  state.lookupSearchTimer = setTimeout(() => performLookup(q), 200);
});

els.customerLookup.addEventListener('focus', event => {
  const q = event.target.value.trim();
  if (q) performLookup(q);
});

els.customerLookupResults.addEventListener('click', handleLookupResultClick);

document.addEventListener('click', event => {
  if (!event.target.closest('.customer-lookup')) {
    els.customerLookupResults.classList.add('hidden');
  }
});

els.customerNameInput.addEventListener('input', clearLookupIfEditing);
els.customerPhoneInput.addEventListener('input', clearLookupIfEditing);

els.customerSearchInput.addEventListener('input', event => {
  clearTimeout(state.listSearchTimer);
  state.listSearchTimer = setTimeout(renderCustomerList, 150);
});

els.customerList.addEventListener('click', event => {
  const row = event.target.closest('[data-customer-id]');
  if (!row) return;
  loadCustomerProfile(row.dataset.customerId);
});

els.backToCustomerList.addEventListener('click', () => {
  state.currentCustomerId = null;
  state.customerProfile = null;
  els.customerProfileView.classList.add('hidden');
  els.customerListView.classList.remove('hidden');
  loadCustomers();
});

loadDashboard().catch(error => {
  els.orderList.innerHTML = `<div class="empty">${escapeHtml(error.message)}</div>`;
});
