# LeadMaxx MCP client setup for Astar Technologies
For a tested local terminal walkthrough see [demo commands](demo-script.md). Start npm run mcp in the root after starting the API. Exchange a key as in README. Use mcp-server/mcp.json with clients supporting environment expansion or inject the bearer header through their secret manager. Renew at 15 minutes. Streamable HTTP is stateless. Only POST is supported. Browser origins are denied unless MCP_ORIGIN matches exactly.

For Inspector run `npx @modelcontextprotocol/inspector`, select Streamable HTTP, enter http://localhost:4101/mcp and set Authorization to Bearer followed by the token. Connect, list tools and call get_leads with page 1. Copy an ID into get_lead_details. Try push_to_crm as the analytics agent and expect isError. Use the sales credential only in simulation. The SDK test exercises this sequence programmatically.

Example JSON-RPC bodies after initialize and notifications/initialized, with Accept application/json, text/event-stream and content type application/json
```json
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"what_if","arguments":{"channel":"Google Ads","amount":200000,"months":3}}}
```
For remote use put a TLS reverse proxy in front of the MCP process. Preserve Authorization, Accept and MCP protocol headers. Configure API_URL to the private backend /api/v1 URL. Set the client URL to the HTTPS /mcp route. Restrict Host and origins at the proxy. Never put a token in a URL or commit it. External clients requiring OAuth discovery need a separate authorization gateway.
