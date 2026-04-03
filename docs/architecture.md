# Clawhouse 架构设计文档

> 分布式 AI Agent 统一入口与动态 UI 框架

**版本**: 2.0  
**更新日期**: 2026-04-03

---

## 1. 概述

### 1.1 项目定位

Clawhouse 是一个为分布式 AI Agent 构建的统一入口系统，解决两个核心问题：

1. **交互承载能力**：超越聊天框，支持仪表盘、表单、工作流等丰富的 UI 形式
2. **统一入口**：聚合分布在 VPS、台式机、笔记本等多设备上的 Agent

### 1.2 核心特性

| 特性 | 说明 |
|------|------|
| **动态 UI** | Agent 可运行时创建前端界面，无需重启或手动部署 |
| **服务发现** | Control Plane 集中管理节点注册与应用注册 |
| **实时同步** | WebSocket 推送节点/应用变化，UI 自动更新 |
| **Tailscale 组网** | 零配置跨网络穿透，节点间 P2P 直连 |

---

## 2. 架构设计

### 2.1 系统架构图

```
┌────────────────────────────────────────────────────────────────────┐
│                         User Interfaces                             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐             │
│  │   Web App    │  │  Mobile App  │  │  Desktop App │             │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘             │
└─────────┼─────────────────┼─────────────────┼─────────────────────┘
          │                 │                 │
          └─────────────────┼─────────────────┘
                            │ HTTPS + WebSocket
                            ▼
                  ┌─────────────────────┐
                  │    Control Plane    │
                  │  (Registry + Sync)  │
                  │  Port: 9000         │
                  │                     │
                  │  ┌───────────────┐  │
                  │  │ Node Registry │  │
                  │  ├───────────────┤  │
                  │  │  UI Registry  │  │
                  │  ├───────────────┤  │
                  │  │ WebSocket Hub │  │
                  │  └───────────────┘  │
                  └──────────┬──────────┘
                             │ Tailscale Network (100.x.x.x)
          ┌──────────────────┼──────────────────┐
          │                  │                  │
          ▼                  ▼                  ▼
┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐
│   Agent Node #1 │ │   Agent Node #2 │ │   Agent Node #3 │
│   VPS           │ │   Desktop       │ │   Laptop        │
│   100.87.62.75  │ │   100.92.45.12  │ │   100.78.33.89  │
│   Port: 8765    │ │   Port: 8765    │ │   Port: 8765    │
│                 │ │                 │ │                 │
│ ┌─────────────┐ │ │ ┌─────────────┐ │ │ ┌─────────────┐ │
│ │ Agent Core  │ │ │ │ Agent Core  │ │ │ │ Agent Core  │ │
│ │ (LLM Core)  │ │ │ │ (LLM Core)  │ │ │ │ (LLM Core)  │ │
│ └──────┬──────┘ │ │ └──────┬──────┘ │ │ └──────┬──────┘ │
│        │        │ │        │        │ │        │        │
│ ┌──────▼──────┐ │ │ ┌──────▼──────┐ │ │ ┌──────▼──────┐ │
│ │ UI Runtime  │ │ │ │ UI Runtime  │ │ │ │ UI Runtime  │ │
│ │             │ │ │ │             │ │ │ │             │ │
│ │ - HTTP Srv  │ │ │ │ - HTTP Srv  │ │ │ │ - HTTP Srv  │ │
│ │ - App Mgr   │ │ │ │ - App Mgr   │ │ │ │ - App Mgr   │ │
│ │ - CP Client │ │ │ │ - CP Client │ │ │ │ - CP Client │ │
│ └─────────────┘ │ │ └─────────────┘ │ │ └─────────────┘ │
└─────────────────┘ └─────────────────┘ └─────────────────┘
```

### 2.2 组件职责

#### Control Plane（控制平面）

| 职责 | 说明 |
|------|------|
| **节点注册** | 接收 Agent Node 的注册请求，分配节点 ID |
| **节点心跳** | 定期检测节点存活，超时标记为离线 |
| **UI 注册** | 记录每个节点上的应用列表 |
| **状态同步** | 通过 WebSocket 向 Launcher 推送事件 |
| **数据存储** | SQLite 持久化注册信息 |

**部署建议**：
- 部署在常开节点（VPS 或家庭服务器）
- 固定 Tailscale IP，便于其他节点连接
- 端口：9000（HTTP）、9001（WebSocket）

#### Agent Node（代理节点）

| 职责 | 说明 |
|------|------|
| **Agent 集成** | 运行 LLM Agent（Claude Code、OpenClaw 等） |
| **UI Runtime** | HTTP 服务器，提供应用托管 |
| **应用管理** | 支持运行时注册/注销应用 |
| **CP 客户端** | 向 Control Plane 注册并发送心跳 |

**部署建议**：
- 每台设备运行一个实例
- 自动加入 Tailscale 网络
- 端口：8765（默认）

#### Launcher（启动器）

| 职责 | 说明 |
|------|------|
| **节点发现** | 从 Control Plane 获取可用节点列表 |
| **应用展示** | 渲染应用卡片网格 |
| **应用容器** | 在 iframe 中加载应用 |
| **状态订阅** | WebSocket 接收实时推送 |

**部署建议**：
- 可独立部署为静态网站
- 可嵌入现有系统
- 支持 PWA 离线访问

---

## 3. 协议设计

### 3.1 Control Plane API

#### 节点注册

```http
POST /api/nodes/register
Host: <control-plane-ip>:9000
Content-Type: application/json

{
  "nodeId": "<unique-node-id>",
  "name": "<human-readable-name>",
  "tailscaleIp": "<node-tailscale-ip>",
  "port": 8765,
  "capabilities": ["chat", "code-exec", "file-edit"],
  "authToken": "<optional-auth-token>"
}
```

响应：
```json
{
  "success": true,
  "nodeId": "<unique-node-id>",
  "registeredAt": "2026-04-03T10:00:00Z",
  "heartbeatInterval": 30
}
```

#### 节点心跳

```http
POST /api/nodes/heartbeat
Host: <control-plane-ip>:9000
Content-Type: application/json

{
  "nodeId": "<node-id>",
  "status": "online",
  "activeApps": ["app-1", "app-2"],
  "timestamp": "2026-04-03T10:05:00Z"
}
```

响应：
```json
{
  "success": true,
  "nextHeartbeat": 30
}
```

#### 获取节点列表

```http
GET /api/nodes
Host: <control-plane-ip>:9000
```

响应：
```json
{
  "success": true,
  "nodes": [
    {
      "nodeId": "vps-001",
      "name": "OpenClaw on VPS",
      "tailscaleIp": "100.87.62.75",
      "port": 8765,
      "status": "online",
      "lastSeen": "2026-04-03T10:05:00Z",
      "capabilities": ["chat", "code-exec"],
      "apps": [
        {"appId": "todo", "title": "Todo List", "icon": "📝"},
        {"appId": "monitor", "title": "System Monitor", "icon": "📊"}
      ]
    }
  ]
}
```

### 3.2 UI 注册协议

```http
POST /api/ui/register
Host: <control-plane-ip>:9000
Content-Type: application/json

{
  "nodeId": "<node-id>",
  "appId": "<app-unique-id>",
  "title": "<app-title>",
  "icon": "<emoji-or-url>",
  "route": "/app/<app-id>",
  "meta": {
    "description": "<app-description>",
    "category": "dashboard|form|workflow|chat",
    "dynamic": true,
    "createdAt": "2026-04-03T10:00:00Z"
  }
}
```

响应：
```json
{
  "success": true,
  "registeredAt": "2026-04-03T10:00:00Z"
}
```

### 3.3 UI 注销协议

```http
POST /api/ui/unregister
Host: <control-plane-ip>:9000
Content-Type: application/json

{
  "nodeId": "<node-id>",
  "appId": "<app-unique-id>"
}
```

### 3.4 WebSocket 协议

#### 连接建立

```javascript
const ws = new WebSocket(`ws://${controlPlaneIp}:9001/ws`);
```

#### 订阅事件

```json
{
  "type": "subscribe",
  "payload": {
    "topics": ["nodes", "ui"]
  }
}
```

#### 推送事件

节点上线：
```json
{
  "type": "node:online",
  "timestamp": "2026-04-03T10:00:00Z",
  "payload": {
    "nodeId": "vps-001",
    "name": "OpenClaw on VPS",
    "tailscaleIp": "100.87.62.75"
  }
}
```

节点离线：
```json
{
  "type": "node:offline",
  "timestamp": "2026-04-03T10:00:00Z",
  "payload": {
    "nodeId": "vps-001"
  }
}
```

应用注册：
```json
{
  "type": "ui:registered",
  "timestamp": "2026-04-03T10:00:00Z",
  "payload": {
    "nodeId": "vps-001",
    "app": {
      "appId": "stock-monitor",
      "title": "Stock Monitor",
      "icon": "📈"
    }
  }
}
```

应用注销：
```json
{
  "type": "ui:unregistered",
  "timestamp": "2026-04-03T10:00:00Z",
  "payload": {
    "nodeId": "vps-001",
    "appId": "temp-task"
  }
}
```

---

## 4. UI Runtime 设计

### 4.1 动态 UI 生成流程

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│    User     │    │   Agent     │    │ UI Runtime  │    │   Control   │
│  (Request)  │    │   (Core)    │    │   (Server)  │    │    Plane    │
└──────┬──────┘    └──────┬──────┘    └──────┬──────┘    └──────┬──────┘
       │                  │                  │                  │
       │ "帮我做个股票监控" │                  │                  │
       │─────────────────>│                  │                  │
       │                  │                  │                  │
       │                  │ 1. 生成 HTML/JS  │                  │
       │                  │ 2. 创建路由      │                  │
       │                  │─────────────────>│                  │
       │                  │                  │                  │
       │                  │                  │ 3. POST /ui/register
       │                  │                  │─────────────────>│
       │                  │                  │                  │
       │                  │                  │                  │ 4. WS 推送
       │                  │                  │                  │ ──────> Launcher
       │                  │                  │                  │
       │ <──────────────────────────────────────────────────────────
       │ "已创建股票监控面板，点击访问"
       │
       │ 用户点击 → iframe 加载 http://node-ip:8765/app/stock-monitor
```

### 4.2 UI Runtime API

Agent Node 暴露给 Agent Core 的接口：

```javascript
// UI Runtime 模块
const uiRuntime = {
  // 注册应用
  async registerApp(config) {
    // config = { appId, title, icon, route, handler, meta }
    // 1. 注册路由到 HTTP 服务器
    // 2. 发送 POST /api/ui/register 到 Control Plane
  },

  // 注销应用
  async unregisterApp(appId) {
    // 1. 移除路由
    // 2. 发送 POST /api/ui/unregister 到 Control Plane
  },

  // 获取应用列表
  getApps() {
    return Array.from(apps.values());
  }
};
```

### 4.3 应用处理器接口

```javascript
// 应用模块示例
module.exports = {
  // 必须实现 handle 方法
  handle(req, res, path) {
    // path: 请求路径 (如 "index.html", "api/data", "static/style.css")
    
    if (path === 'api' && req.method === 'POST') {
      // 处理 API 请求
      return;
    }
    
    // 返回 HTML 页面
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(generateHTML());
  }
};
```

---

## 5. 网络层设计

### 5.1 Tailscale 配置

所有节点必须接入同一 Tailscale 网络：

```bash
# 安装 Tailscale
curl -fsSL https://tailscale.com/install.sh | sh

# 启动并加入网络
tailscale up --accept-routes

# 获取本机 Tailscale IP
tailscale ip

# 查看网络中的其他节点
tailscale status
```

### 5.2 网络拓扑

```
                    Tailscale Network
                    100.x.x.x/16
                    ┌─────────────┐
                    │   Tailnet   │
                    │  (Control   │
                    │   Plane)    │
                    └─────────────┘
          ┌───────────────┼───────────────┐
          │               │               │
          ▼               ▼               ▼
    ┌──────────┐   ┌──────────┐   ┌──────────┐
    │ Node #1  │   │ Node #2  │   │ Node #3  │
    │  VPS     │   │ Desktop  │   │ Laptop   │
    │100.87.x  │   │100.92.x  │   │100.78.x  │
    └──────────┘   └──────────┘   └──────────┘
```

### 5.3 通信路径

| 通信对 | 协议 | 端口 | 路径 |
|--------|------|------|------|
| Launcher → Control Plane | HTTPS | 9000 | 直连 |
| Launcher → Control Plane | WebSocket | 9001 | 直连 |
| Agent Node → Control Plane | HTTPS | 9000 | 直连 |
| Launcher → Agent Node | HTTPS | 8765 | 直连 |

所有通信走 Tailscale P2P 直连，不经过中继服务器。

---

## 6. 数据模型

### 6.1 Control Plane 数据库 schema

```sql
-- 节点表
CREATE TABLE nodes (
  node_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tailscale_ip TEXT NOT NULL,
  port INTEGER DEFAULT 8765,
  capabilities TEXT, -- JSON array
  status TEXT CHECK(status IN ('online', 'offline')),
  last_seen TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 应用表
CREATE TABLE apps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  node_id TEXT NOT NULL,
  app_id TEXT NOT NULL,
  title TEXT NOT NULL,
  icon TEXT,
  route TEXT NOT NULL,
  meta TEXT, -- JSON object
  status TEXT CHECK(status IN ('active', 'inactive')),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (node_id) REFERENCES nodes(node_id),
  UNIQUE(node_id, app_id)
);

-- 索引
CREATE INDEX idx_nodes_status ON nodes(status);
CREATE INDEX idx_apps_node ON apps(node_id);
CREATE INDEX idx_apps_status ON apps(status);
```

### 6.2 数据流转

```
Agent Node 注册 ──> Control Plane ──> SQLite
                              │
                              ├──> 内存缓存（快速查询）
                              │
                              └──> WebSocket ──> Launcher
```

---

## 7. 安全设计

### 7.1 认证机制（可选）

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Agent     │     │   Control   │     │    Admin    │
│    Node     │     │    Plane    │     │   Console   │
└──────┬──────┘     └──────┬──────┘     └──────┬──────┘
       │                   │                   │
       │  1. 注册请求      │                   │
       │──────────────────>│                   │
       │                   │                   │
       │  2. 颁发 Token    │                   │
       │<──────────────────│                   │
       │                   │                   │
       │  3. 后续请求携带 Token                 │
       │──────────────────>│                   │
       │                   │                   │
       │                   │  4. 管理 Token    │
       │                   │<──────────────────│
```

### 7.2 Tailscale ACL

在 Tailscale 控制台配置访问控制：

```json
{
  "acls": [
    {"action": "accept", "src": ["tag:launcher"], "dst": ["tag:control-plane:*"]},
    {"action": "accept", "src": ["tag:agent"], "dst": ["tag:control-plane:*"]},
    {"action": "accept", "src": ["tag:launcher"], "dst": ["tag:agent:*"]}
  ]
}
```

### 7.3 数据安全

| 数据类型 | 保护措施 |
|----------|----------|
| 节点通信 | Tailscale 加密（WireGuard） |
| 敏感配置 | 环境变量或加密存储 |
| 用户数据 | 本地存储（IndexedDB），不上传 |

---

## 8. 部署指南

### 8.1 Control Plane 部署

```bash
# 1. 安装依赖
cd control-plane
npm install

# 2. 配置环境变量
export CP_PORT=9000
export CP_WS_PORT=9001
export CP_DB_PATH=./data/registry.db
export CP_AUTH_TOKEN=your-secret-token  # 可选

# 3. 启动服务
node server.js

# 4. 后台运行（生产环境）
pm2 start server.js --name clawhouse-cp
```

### 8.2 Agent Node 部署

```bash
# 1. 安装依赖
cd agent-node
npm install

# 2. 配置环境变量
export NODE_PORT=8765
export NODE_NAME="My Agent"
export CONTROL_PLANE_URL=http://<cp-tailscale-ip>:9000

# 3. 启动服务
node runtime.js

# 4. 后台运行（生产环境）
pm2 start runtime.js --name clawhouse-node
```

### 8.3 Launcher 部署

```bash
# 方式 1: 静态服务器
cd launcher
python3 -m http.server 8080

# 方式 2: 部署到任意静态托管
# - Vercel
# - Netlify
# - GitHub Pages
```

---

## 9. 故障排查

### 9.1 常见问题

**问题：节点无法注册到 Control Plane**

检查清单：
1. 确认 Tailscale 已安装并运行
2. 确认 Control Plane URL 正确（使用 Tailscale IP）
3. 检查防火墙规则
4. 查看 Control Plane 日志

**问题：WebSocket 连接断开**

检查清单：
1. 确认 WS 端口（9001）可访问
2. 检查网络稳定性
3. 实现重连逻辑（指数退避）

**问题：应用无法加载**

检查清单：
1. 确认 Agent Node  HTTP 服务运行
2. 确认 CORS 配置正确
3. 检查浏览器控制台错误

### 9.2 日志位置

| 组件 | 日志位置 |
|------|----------|
| Control Plane | `./logs/cp.log` |
| Agent Node | `./logs/node.log` |
| Launcher | 浏览器开发者工具 |

---

## 10. 性能优化

### 10.1 Control Plane

- 使用连接池管理 SQLite 连接
- WebSocket 消息批量发送（100ms 窗口）
- 内存缓存热点数据（节点列表、应用列表）

### 10.2 Agent Node

- HTTP 服务器使用 keep-alive
- 静态资源缓存（ETag、Last-Modified）
- 应用按需加载

### 10.3 Launcher

- IndexedDB 缓存节点/应用数据
- 虚拟滚动（大量应用时）
- Service Worker 离线缓存

---

## 11. 扩展性设计

### 11.1 水平扩展 Control Plane

```
┌─────────────────┐
│  Load Balancer  │
└────────┬────────┘
         │
   ┌─────┴─────┐
   │           │
   ▼           ▼
┌───────┐   ┌───────┐
│ CP #1 │   │ CP #2 │
└───┬───┘   └───┬───┘
    │           │
    └─────┬─────┘
          │
    ┌─────▼─────┐
    │ Shared DB │
    │ (Postgres)│
    └───────────┘
```

### 11.2 插件系统

未来可扩展：
- 自定义认证提供者
- 自定义存储后端
- 自定义 WebSocket 中间件

---

## 12. 版本历史

| 版本 | 日期 | 变更 |
|------|------|------|
| 1.0 | 2026-03-01 | 初始原型（静态应用） |
| 2.0 | 2026-04-03 | 重构为动态 UI 架构 |
