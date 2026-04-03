#!/usr/bin/env node
/**
 * Agent Launcher Server
 * Serves manifest + dynamic apps for the launcher to consume
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 8765;

// Simple in-memory app store (can be extended)
const apps = {
  todo: {
    name: 'todo',
    title: 'Todo List',
    icon: '📝',
    handler: require('./apps/todo/app.js')
  },
  status: {
    name: 'status',
    title: 'System Status',
    icon: '📊',
    handler: require('./apps/status/app.js')
  },
  chat: {
    name: 'chat',
    title: 'Chat',
    icon: '💬',
    handler: require('./apps/chat/app.js')
  }
};

// Build manifest
function getManifest() {
  return {
    agent: process.env.AGENT_NAME || 'clio',
    name: process.env.AGENT_NAME || 'Clio' + "'s Dashboard",
    version: '0.1.0',
    apps: Object.values(apps).map(a => ({
      name: a.name,
      title: a.title,
      icon: a.icon
    }))
  };
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = url.pathname;

  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  console.log(`${req.method} ${pathname}`);

  // GET /manifest
  if (pathname === '/manifest' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(getManifest(), null, 2));
    return;
  }

  // GET /app/:name
  const appMatch = pathname.match(/^\/app\/([^/]+)\/?(.*)$/);
  if (appMatch) {
    const appName = appMatch[1];
    const appPath = appMatch[2] || 'index.html';
    const app = apps[appName];

    if (!app) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('App not found');
      return;
    }

    // Delegate to app handler
    app.handler.handle(req, res, appPath);
    return;
  }

  // Serve static files from ./static
  const staticFile = path.join(__dirname, 'static', pathname);
  if (fs.existsSync(staticFile) && fs.statSync(staticFile).isFile()) {
    const ext = path.extname(staticFile);
    const contentTypes = {
      '.html': 'text/html',
      '.js': 'application/javascript',
      '.css': 'text/css',
      '.json': 'application/json',
      '.png': 'image/png',
      '.ico': 'image/x-icon'
    };
    res.writeHead(200, { 'Content-Type': contentTypes[ext] || 'text/plain' });
    res.end(fs.readFileSync(staticFile));
    return;
  }

  // 404
  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not found');
});

server.listen(PORT, () => {
  console.log(`🚀 Agent Launcher Server running on port ${PORT}`);
  console.log(`   Manifest: http://localhost:${PORT}/manifest`);
  console.log(`   Apps: http://localhost:${PORT}/app/{todo,status}`);
});