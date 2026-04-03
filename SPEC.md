# Clawhouse - AI Agent 统一入口规范 (v2)

> 为分布式 AI Agent 构建的统一入口与动态 UI 框架

---

## 1. 背景与问题

### 1.1 核心问题

**问题一：聊天框的承载能力有限**

当前 AI Agent 主要通过对话界面交互，但许多场景需要：
- 持久化的表单/配置界面
- 可视化仪表盘（监控、统计）
- 交互式工作流（审批、编辑、审批）
- 多步骤任务的进度追踪

聊天框无法提供这些更有表达力的交互形式。

**问题二：Agent 分布零散，缺乏统一入口**

用户通常在多个设备上运行不同的 Agent：
- VPS 上的 OpenClaw
- 台式机上的 Claude Code
- 笔记本上的 Codex
- 家庭服务器上的自定义 Agent

这些 Agent 各自为政，用户需要在多个终端/网页之间切换。

**问题三：AI 无法动态构建 UI**

即使 Agent 有能力生成前端代码，现有架构只能：
- 在聊天框中输出代码片段
- 部署到临时端口，用户难以发现和访问

缺少一个**运行时 UI 注册与发现机制**。

---

## 2. 系统目标

| 目标 | 说明 |
|------|------|
| **统一入口** | 单界面聚合所有设备上的 Agent |
| **动态 UI** | Agent 可根据需求实时创建前端界面 |
| **持久交互** | 超越聊天框，支持表单、仪表盘、工作流等 |
| **零配置网络** | 使用 Tailscale 实现跨设备连通 |
| **精简架构** | 最小化组件，避免过度工程化 |

---

## 3. 核心设计理念

### 3.1 UI 即代码 (UI-as-Code)

Agent 能够动态生成 HTML/JS 界面，并即时注册到系统中。用户无需手动部署。

### 3.2 去中心化 Agent，集中式发现

- Agent 保持独立部署（去中心化）
- 通过 Control Plane 实现服务发现（集中式目录）

### 3.3 推送优于拉取

Launcher 通过 WebSocket 订阅变化，而非轮询。

### 3.4 网络层统一使用 Tailscale

所有组件通信走 Tailscale 网络，避免 NAT 穿透问题。

---

## 4. 新架构设计

### 4.1 架构图

```
┌────────────────────────────────────────────────────────────────────┐
│                           User Devices                              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐             │
│  │   Browser    │  │    Mobile    │  │     CLI      │             │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘             │
└─────────┼─────────────────┼─────────────────┼─────────────────────┘
          │                 │                 │
          └─────────────────┼─────────────────┘
                            │ HTTPS
                            ▼
                  ┌─────────────────────┐
                  │    Control Plane    │
                  │  (Registry + Sync)  │
                  │                     │
                  │  - 服务发现          │
                  │  - UI 注册表          │
                  │  - 状态同步 (WS)     │
                  │  - 认证 (可选)       │
                  └──────────┬──────────┘
                             │ Tailscale Network
          ┌──────────────────┼──────────────────┐
          │                  │                  │
          ▼                  ▼                  ▼
┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐
│   Agent Node #1 │ │   Agent Node #2 │ │   Agent Node #3 │
│   (VPS)         │ │   (Desktop)     │ │   (Laptop)      │
│                 │ │                 │ │                 │
│ ┌─────────────┐ │ │ ┌─────────────┐ │ │ ┌─────────────┐ │
│ │ Agent Core  │ │ │ │ Agent Core  │ │ │ │ Agent Core  │ │
│ │ (Claude/    │ │ │ │ (Claude/    │ │ │ │ (Claude/    │ │
│ │  OpenClaw)  │ │ │ │  Codex)     │ │ │ │  Code)      │ │
│ └──────┬──────┘ │ │ └──────┬──────┘ │ │ └──────┬──────┘ │
│        │        │ │        │        │ │        │        │
│ ┌──────▼──────┐ │ │ ┌──────▼──────┐ │ │ ┌──────▼──────┐ │
│ │ UI Runtime  │ │ │ │ UI Runtime  │ │ │ │ UI Runtime  │ │
│ │ - HTTP Srv  │ │ │ │ - HTTP Srv  │ │ │ │ - HTTP Srv  │ │
│ │ - UI Reg    │ │ │ │ - UI Reg    │ │ │ │ - UI Reg    │ │
│ │ - Apps      │ │ │ │ - Apps      │ │ │ │ - Apps      │ │
│ └─────────────┘ │ │ └─────────────┘ │ │ └─────────────┘ │
└─────────────────┘ └─────────────────┘ └─────────────────┘
```

### 4.2 组件说明

| 组件 | 职责 | 部署位置 |
|------|------|----------|
| **Launcher** | 用户界面，展示所有 Agent 和它们的 UI | 用户浏览器/移动端 |
| **Control Plane** | 服务发现、UI 注册表、状态同步 | 固定节点（VPS 或常开设备） |
| **Agent Node** | 运行 Agent + UI Runtime，提供具体服务 | 各设备（VPS/台式机/笔记本） |

---

## 5. 协议设计

### 5.1 Control Plane API

#### 节点注册

```http
POST /api/nodes/register
Content-Type: application/json

{
  "nodeId": "vps-openclaw-01",
  "name": "OpenClaw on VPS",
  "tailscaleIp": "100.87.62.75",
  "port": 8765,
  "capabilities": ["chat", "code-exec", "file-edit"]
}
```

响应：
```json
{
  "nodeId": "vps-openclaw-01",
  "registeredAt": "2026-04-03T10:00:00Z",
  "heartbeatInterval": 30
}
```

#### 节点心跳

```http
POST /api/nodes/heartbeat
Content-Type: application/json

{
  "nodeId": "vps-openclaw-01",
  "status": "online",
  "activeApps": ["todo", "monitor", "config"]
}
```

#### 获取节点列表

```http
GET /api/nodes
```

响应：
```json
{
  "nodes": [
    {
      "nodeId": "vps-openclaw-01",
      "name": "OpenClaw on VPS",
      "tailscaleIp": "100.87.62.75",
      "port": 8765,
      "status": "online",
      "lastSeen": "2026-04-03T10:05:00Z",
      "capabilities": ["chat", "code-exec", "file-edit"],
      "apps": [
        {"name": "todo", "title": "Todo", "icon": "📝"},
        {"name": "monitor", "title": "Monitor", "icon": "📊"}
      ]
    }
  ]
}
```

### 5.2 UI 注册协议 (Agent → Control Plane)

```http
POST /api/ui/register
Content-Type: application/json

{
  "nodeId": "vps-openclaw-01",
  "appId": "stock-monitor",
  "title": "Stock Monitor",
  "icon": "📈",
  "route": "/app/stock-monitor",
  "meta": {
    "description": "Real-time stock price monitoring",
    "category": "dashboard",
    "dynamic": true
  }
}
```

### 5.3 WebSocket 订阅 (Control Plane → Launcher)

```javascript
// Launcher 连接
const ws = new WebSocket('wss://control-plane/ws/subscribe');

// Control Plane 推送事件
{
  "type": "node:online",      // 节点上线
  "nodeId": "vps-openclaw-01"
}

{
  "type": "app:registered",   // 新应用注册
  "nodeId": "vps-openclaw-01",
  "app": {"name": "stock", "title": "Stock Monitor", "icon": "📈"}
}

{
  "type": "app:removed",      // 应用移除
  "nodeId": "vps-openclaw-01",
  "appId": "temp-task"
}
```

---

## 6. UI Runtime 设计

### 6.1 动态 UI 生成流程

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│    User     │    │   Agent     │    │ UI Runtime  │    │   Control   │
│  (Request)  │    │   (Core)    │    │   (Server)  │    │    Plane    │
└──────┬──────┘    └──────┬──────┘    └──────┬──────┘    └──────┬──────┘
       │                  │                  │                  │
       │ "帮我做个股票监控" │                  │                  │
       │─────────────────>│                  │                  │
       │                  │                  │                  │
       │                  │ 生成 HTML/JS     │                  │
       │                  │ 创建路由         │                  │
       │                  │─────────────────>│                  │
       │                  │                  │                  │
       │                  │                  │ POST /ui/register
       │                  │                  │─────────────────>│
       │                  │                  │                  │
       │                  │                  │                  │ 通过 WS
       │                  │                  │                  │ 推送给
       │                  │                  │                  │ Launcher
       │                  │                  │                  │
       │ <──────────────────────────────────────────────────────
       │ "已创建股票监控面板，点击访问"
       │
       │ 用户点击 → 直接访问 /app/stock-monitor
```

### 6.2 UI Runtime 接口

Agent 调用此接口动态创建 UI：

```javascript
// Agent 代码示例
await uiRuntime.registerApp({
  appId: 'stock-monitor',
  title: 'Stock Monitor',
  icon: '📈',
  handler: {
    handle(req, res, file) {
      // 返回动态生成的 HTML
      res.writeHead(200, {'Content-Type': 'text/html'});
      res.end(generateStockDashboard());
    }
  }
});
```

---

## 7. 网络层设计

### 7.1 Tailscale 配置

所有组件必须接入同一 Tailscale 网络：

```bash
# 所有节点执行
tailscale up --accept-routes

# 获取本机 Tailscale IP
tailscale ip
```

### 7.2 Control Plane 部署

Control Plane 应部署在：
1. **常开节点**（VPS 或家庭服务器）
2. **固定 Tailscale IP**（便于其他节点连接）

### 7.3 通信路径

| 通信对 | 协议 | 路径 |
|--------|------|------|
| Launcher → Control Plane | HTTPS + WS | 直连 (Tailscale IP) |
| Agent Node → Control Plane | HTTPS | 直连 (Tailscale IP) |
| Launcher → Agent Node | HTTPS | 直连 (Tailscale IP) |

---

## 8. 部署架构

### 8.1 最小部署（单节点）

```
┌─────────────────────────────┐
│   Control Plane + Agent #1  │
│   (同一节点，不同端口)       │
│                             │
│   :9000 → Control Plane     │
│   :8765 → UI Runtime        │
└─────────────────────────────┘
         ▲
         │ Tailscale IP
         │
┌────────┴────────┐
│    Launcher     │
│  (用户浏览器)    │
└─────────────────┘
```

### 8.2 完整部署（多节点）

```
┌─────────────────────┐
│   Control Plane     │
│   (VPS, :9000)      │
└──────────┬──────────┘
           │
     ┌─────┼─────┬──────────┐
     │     │     │          │
     ▼     ▼     ▼          ▼
┌────────┐ ┌────────┐ ┌────────┐
│ Agent 1│ │ Agent 2│ │ Agent 3│
│ (VPS)  │ │(Desktop)│ │(Laptop)│
│ :8765  │ │ :8765  │ │ :8765  │
└────────┘ └────────┘ └────────┘
```

---

## 9. 安全设计

### 9.1 认证（可选）

- Control Plane 支持 API Key 认证
- 节点注册时颁发 token
- 后续请求需携带 token

### 9.2 网络隔离

- 依赖 Tailscale 的访问控制
- 可在 Tailscale ACL 中限制节点间通信

### 9.3 数据持久化

- Control Plane：SQLite（轻量）或 PostgreSQL
- Agent Node：本地文件/SQLite
- Launcher：IndexedDB（浏览器）

---

## 10. 文件结构

```
clawhouse/
├── SPEC.md                      # 本规范
├── README.md                    # 使用指南
│
├── control-plane/               # 控制平面
│   ├── server.js                # HTTP + WebSocket 服务
│   ├── registry.js              # 节点注册表
│   ├── sync.js                  # 状态同步
│   └── db/
│       └── registry.db          # SQLite 数据库
│
├── agent-node/                  # Agent 节点
│   ├── runtime.js               # UI Runtime (HTTP 服务)
│   ├── agent-adapter.js         # Agent 适配层
│   └── apps/                    # 动态应用目录
│       └── (动态生成的应用)
│
├── launcher/                    # 用户界面
│   ├── index.html               # 主界面
│   ├── app/                     # 应用容器
│   └── client.js                # Control Plane 客户端
│
└── scripts/                     # 部署脚本
    ├── install-control.sh       # 安装 Control Plane
    └── install-agent.sh         # 安装 Agent Node
```

---

## 11. 开发路线

| 阶段 | 目标 | 交付物 |
|------|------|--------|
| **Phase 1** | 基础架构 | Control Plane + Agent Node + Launcher 最小可用版本 |
| **Phase 2** | 动态 UI | UI Runtime API，Agent 可动态注册应用 |
| **Phase 3** | 实时同步 | WebSocket 推送，应用列表热更新 |
| **Phase 4** | 认证安全 | API Key 认证，Tailscale ACL 集成 |
| **Phase 5** | 移动端 | 响应式 UI，PWA 支持 |

---

## 12. 与原架构的对比

| 维度 | 原架构 | 新架构 |
|------|--------|--------|
| 应用注册 | 静态（代码中硬编码） | 动态（运行时注册） |
| 服务发现 | 手动输入 URL | Control Plane 集中发现 |
| 状态同步 | 轮询 | WebSocket 推送 |
| 网络 | 各节点独立 | 统一 Tailscale |
| 多节点 | 不支持 | 原生支持 |
| UI 生成 | 预定义模板 | Agent 动态生成 |

---

## 13. 约束与限制

- **Tailscale 依赖**：所有节点必须安装 Tailscale
- **Control Plane 单点**：当前设计 Control Plane 为单点（后续可扩展高可用）
- **无 HTTPS 原生支持**：依赖反向代理或 Tailscale HTTPS
- **浏览器限制**：Launcher 需现代浏览器（支持 WebSocket、IndexedDB）
