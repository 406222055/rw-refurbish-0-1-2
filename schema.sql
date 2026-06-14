CREATE TABLE customers (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  phone VARCHAR(40) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE devices (
  id VARCHAR(64) PRIMARY KEY,
  customer_id VARCHAR(64) NOT NULL,
  category VARCHAR(80) NOT NULL,
  brand VARCHAR(80) NOT NULL,
  model VARCHAR(120) NOT NULL,
  serial_no VARCHAR(120),
  appearance VARCHAR(20) NOT NULL,
  accessories VARCHAR(255),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_devices_customer FOREIGN KEY (customer_id) REFERENCES customers(id)
);

CREATE TABLE work_orders (
  id VARCHAR(64) PRIMARY KEY,
  order_no VARCHAR(32) NOT NULL UNIQUE,
  customer_id VARCHAR(64) NOT NULL,
  device_id VARCHAR(64) NOT NULL,
  status VARCHAR(32) NOT NULL,
  priority VARCHAR(20) NOT NULL DEFAULT 'normal',
  source VARCHAR(60) NOT NULL,
  cancel_reason VARCHAR(255),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_work_orders_customer FOREIGN KEY (customer_id) REFERENCES customers(id),
  CONSTRAINT fk_work_orders_device FOREIGN KEY (device_id) REFERENCES devices(id),
  CONSTRAINT ck_work_orders_status CHECK (status IN ('intake', 'quoted', 'approved', 'refurbishing', 'qc', 'ready', 'delivered', 'cancelled'))
);

CREATE INDEX idx_work_orders_status ON work_orders(status);
CREATE INDEX idx_work_orders_updated_at ON work_orders(updated_at);

CREATE TABLE diagnoses (
  id VARCHAR(64) PRIMARY KEY,
  work_order_id VARCHAR(64) NOT NULL UNIQUE,
  fault TEXT NOT NULL,
  result TEXT NOT NULL,
  technician VARCHAR(80) NOT NULL,
  checked_at TIMESTAMP NOT NULL,
  CONSTRAINT fk_diagnoses_work_order FOREIGN KEY (work_order_id) REFERENCES work_orders(id)
);

CREATE TABLE quotes (
  id VARCHAR(64) PRIMARY KEY,
  work_order_id VARCHAR(64) NOT NULL UNIQUE,
  cost_total DECIMAL(12, 2) NOT NULL DEFAULT 0,
  price_total DECIMAL(12, 2) NOT NULL DEFAULT 0,
  confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  confirmed_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_quotes_work_order FOREIGN KEY (work_order_id) REFERENCES work_orders(id)
);

CREATE TABLE quote_items (
  id VARCHAR(64) PRIMARY KEY,
  quote_id VARCHAR(64) NOT NULL,
  name VARCHAR(120) NOT NULL,
  cost DECIMAL(12, 2) NOT NULL DEFAULT 0,
  price DECIMAL(12, 2) NOT NULL DEFAULT 0,
  CONSTRAINT fk_quote_items_quote FOREIGN KEY (quote_id) REFERENCES quotes(id)
);

CREATE INDEX idx_quote_items_quote ON quote_items(quote_id);

CREATE TABLE refurbishment_logs (
  id VARCHAR(64) PRIMARY KEY,
  work_order_id VARCHAR(64) NOT NULL,
  content TEXT NOT NULL,
  operator VARCHAR(80) NOT NULL,
  hours DECIMAL(8, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_refurbishment_logs_work_order FOREIGN KEY (work_order_id) REFERENCES work_orders(id)
);

CREATE INDEX idx_refurbishment_logs_order ON refurbishment_logs(work_order_id);

CREATE TABLE quality_checks (
  id VARCHAR(64) PRIMARY KEY,
  work_order_id VARCHAR(64) NOT NULL UNIQUE,
  result VARCHAR(20) NOT NULL,
  inspector VARCHAR(80) NOT NULL,
  notes TEXT,
  checked_at TIMESTAMP NOT NULL,
  CONSTRAINT fk_quality_checks_work_order FOREIGN KEY (work_order_id) REFERENCES work_orders(id),
  CONSTRAINT ck_quality_checks_result CHECK (result IN ('pass', 'fail'))
);

CREATE TABLE deliveries (
  id VARCHAR(64) PRIMARY KEY,
  work_order_id VARCHAR(64) NOT NULL UNIQUE,
  receiver VARCHAR(80) NOT NULL,
  method VARCHAR(40) NOT NULL,
  notes TEXT,
  delivered_at TIMESTAMP NOT NULL,
  CONSTRAINT fk_deliveries_work_order FOREIGN KEY (work_order_id) REFERENCES work_orders(id)
);

INSERT INTO customers (id, name, phone) VALUES
  ('cust-demo-001', '林知远', '13800001111'),
  ('cust-demo-002', '唐予', '13900002222');

INSERT INTO devices (id, customer_id, category, brand, model, serial_no, appearance, accessories) VALUES
  ('dev-demo-001', 'cust-demo-001', '笔记本电脑', 'Lenovo', 'ThinkPad T14', 'PF3R0019', 'B级', '电源适配器'),
  ('dev-demo-002', 'cust-demo-002', '手机', 'Apple', 'iPhone 13', 'F17X2JQ2Q05D', 'C级', '无');

INSERT INTO work_orders (id, order_no, customer_id, device_id, status, priority, source) VALUES
  ('wo-demo-001', 'RW20260614001', 'cust-demo-001', 'dev-demo-001', 'refurbishing', 'urgent', '门店回收'),
  ('wo-demo-002', 'RW20260614002', 'cust-demo-002', 'dev-demo-002', 'ready', 'normal', '线上寄修');
