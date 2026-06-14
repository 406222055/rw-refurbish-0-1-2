# rw-refurbish 二手设备翻新工单系统

`rw-refurbish` 是一个面向二手数码设备回收、翻新和再交付的小型全栈 Web 应用。当前版本按最小闭环实现：登记设备、诊断问题、保存报价、客户确认、记录翻新、质检通过、交付完成。

## 目录结构

```text
rw-refurbish/
  frontend/              前端页面
    index.html
    styles.css
    app.js
  backend/               Node.js 后端服务
    server.js
    package.json
    data/store.json      启动后自动生成的本地数据
  schema.sql             关系型数据库建表脚本
  README.md
```

## 启动方式

进入后端目录启动服务：

```bash
cd rw-refurbish/backend
npm start
```

启动后访问：

```text
http://localhost:4190
```

如需修改端口：

```powershell
$env:PORT=4198; npm start
```

## 主要功能

- 工单看板：查看全部工单、待诊断、翻新中、待交付、报价金额和预计毛利。
- 设备登记：保存客户、设备、来源、外观等级、附件和优先级。
- 诊断记录：记录故障描述、诊断结果和处理技师。
- 翻新报价：按明细保存成本和报价，客户确认后进入待翻新。
- 翻新处理：记录处理内容、操作人和工时。
- 质检交付：质检通过后进入待交付，最后登记接收人和交付方式。

## 数据说明

当前版本使用 `backend/data/store.json` 做本地持久化，适合原型验证和单机演示。`schema.sql` 已提供客户、设备、工单、诊断、报价、报价明细、翻新记录、质检和交付表，后续可以迁移到 SQLite、MySQL 或 PostgreSQL。

## 注意事项

- 当前版本未接入登录和角色权限，不建议直接暴露到公网。
- 本地 JSON 存储没有并发写保护，适合单人试用。
- 前端由后端同源托管，不需要单独启动前端服务。
