# Documentation index

User help is the app's own Support page, `src/site/Support.jsx`, served at `/support`. Change it in the same pull request as the behavior it describes.

The full Terra Suite MCP reference is `src/site/McpDocs.jsx`, served at `/docs/mcp`. Keep it in step with `worker/server.js` and `worker/historyTools.js`. `tests/mcp.test.mjs` checks that it names every tool and parameter, and the server's version.

- [Change log](../CHANGELOG.md): what changed and when. Add to it in the same pull request as the change.
- [Project README](../README.md): commands, product summary, code map, invariants.
- [Tech stack and functionality](TECH_STACK_AND_FUNCTIONALITY.md)
- [Admin portal](ADMIN.md)
- [Country explorer](COUNTRY_EXPLORER.md)
