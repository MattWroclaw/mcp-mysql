import http from 'http';

const req = http.get('http://localhost:4001/sse', (res) => {
  res.on('data', (chunk) => {
    const text = chunk.toString();
    const m = text.match(/\/messages\?sessionId=([^\s"\\]+)/);
    if (m) {
      const sid = m[1];
      sendPost(sid, { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'test', version: '1.0' } } }, () => {
        sendPost(sid, { jsonrpc: '2.0', method: 'notifications/initialized' }, () => {
          sendPost(sid, { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
        });
      });
    }
    if (text.includes('"tools"')) {
      const lines = text.split('\n');
      for (const line of lines) {
        if (line.startsWith('data:')) {
          try {
            const json = JSON.parse(line.slice(5).trim());
            if (json.result && json.result.tools) {
              console.log('\n=== MCP TOOLS ===');
              json.result.tools.forEach(t => {
                console.log(`\n- ${t.name}: ${t.description}`);
                console.log(`  params: ${JSON.stringify(t.inputSchema, null, 2)}`);
              });
              process.exit(0);
            }
          } catch (e) {}
        }
      }
    }
  });
});

function sendPost(sid, body, cb) {
  const data = JSON.stringify(body);
  const r = http.request({ hostname: 'localhost', port: 4001, path: `/messages?sessionId=${sid}`, method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } }, (res) => {
    res.on('data', () => {});
    res.on('end', () => cb && cb());
  });
  r.write(data);
  r.end();
}

setTimeout(() => { console.log('Timeout'); process.exit(1); }, 5000);
