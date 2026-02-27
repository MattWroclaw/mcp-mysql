/**
 * Integration tests — pełny cykl MCP z MySQL
 * Wymagania: serwer MCP + MySQL muszą działać (docker-compose up)
 * Uruchamianie: node --test tests/integration.test.mjs
 *
 * Zmienne env (opcjonalne):
 *   MCP_URL=http://localhost:4001  (domyślnie)
 */
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';

const MCP_BASE = process.env.MCP_URL || 'http://localhost:4001';
const MCP_HOST = new URL(MCP_BASE).hostname;
const MCP_PORT = parseInt(new URL(MCP_BASE).port);

// ---------- helpers ----------

/** Opens SSE connection, returns { sessionId, events, close } */
function connectSSE() {
  return new Promise((resolve, reject) => {
    const events = [];
    const req = http.get(`${MCP_BASE}/sse`, (res) => {
      if (res.statusCode !== 200) {
        reject(new Error(`SSE returned ${res.statusCode}`));
        return;
      }
      res.on('data', (chunk) => {
        const text = chunk.toString();
        events.push(text);
        const m = text.match(/\/messages\?sessionId=([^\s"\\]+)/);
        if (m) {
          resolve({
            sessionId: m[1],
            events,
            close: () => { req.destroy(); }
          });
        }
      });
      res.on('error', reject);
    });
    req.on('error', reject);
    setTimeout(() => reject(new Error('SSE connect timeout')), 5000);
  });
}

/** Sends JSON-RPC POST and returns parsed SSE response */
function sendRpc(sessionId, body, sseEvents) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const startLen = sseEvents.length;

    const req = http.request({
      hostname: MCP_HOST,
      port: MCP_PORT,
      path: `/messages?sessionId=${sessionId}`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) }
    }, (res) => {
      res.on('data', () => {});
      res.on('end', () => {});
    });
    req.on('error', reject);
    req.write(data);
    req.end();

    // Wait for SSE response with matching id
    const interval = setInterval(() => {
      for (let i = startLen; i < sseEvents.length; i++) {
        const lines = sseEvents[i].split('\n');
        for (const line of lines) {
          if (line.startsWith('data:')) {
            try {
              const json = JSON.parse(line.slice(5).trim());
              if (body.id && json.id === body.id) {
                clearInterval(interval);
                resolve(json);
                return;
              }
            } catch (e) {}
          }
        }
      }
    }, 50);

    setTimeout(() => { clearInterval(interval); resolve(null); }, 5000);
  });
}

/** Full MCP handshake: connect + initialize + initialized */
async function handshake() {
  const sse = await connectSSE();
  const initResult = await sendRpc(sse.sessionId, {
    jsonrpc: '2.0', id: 1, method: 'initialize',
    params: {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'integration-test', version: '1.0.0' }
    }
  }, sse.events);

  // Send initialized notification (no response expected)
  const notifData = JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' });
  await new Promise((resolve, reject) => {
    const req = http.request({
      hostname: MCP_HOST, port: MCP_PORT,
      path: `/messages?sessionId=${sse.sessionId}`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(notifData) }
    }, (res) => { res.on('data', () => {}); res.on('end', resolve); });
    req.on('error', reject);
    req.write(notifData);
    req.end();
  });

  return { sse, initResult };
}

// ---------- tests ----------

describe('Integration: MCP Server', () => {
  let sse, initResult;
  let rpcId = 10;

  before(async () => {
    const h = await handshake();
    sse = h.sse;
    initResult = h.initResult;
  });

  after(() => {
    if (sse) sse.close();
  });

  describe('SSE endpoint', () => {
    it('should connect and return a sessionId', () => {
      assert.ok(sse.sessionId, 'sessionId should be returned');
      assert.equal(typeof sse.sessionId, 'string');
    });
  });

  describe('Initialize', () => {
    it('should return a valid initialize response', () => {
      assert.ok(initResult, 'init response must exist');
      assert.equal(initResult.id, 1);
      assert.ok(initResult.result, 'result must exist');
      assert.ok(initResult.result.serverInfo, 'serverInfo must exist');
      assert.equal(initResult.result.serverInfo.name, 'mcp-laravel-users');
    });

    it('should declare tools capability', () => {
      assert.ok(initResult.result.capabilities, 'capabilities must exist');
      assert.ok(initResult.result.capabilities.tools, 'tools capability must exist');
    });
  });

  describe('tools/list', () => {
    let toolsResult;

    before(async () => {
      toolsResult = await sendRpc(sse.sessionId, {
        jsonrpc: '2.0', id: ++rpcId, method: 'tools/list', params: {}
      }, sse.events);
    });

    it('should return 3 tools', () => {
      assert.ok(toolsResult.result, 'result must exist');
      assert.ok(toolsResult.result.tools, 'tools array must exist');
      assert.equal(toolsResult.result.tools.length, 3);
    });

    it('should contain listUsers, getUserById, createUser', () => {
      const names = toolsResult.result.tools.map(t => t.name).sort();
      assert.deepEqual(names, ['createUser', 'getUserById', 'listUsers']);
    });

    it('each tool should have name, description, inputSchema', () => {
      for (const tool of toolsResult.result.tools) {
        assert.ok(tool.name);
        assert.ok(tool.description);
        assert.ok(tool.inputSchema);
      }
    });
  });

  describe('tools/call — listUsers', () => {
    it('should return an array of users', async () => {
      const res = await sendRpc(sse.sessionId, {
        jsonrpc: '2.0', id: ++rpcId, method: 'tools/call',
        params: { name: 'listUsers', arguments: { limit: 5 } }
      }, sse.events);

      assert.ok(res.result, 'result must exist');
      assert.ok(res.result.content, 'content must exist');
      assert.equal(res.result.content[0].type, 'text');
      const data = JSON.parse(res.result.content[0].text);
      assert.ok(Array.isArray(data), 'should return an array');
    });
  });

  describe('tools/call — getUserById', () => {
    it('should return a user object for id=1', async () => {
      const res = await sendRpc(sse.sessionId, {
        jsonrpc: '2.0', id: ++rpcId, method: 'tools/call',
        params: { name: 'getUserById', arguments: { id: 1 } }
      }, sse.events);

      assert.ok(res.result);
      const data = JSON.parse(res.result.content[0].text);
      assert.ok(data.id || data.message, 'should return user or not-found message');
    });
  });

  describe('tools/call — createUser', () => {
    it('should create a user and return id', async () => {
      const testEmail = `test-${Date.now()}@ci-test.local`;
      const res = await sendRpc(sse.sessionId, {
        jsonrpc: '2.0', id: ++rpcId, method: 'tools/call',
        params: { name: 'createUser', arguments: { name: 'CI', surname: 'Test', email: testEmail } }
      }, sse.events);

      assert.ok(res.result);
      assert.ok(!res.result.isError, 'should not be an error');
      const data = JSON.parse(res.result.content[0].text);
      assert.ok(data.id, 'should return insertId');
      assert.equal(data.name, 'CI');
      assert.equal(data.email, testEmail);
    });
  });

  describe('tools/call — unknown tool', () => {
    it('should return isError for non-existent tool', async () => {
      const res = await sendRpc(sse.sessionId, {
        jsonrpc: '2.0', id: ++rpcId, method: 'tools/call',
        params: { name: 'nonExistentTool', arguments: {} }
      }, sse.events);

      assert.ok(res.result);
      assert.equal(res.result.isError, true);
    });
  });

  describe('POST /messages — invalid session', () => {
    it('should return 400 for unknown sessionId', async () => {
      const code = await new Promise((resolve, reject) => {
        const data = JSON.stringify({ jsonrpc: '2.0', id: 999, method: 'tools/list', params: {} });
        const req = http.request({
          hostname: MCP_HOST, port: MCP_PORT,
          path: '/messages?sessionId=invalid-session-id',
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) }
        }, (res) => {
          res.on('data', () => {});
          res.on('end', () => resolve(res.statusCode));
        });
        req.on('error', reject);
        req.write(data);
        req.end();
      });

      assert.equal(code, 400);
    });
  });
});
