// Calls an MCP tool on the local server, as its stand-in user: pnpm mcp <tool> ['<arguments as JSON>']
// To try several in a row, import callTool from a script of your own.
const address = "http://localhost:1337/mcp";
const version = "2026-07-28";

export const callTool = async (name: string, input: object = {}) => {
  const response = await fetch(address, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": version,
      "mcp-method": "tools/call",
      "mcp-name": name,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: {
        name,
        arguments: input,
        _meta: {
          "io.modelcontextprotocol/protocolVersion": version,
          "io.modelcontextprotocol/clientInfo": { name: "check", version: "0" },
          "io.modelcontextprotocol/clientCapabilities": {},
        },
      },
    }),
  });
  const text = await response.text();
  if (!response.ok) return { ok: false, answer: `${response.status} ${text}` };
  const data = text.startsWith("{")
    ? text
    : text.slice(text.lastIndexOf("\ndata:") + 1).replace(/^data:/, "");
  const { error, result } = JSON.parse(data);
  if (error !== undefined) return { ok: false, answer: error };
  if (result.isError) return { ok: false, answer: result.content[0].text };
  return { ok: true, answer: result.structuredContent ?? result };
};

if (import.meta.main) {
  const [, , tool, input = "{}"] = process.argv;
  if (tool === undefined) throw new Error("Use: pnpm mcp <tool> ['<arguments as JSON>']");
  const { ok, answer } = await callTool(tool, JSON.parse(input));
  console.log(typeof answer === "string" ? answer : JSON.stringify(answer, null, 1));
  if (!ok) process.exitCode = 1;
}
