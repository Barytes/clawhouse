/**
 * Todo App Handler
 */

const fs = require('fs');
const path = require('path');

const DB_FILE = path.join(__dirname, 'todos.json');

// In-memory store
let todos = loadTodos();

function loadTodos() {
  try {
    if (fs.existsSync(DB_FILE)) {
      return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    }
  } catch (e) {}
  return [
    { id: 1, text: 'Welcome to Todo App!', done: false },
    { id: 2, text: 'Click to toggle done', done: true }
  ];
}

function saveTodos() {
  fs.writeFileSync(DB_FILE, JSON.stringify(todos, null, 2));
}

function renderHTML(todos) {
  const list = todos.map(t => `
    <li class="${t.done ? 'done' : ''}">
      <label>
        <input type="checkbox" ${t.done ? 'checked' : ''} onchange="toggle(${t.id})">
        <span>${escapeHtml(t.text)}</span>
        <button class="delete" onclick="del(${t.id})">×</button>
      </label>
    </li>
  `).join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Todo List</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 400px; margin: 0 auto; padding: 20px; background: #f5f5f5; }
    h2 { margin: 0 0 20px; }
    ul { list-style: none; padding: 0; margin: 0; }
    li { background: white; margin-bottom: 8px; padding: 12px; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
    li.done span { text-decoration: line-through; color: #999; }
    label { display: flex; align-items: center; gap: 10px; cursor: pointer; }
    input[type="checkbox"] { width: 18px; height: 18px; }
    span { flex: 1; }
    .delete { background: #ff4d4f; color: white; border: none; padding: 4px 10px; border-radius: 4px; cursor: pointer; }
    .add-form { display: flex; gap: 8px; margin-bottom: 20px; }
    .add-form input { flex: 1; padding: 10px; border: 1px solid #ddd; border-radius: 8px; }
    .add-form button { padding: 10px 20px; background: #1890ff; color: white; border: none; border-radius: 8px; cursor: pointer; }
  </style>
</head>
<body>
  <h2>📝 Todo List</h2>
  <form class="add-form" onsubmit="add(event)">
    <input name="text" placeholder="New todo..." required>
    <button type="submit">Add</button>
  </form>
  <ul>${list}</ul>
  <script>
    function escapeHtml(t) { return t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
    async function add(e) {
      e.preventDefault();
      const input = e.target.text;
      await fetch('/app/todo/api', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({action:'add', text:input.value}) });
      location.reload();
    }
    async function toggle(id) {
      await fetch('/app/todo/api', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({action:'toggle', id}) });
    }
    async function del(id) {
      await fetch('/app/todo/api', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({action:'delete', id}) });
      location.reload();
    }
  </script>
</body>
</html>`;
}

function escapeHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

module.exports = {
  handle(req, res, file) {
    // API endpoint
    if (file === 'api' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => body += chunk);
      req.on('end', () => {
        try {
          const { action, id, text } = JSON.parse(body);
          
          if (action === 'add') {
            const newId = Math.max(0, ...todos.map(t => t.id)) + 1;
            todos.push({ id: newId, text, done: false });
          } else if (action === 'toggle') {
            const t = todos.find(t => t.id === id);
            if (t) t.done = !t.done;
          } else if (action === 'delete') {
            todos = todos.filter(t => t.id !== id);
          }
          
          saveTodos();
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true }));
        } catch (e) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: e.message }));
        }
      });
      return;
    }

    // Serve HTML
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderHTML(todos));
  }
};