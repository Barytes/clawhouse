/**
 * Status App Handler
 */

const os = require('os');
const { execSync } = require('child_process');

function getSystemInfo() {
  const info = {
    hostname: os.hostname(),
    platform: os.platform(),
    arch: os.arch(),
    uptime: os.uptime(),
    cpuCount: os.cpus().length,
    cpuModel: os.cpus()[0]?.model || 'unknown',
    totalMemory: os.totalmem(),
    freeMemory: os.freemem(),
    loadavg: os.loadavg(),
    timestamp: new Date().toISOString()
  };

  // Try to get more info
  try {
    info.openclaw = execSync('systemctl --user is-active openclaw-gateway 2>/dev/null || echo "unknown"', { encoding: 'utf8' }).trim();
  } catch (e) {
    info.openclaw = 'unknown';
  }

  return info;
}

function formatBytes(bytes) {
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return gb.toFixed(1) + ' GB';
  const mb = bytes / (1024 * 1024);
  return mb.toFixed(1) + ' MB';
}

function formatUptime(seconds) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

function renderHTML(info) {
  const memUsed = info.totalMemory - info.freeMemory;
  const memPercent = ((memUsed / info.totalMemory) * 100).toFixed(1);
  
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>System Status</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 400px; margin: 0 auto; padding: 20px; background: #f5f5f5; }
    h2 { margin: 0 0 20px; }
    .card { background: white; margin-bottom: 12px; padding: 16px; border-radius: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
    .row { display: flex; justify-content: space-between; margin-bottom: 8px; }
    .row:last-child { margin-bottom: 0; }
    .label { color: #666; }
    .value { font-weight: 500; }
    .status-ok { color: #52c41a; }
    .status-warn { color: #faad14; }
    .status-err { color: #ff4d4f; }
    .bar { height: 8px; background: #f0f0f0; border-radius: 4px; overflow: hidden; margin-top: 4px; }
    .bar-fill { height: 100%; background: ${memPercent > 80 ? '#ff4d4f' : memPercent > 60 ? '#faad14' : '#1890ff'}; transition: width 0.3s; }
    .refresh { position: fixed; bottom: 20px; right: 20px; width: 48px; height: 48px; border-radius: 50%; background: #1890ff; color: white; border: none; font-size: 20px; cursor: pointer; box-shadow: 0 2px 8px rgba(0,0,0,0.2); }
  </style>
</head>
<body>
  <h2>📊 System Status</h2>
  
  <div class="card">
    <div class="row"><span class="label">Hostname</span><span class="value">${info.hostname}</span></div>
    <div class="row"><span class="label">Platform</span><span class="value">${info.platform} (${info.arch})</span></div>
    <div class="row"><span class="label">Uptime</span><span class="value">${formatUptime(info.uptime)}</span></div>
  </div>
  
  <div class="card">
    <div class="row"><span class="label">CPU</span><span class="value">${info.cpuModel}</span></div>
    <div class="row"><span class="label">Cores</span><span class="value">${info.cpuCount}</span></div>
    <div class="row"><span class="label">Load</span><span class="value">${info.loadavg.map(x => x.toFixed(2)).join(', ')}</span></div>
  </div>
  
  <div class="card">
    <div class="row"><span class="label">Memory</span><span class="value">${formatBytes(memUsed)} / ${formatBytes(info.totalMemory)} (${memPercent}%)</span></div>
    <div class="bar"><div class="bar-fill" style="width:${memPercent}%"></div></div>
  </div>
  
  <div class="card">
    <div class="row"><span class="label">OpenClaw</span><span class="value status-${info.openclaw === 'active' ? 'ok' : 'err'}">${info.openclaw}</span></div>
    <div class="row"><span class="label">Time</span><span class="value">${new Date(info.timestamp).toLocaleString()}</span></div>
  </div>

  <button class="refresh" onclick="location.reload()">↻</button>
</body>
</html>`;
}

module.exports = {
  handle(req, res, file) {
    const info = getSystemInfo();
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderHTML(info));
  }
};