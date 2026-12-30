# Alchemy Domain findings

All checked on 2026-12-30 against `@alchemy.run/domain` 2.0.0-beta.88, in `clakr/buckit-v4@12fd430` unless noted.

## Confirmed

- The generated MCP tools have no command ID, so a retry could record something twice. Buckit needs its own required request ID.
- Stories can send a command ID, so repeated requests can be covered by a story.
- A model layer always needs a handlers argument. An empty model takes `Layer.empty`.
- TanStack Intent finds the skill shipped in the package. See `AGENTS.md`.
- The docs had UI adapters for Foldkit and Effect UI, but none for TanStack.
- TypeScript project references can't use `noEmit`. The packages emit declarations to an ignored folder instead.

## Open risks

- Some dependencies expected older versions of TypeScript, Effect and unenv than the ones installed. Checks, the test and the web build passed. The server had not been run.
- Agents may send different MCP protocol versions. The docs advised the 2026-07-28 version on Workers, while one public compatibility table listed Claude Code as using the older kind.
- Better Auth's bundled fetcher for client metadata documents was for Node.js, so Workers need their own.
- The package is in beta. An upgrade that keeps recorded history has to be proven before real money is recorded.
