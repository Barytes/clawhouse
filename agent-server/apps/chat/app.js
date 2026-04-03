/**
 * Chat App Handler
 * Demo mode - returns mock responses
 * TODO: Connect to OpenClaw gateway via WebSocket for real responses
 */

function renderHTML(agentName = 'Agent') {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Chat</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; height: 100vh; display: flex; flex-direction: column; background: #f5f5f5; }
    header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 16px; font-weight: 600; }
    .messages { flex: 1; overflow-y: auto; padding: 16px; }
    .message { margin-bottom: 16px; max-width: 80%; }
    .message.user { margin-left: auto; }
    .message.assistant { margin-right: auto; }
    .role { font-size: 12px; color: #999; margin-bottom: 4px; }
    .content { background: white; padding: 12px; border-radius: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); white-space: pre-wrap; word-break: break-word; }
    .message.user .content { background: #667eea; color: white; }
    .message.assistant .content { }
    .time { font-size: 10px; color: #ccc; margin-top: 4px; }
    .input-area { padding: 16px; background: white; border-top: 1px solid #e8e8e8; display: flex; gap: 8px; }
    .input-area input { flex: 1; padding: 12px; border: 1px solid #d9d9d9; border-radius: 24px; font-size: 14px; }
    .input-area input:focus { outline: none; border-color: #667eea; }
    .input-area button { padding: 12px 24px; background: #667eea; color: white; border: none; border-radius: 24px; cursor: pointer; }
    .input-area button:disabled { background: #ccc; }
    .typing { text-align: center; padding: 20px; color: #999; font-style: italic; }
    .demo-banner { background: #fff3cd; color: #856404; padding: 8px 16px; font-size: 12px; text-align: center; }
  </style>
</head>
<body>
  <div class="demo-banner">🤖 Demo mode - OpenClaw gateway integration coming soon</div>
  <header>💬 Chat with ${agentName}</header>
  <div class="messages" id="messages">
    <div class="typing">Send a message to start the conversation...</div>
  </div>
  <form class="input-area" onsubmit="send(event)">
    <input name="text" placeholder="Type a message..." autocomplete="off" required>
    <button type="submit">Send</button>
  </form>
  <script>
    const messagesDiv = document.getElementById('messages');
    const responses = [
      "That's interesting! Tell me more about that.",
      "I see. Let me think about this...",
      "Great question! Here's what I think...",
      "Thanks for sharing. What would you like to explore next?",
      "I'm listening. Please continue.",
      "That's a fascinating point. Would you like to dive deeper?"
    ];

    async function send(e) {
      e.preventDefault();
      const input = e.target.text;
      const btn = e.target.querySelector('button');
      const text = input.value.trim();
      if (!text) return;
      
      btn.disabled = true;
      input.value = '';
      
      addMessage('user', text);
      
      const typing = document.createElement('div');
      typing.className = 'typing';
      typing.id = 'typing';
      typing.textContent = '...';
      messagesDiv.appendChild(typing);
      messagesDiv.scrollTop = messagesDiv.scrollHeight;
      
      // Simulate delay
      await new Promise(r => setTimeout(r, 800));
      
      document.getElementById('typing').remove();
      const response = responses[Math.floor(Math.random() * responses.length)];
      addMessage('assistant', response);
      
      btn.disabled = false;
      input.focus();
    }
    
    function addMessage(role, content) {
      const div = document.createElement('div');
      div.className = 'message ' + role;
      div.innerHTML = '<div class="role">' + (role === 'user' ? 'You' : 'Agent') + '</div><div class="content"></div><div class="time">' + new Date().toLocaleTimeString() + '</div>';
      div.querySelector('.content').textContent = content;
      messagesDiv.appendChild(div);
      messagesDiv.scrollTop = messagesDiv.scrollHeight;
    }
  </script>
</body>
</html>`;
}

module.exports = {
  handle(req, res, file) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderHTML());
  }
};