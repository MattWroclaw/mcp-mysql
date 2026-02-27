npx @modelcontextprotocol/inspector

W Inspektorze:
Transport Type: SSE
URL: http://localhost:4001/sse

===
claude_desktop_config.json

{
  "preferences": {
    "coworkWebSearchEnabled": true,
    "sidebarMode": "chat",
    "coworkScheduledTasksEnabled": false
  },

  "mcpServers": {
    "servicenow-nodejs": {
      "command": "docker",
      "args": [
        "run",
        "--rm",
        "-i",
        "-v", "C:/Projects/Playground/mcp-servicenow-nodejs/config:/app/config",
        "nczitzer/mcp-servicenow-nodejs",
        "node",
        "src/stdio-server.js"
      ]
    },
    "laravel-users": {
      "command": "docker",
      "args": [
        "run",
        "--rm",
        "-i",
        "--network", "host",
        "node:20-alpine",
        "npx",
        "-y",
        "mcp-remote",
        "http://localhost:4001/sse"
      ]
    }
  
  }
}