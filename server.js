import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import {
  ListToolsRequestSchema,
  CallToolRequestSchema
} from '@modelcontextprotocol/sdk/types.js';
import express from 'express';

import { listUsersTool } from './tools/listUsers.js';
import { getUserByIdTool } from './tools/getUserById.js';
import { createUserTool } from './tools/createUser.js';

// konfiguracja bazy przez env
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'password',
  database: process.env.DB_NAME || 'laravel'
};

// Definicje narzędzi (format: name, description, inputSchema, run)
const tools = [
  listUsersTool(dbConfig),
  getUserByIdTool(dbConfig),
  createUserTool(dbConfig)
];

// Funkcja tworząca skonfigurowany MCP Server (każde połączenie SSE dostaje własną instancję)
function createMcpServer() {
  const server = new Server(
    { name: 'mcp-laravel-users', version: '1.0.0' },
    { capabilities: { tools: {} } }
  );

  // Obsługa listowania narzędzi
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: tools.map(t => ({
      name: t.name,
      description: t.description,
      inputSchema: t.inputSchema
    }))
  }));

  // Obsługa wywoływania narzędzi
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const tool = tools.find(t => t.name === request.params.name);
    if (!tool) {
      return {
        content: [{ type: 'text', text: `Unknown tool: ${request.params.name}` }],
        isError: true
      };
    }
    try {
      const result = await tool.run(request.params.arguments || {});
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }]
      };
    } catch (err) {
      console.error(`Tool ${request.params.name} error:`, err.message);
      return {
        content: [{ type: 'text', text: `Error: ${err.message}` }],
        isError: true
      };
    }
  });

  return server;
}

// Express + SSE transport
const app = express();

const sessions = {};

app.get('/sse', async (req, res) => {
  const transport = new SSEServerTransport('/messages', res);
  const server = createMcpServer();

  sessions[transport.sessionId] = { transport, server };

  res.on('close', () => {
    delete sessions[transport.sessionId];
  });

  await server.connect(transport);
});

app.post('/messages', async (req, res) => {
  const sessionId = req.query.sessionId;
  const session = sessions[sessionId];
  if (!session) {
    res.status(400).json({ error: 'Unknown session' });
    return;
  }
  await session.transport.handlePostMessage(req, res);
});

const PORT = process.env.PORT || 4001;
app.listen(PORT, () => {
  console.log(`MCP Laravel Users server running on port ${PORT} using HTTP/SSE transport`);
});