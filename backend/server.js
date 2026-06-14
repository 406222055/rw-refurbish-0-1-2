const http = require('http');
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');

const PORT = Number(process.env.PORT || 4190);
const DATA_FILE = path.join(__dirname, 'data', 'store.json');
const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');

const statusLabels = {
  intake: '待诊断',
  quoted: '待确认',
  approved: '待翻新',
  refurbishing: '翻新中',
  qc: '待质检',
  ready: '待交付',
  delivered: '已交付',
  cancelled: '已取消'
};

function buildDefaultCustomers() {
  return [
    {
      id: 'cust-demo-001',
      name: '林知远',
      phone: '13800001111',
      createdAt: '2026-06-10T08:00:00.000Z'
    },
    {
      id: 'cust-demo-002',
      name: '唐予',
      phone: '13900002222',
      createdAt: '2026-06-12T08:00:00.000Z'
    }
  ];
}

const defaultStore = {
  customers: buildDefaultCustomers(),
  workOrders: [
    {
      id: 'wo-demo-001',
      orderNo: 'RW20260614001',
      status: 'refurbishing',
      priority: 'urgent',
      source: '门店回收',
      createdAt: '2026-06-14T09:20:00.000Z',
      updatedAt: '2026-06-14T10:50:00.000Z',
      customerId: 'cust-demo-001',
      customer: {
        name: '林知远',
        phone: '13800001111'
      },
      device: {
        category: '笔记本电脑',
        brand: 'Lenovo',
        model: 'ThinkPad T14',
        serialNo: 'PF3R0019',
        appearance: 'B级',
        accessories: '电源适配器'
      },
      diagnosis: {
        fault: '电池衰减明显，C面轻微磨损，键盘两枚键帽松动。',
        result: '更换电池和键帽，清灰后可进入二次销售。',
        technician: '周岚',
        checkedAt: '2026-06-14T10:10:00.000Z'
      },
      quote: {
        items: [
          { name: '电池更换', cost: 260, price: 420 },
          { name: '键帽与清洁', cost: 40, price: 120 }
        ],
        costTotal: 300,
        priceTotal: 540,
        confirmed: true,
        confirmedAt: '2026-06-14T10:35:00.000Z'
      },
      refurbishments: [
        {
          id: 'rf-demo-001',
          content: '已完成拆机清灰，电池到货后继续处理。',
          operator: '陈一',
          hours: 1.5,
          createdAt: '2026-06-14T10:50:00.000Z'
        }
      ],
      qualityCheck: null,
      delivery: null
    },
    {
      id: 'wo-demo-002',
      orderNo: 'RW20260614002',
      status: 'ready',
      priority: 'normal',
      source: '线上寄修',
      createdAt: '2026-06-13T07:30:00.000Z',
      updatedAt: '2026-06-14T08:40:00.000Z',
      customerId: 'cust-demo-002',
      customer: {
        name: '唐予',
        phone: '13900002222'
      },
      device: {
        category: '手机',
        brand: 'Apple',
        model: 'iPhone 13',
        serialNo: 'F17X2JQ2Q05D',
        appearance: 'C级',
        accessories: '无'
      },
      diagnosis: {
        fault: '屏幕划痕、尾插接触不稳、电池健康度 78%。',
        result: '更换尾插与电池，外观抛光后可出库。',
        technician: '周岚',
        checkedAt: '2026-06-13T09:10:00.000Z'
      },
      quote: {
        items: [
          { name: '尾插组件', cost: 90, price: 180 },
          { name: '电池', cost: 140, price: 260 },
          { name: '外观清洁抛光', cost: 30, price: 90 }
        ],
        costTotal: 260,
        priceTotal: 530,
        confirmed: true,
        confirmedAt: '2026-06-13T10:00:00.000Z'
      },
      refurbishments: [
        {
          id: 'rf-demo-002',
          content: '尾插、电池已更换，整机充放电正常。',
          operator: '罗立',
          hours: 2,
          createdAt: '2026-06-13T16:10:00.000Z'
        }
      ],
      qualityCheck: {
        result: 'pass',
        inspector: '秦望',
        notes: '屏幕触控、相机、充电、Wi-Fi 和通话测试通过。',
        checkedAt: '2026-06-14T08:40:00.000Z'
      },
      delivery: null
    }
  ]
};

function migrateStore(store) {
  let changed = false;
  if (!store.customers) {
    store.customers = [];
    changed = true;
  }
  store.workOrders = store.workOrders || [];
  for (const order of store.workOrders) {
    if (!order.customerId && order.customer) {
      const phone = String(order.customer.phone || '').trim();
      const name = String(order.customer.name || '').trim();
      let cust = store.customers.find(c => String(c.phone || '').trim() === phone && phone);
      if (!cust) {
        cust = {
          id: `cust-${randomUUID()}`,
          name,
          phone,
          createdAt: order.createdAt || nowIso()
        };
        store.customers.push(cust);
      }
      order.customerId = cust.id;
      changed = true;
    }
    if (!order.customer && order.customerId) {
      const cust = store.customers.find(c => c.id === order.customerId);
      if (cust) {
        order.customer = { name: cust.name, phone: cust.phone };
        changed = true;
      }
    }
  }
  return changed;
}

function ensureStore() {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(defaultStore, null, 2));
    return;
  }
  const store = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  if (migrateStore(store)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2));
  }
}

function readStore() {
  ensureStore();
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}

function writeStore(store) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2));
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

function sendError(res, statusCode, message) {
  sendJson(res, statusCode, { error: message });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error('请求内容过大'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!body) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(body));
      } catch (error) {
        reject(new Error('JSON 格式不正确'));
      }
    });
  });
}

function required(payload, fields) {
  const missing = fields.filter(field => !String(payload[field] || '').trim());
  if (missing.length) {
    throw new Error(`缺少必填字段：${missing.join(', ')}`);
  }
}

function asNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function nowIso() {
  return new Date().toISOString();
}

function nextOrderNo(store) {
  const day = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  const count = store.workOrders.filter(item => item.orderNo.startsWith(`RW${day}`)).length + 1;
  return `RW${day}${String(count).padStart(3, '0')}`;
}

function getWorkOrder(store, id) {
  return store.workOrders.find(item => item.id === id);
}

function getCustomer(store, id) {
  return store.customers.find(item => item.id === id);
}

function findCustomerByPhone(store, phone) {
  const p = String(phone || '').trim();
  if (!p) return null;
  return store.customers.find(item => String(item.phone || '').trim() === p);
}

function searchCustomers(store, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];
  return store.customers
    .filter(c =>
      String(c.name || '').toLowerCase().includes(q) ||
      String(c.phone || '').toLowerCase().includes(q)
    )
    .slice(0, 20);
}

function getCustomerProfile(store, customerId) {
  const customer = getCustomer(store, customerId);
  if (!customer) return null;
  const orders = store.workOrders
    .filter(o => o.customerId === customerId)
    .map(buildOrderView)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

  const deviceSet = new Map();
  for (const order of orders) {
    const key = `${order.device.brand}|${order.device.model}|${order.device.category}`;
    if (!deviceSet.has(key)) {
      deviceSet.set(key, {
        brand: order.device.brand,
        model: order.device.model,
        category: order.device.category,
        serialNo: order.device.serialNo,
        count: 0
      });
    }
    deviceSet.get(key).count++;
  }
  const devices = Array.from(deviceSet.values());

  const active = orders.filter(item => !['delivered', 'cancelled'].includes(item.status));
  const quotedAmount = orders.reduce((sum, item) => sum + (item.quote?.priceTotal || 0), 0);
  const grossProfit = orders.reduce((sum, item) => sum + item.grossProfit, 0);
  const delivered = orders.filter(o => o.status === 'delivered');

  const deliveries = delivered.map(o => ({
    orderNo: o.orderNo,
    device: o.device,
    deliveredAt: o.delivery?.deliveredAt,
    receiver: o.delivery?.receiver,
    method: o.delivery?.method,
    notes: o.delivery?.notes,
    diagnosis: o.diagnosis?.result,
    quote: o.quote
  }));

  return {
    customer,
    stats: {
      totalOrders: orders.length,
      activeOrders: active.length,
      deliveredOrders: delivered.length,
      cancelledOrders: orders.filter(o => o.status === 'cancelled').length,
      quotedAmount,
      grossProfit,
      deviceCount: devices.length
    },
    devices,
    deliveries,
    orders
  };
}

function quoteTotals(items) {
  return items.reduce((totals, item) => {
    totals.costTotal += item.cost;
    totals.priceTotal += item.price;
    return totals;
  }, { costTotal: 0, priceTotal: 0 });
}

function normalizeQuoteItems(items) {
  const rows = Array.isArray(items) ? items : [];
  const normalized = rows
    .map(item => ({
      name: String(item.name || '').trim(),
      cost: Math.max(0, asNumber(item.cost)),
      price: Math.max(0, asNumber(item.price))
    }))
    .filter(item => item.name && item.price > 0);

  if (!normalized.length) {
    throw new Error('至少需要一条报价明细');
  }

  return normalized;
}

function buildOrderView(order) {
  const quote = order.quote || { costTotal: 0, priceTotal: 0 };
  return {
    ...order,
    statusLabel: statusLabels[order.status] || order.status,
    grossProfit: quote.priceTotal - quote.costTotal,
    canDiagnose: order.status === 'intake',
    canQuote: ['intake', 'quoted'].includes(order.status) && Boolean(order.diagnosis),
    canApprove: order.status === 'quoted' && order.quote && !order.quote.confirmed,
    canRefurbish: ['approved', 'refurbishing'].includes(order.status),
    canQualityCheck: ['refurbishing', 'qc'].includes(order.status) && order.refurbishments.length > 0,
    canDeliver: order.status === 'ready'
  };
}

function getDashboard(store) {
  const orders = store.workOrders
    .slice()
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    .map(buildOrderView);
  const active = orders.filter(item => !['delivered', 'cancelled'].includes(item.status));
  const quotedAmount = orders.reduce((sum, item) => sum + (item.quote?.priceTotal || 0), 0);
  const grossProfit = orders.reduce((sum, item) => sum + item.grossProfit, 0);

  return {
    statuses: statusLabels,
    stats: {
      total: orders.length,
      pendingDiagnosis: orders.filter(item => item.status === 'intake').length,
      inRefurbishment: orders.filter(item => ['approved', 'refurbishing', 'qc'].includes(item.status)).length,
      ready: orders.filter(item => item.status === 'ready').length,
      quotedAmount,
      grossProfit
    },
    active,
    orders
  };
}

function findOrCreateCustomer(store, payload) {
  const phone = String(payload.customerPhone || '').trim();
  const name = String(payload.customerName || '').trim();
  let customer = null;
  if (payload.customerId) {
    customer = getCustomer(store, payload.customerId);
  }
  if (!customer && phone) {
    customer = findCustomerByPhone(store, phone);
  }
  if (!customer) {
    customer = {
      id: `cust-${randomUUID()}`,
      name,
      phone,
      createdAt: nowIso()
    };
    store.customers.push(customer);
  } else if (name && customer.name !== name) {
    customer.name = name;
  }
  return customer;
}

function createWorkOrder(store, payload) {
  required(payload, ['customerName', 'customerPhone', 'category', 'brand', 'model', 'appearance']);
  const customer = findOrCreateCustomer(store, payload);
  const now = nowIso();
  const order = {
    id: `wo-${randomUUID()}`,
    orderNo: nextOrderNo(store),
    status: 'intake',
    priority: payload.priority || 'normal',
    source: String(payload.source || '门店回收').trim(),
    createdAt: now,
    updatedAt: now,
    customerId: customer.id,
    customer: {
      name: customer.name,
      phone: customer.phone
    },
    device: {
      category: String(payload.category).trim(),
      brand: String(payload.brand).trim(),
      model: String(payload.model).trim(),
      serialNo: String(payload.serialNo || '').trim(),
      appearance: String(payload.appearance).trim(),
      accessories: String(payload.accessories || '无').trim()
    },
    diagnosis: null,
    quote: null,
    refurbishments: [],
    qualityCheck: null,
    delivery: null
  };
  store.workOrders.push(order);
  return buildOrderView(order);
}

function addDiagnosis(order, payload) {
  required(payload, ['fault', 'result', 'technician']);
  order.diagnosis = {
    fault: String(payload.fault).trim(),
    result: String(payload.result).trim(),
    technician: String(payload.technician).trim(),
    checkedAt: nowIso()
  };
  if (order.status === 'intake') {
    order.status = 'quoted';
  }
  order.updatedAt = nowIso();
}

function saveQuote(order, payload) {
  if (!order.diagnosis) {
    throw new Error('请先完成诊断再报价');
  }
  const items = normalizeQuoteItems(payload.items);
  const totals = quoteTotals(items);
  order.quote = {
    items,
    ...totals,
    confirmed: false,
    confirmedAt: null
  };
  order.status = 'quoted';
  order.updatedAt = nowIso();
}

function confirmQuote(order) {
  if (!order.quote) {
    throw new Error('请先保存报价');
  }
  order.quote.confirmed = true;
  order.quote.confirmedAt = nowIso();
  order.status = 'approved';
  order.updatedAt = nowIso();
}

function addRefurbishment(order, payload) {
  if (!order.quote?.confirmed) {
    throw new Error('客户确认报价后才能开始翻新');
  }
  required(payload, ['content', 'operator']);
  order.refurbishments.push({
    id: `rf-${randomUUID()}`,
    content: String(payload.content).trim(),
    operator: String(payload.operator).trim(),
    hours: Math.max(0, asNumber(payload.hours)),
    createdAt: nowIso()
  });
  order.status = 'refurbishing';
  order.updatedAt = nowIso();
}

function qualityCheck(order, payload) {
  if (!order.refurbishments.length) {
    throw new Error('请先记录翻新动作再质检');
  }
  required(payload, ['result', 'inspector']);
  order.qualityCheck = {
    result: payload.result === 'fail' ? 'fail' : 'pass',
    inspector: String(payload.inspector).trim(),
    notes: String(payload.notes || '').trim(),
    checkedAt: nowIso()
  };
  order.status = order.qualityCheck.result === 'pass' ? 'ready' : 'refurbishing';
  order.updatedAt = nowIso();
}

function deliver(order, payload) {
  if (order.status !== 'ready') {
    throw new Error('质检通过后才能交付');
  }
  required(payload, ['receiver', 'method']);
  order.delivery = {
    receiver: String(payload.receiver).trim(),
    method: String(payload.method).trim(),
    notes: String(payload.notes || '').trim(),
    deliveredAt: nowIso()
  };
  order.status = 'delivered';
  order.updatedAt = nowIso();
}

function cancelOrder(order, payload) {
  if (order.status === 'delivered') {
    throw new Error('已交付工单不能取消');
  }
  order.status = 'cancelled';
  order.cancelReason = String(payload.reason || '手动取消').trim();
  order.updatedAt = nowIso();
}

async function handleApi(req, res, pathname) {
  const store = readStore();

  if (req.method === 'GET' && pathname === '/api/dashboard') {
    sendJson(res, 200, getDashboard(store));
    return;
  }

  if (req.method === 'GET' && pathname.startsWith('/api/customers/search')) {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const results = searchCustomers(store, url.searchParams.get('q'));
    sendJson(res, 200, results);
    return;
  }

  if (req.method === 'GET' && pathname === '/api/customers') {
    const list = store.customers
      .slice()
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .map(c => {
        const orders = store.workOrders.filter(o => o.customerId === c.id);
        return {
          ...c,
          orderCount: orders.length,
          lastOrderAt: orders.length
            ? orders.reduce((latest, o) => (o.updatedAt > latest ? o.updatedAt : latest), orders[0].updatedAt)
            : null
        };
      });
    sendJson(res, 200, list);
    return;
  }

  const customerMatch = pathname.match(/^\/api\/customers\/([^/]+)$/);
  if (customerMatch && req.method === 'GET') {
    const profile = getCustomerProfile(store, customerMatch[1]);
    if (!profile) {
      sendError(res, 404, '客户不存在');
      return;
    }
    sendJson(res, 200, profile);
    return;
  }

  if (req.method === 'POST' && pathname === '/api/workorders') {
    const payload = await readBody(req);
    const order = createWorkOrder(store, payload);
    writeStore(store);
    sendJson(res, 201, order);
    return;
  }

  const match = pathname.match(/^\/api\/workorders\/([^/]+)(?:\/([^/]+))?$/);
  if (!match) {
    sendError(res, 404, '接口不存在');
    return;
  }

  const [, id, action] = match;
  const order = getWorkOrder(store, id);
  if (!order) {
    sendError(res, 404, '工单不存在');
    return;
  }

  if (req.method === 'GET' && !action) {
    sendJson(res, 200, buildOrderView(order));
    return;
  }

  if (req.method !== 'POST') {
    sendError(res, 405, '请求方法不支持');
    return;
  }

  const payload = await readBody(req);
  if (action === 'diagnosis') addDiagnosis(order, payload);
  else if (action === 'quote') saveQuote(order, payload);
  else if (action === 'approve') confirmQuote(order);
  else if (action === 'refurbishment') addRefurbishment(order, payload);
  else if (action === 'quality-check') qualityCheck(order, payload);
  else if (action === 'deliver') deliver(order, payload);
  else if (action === 'cancel') cancelOrder(order, payload);
  else {
    sendError(res, 404, '工单动作不存在');
    return;
  }

  writeStore(store);
  sendJson(res, 200, buildOrderView(order));
}

function contentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml; charset=utf-8'
  }[ext] || 'application/octet-stream';
}

function serveStatic(req, res, pathname) {
  const safePath = pathname === '/' ? '/index.html' : pathname;
  const filePath = path.normalize(path.join(FRONTEND_DIR, safePath));
  if (!filePath.startsWith(FRONTEND_DIR)) {
    sendError(res, 403, '访问被拒绝');
    return;
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      sendError(res, 404, '页面不存在');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType(filePath) });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname.startsWith('/api/')) {
      await handleApi(req, res, url.pathname);
      return;
    }
    serveStatic(req, res, url.pathname);
  } catch (error) {
    sendError(res, 400, error.message || '请求处理失败');
  }
});

ensureStore();
server.listen(PORT, () => {
  console.log(`rw-refurbish server running at http://localhost:${PORT}`);
});
