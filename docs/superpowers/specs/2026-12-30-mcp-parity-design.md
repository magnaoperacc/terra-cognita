# Terra Cognita MCP: open maps by itself, show the logo, match the app

Approved December 30, 2026, with image exports added.

## Why

A person should be able to finish a map without leaving their AI assistant.

## Design

1. **Opening.** `create_map` and `update_map` name an MCP App (`ui://terra-cognita/map.html`). It is a small page that fetches the saved map, the geography and `viewer-shell.html` from this site, then becomes the same viewer an exported map uses. Claude opens it in the side panel (`_meta.ui.preferredDisplayMode`), ChatGPT full screen (`_meta["openai/ui"]`). The link always comes too, and an assistant with a browser tool is told to open it there.
2. **Logo.** `serverInfo.icons` carries a small inline PNG. The Support page offers a file for ChatGPT's own icon field.
3. **Matching the app.** `create_map` and `update_map` take every setting the app saves in a map. `country_guide` reads the country guides. `update_map` also changes maps shared from the app. `export_map` returns CSV and project files.
4. **Images.** `export_map` also makes PNG, JPEG, GIF, WebM, pixel map and offline HTML files, by running the app's own exporter in Cloudflare Browser Rendering.

## Approaches considered

- *Embedding the site in a frame inside the assistant.* Claude loads another site's frame only for some organizations, after the user agrees. Rejected.
- *A separate small map renderer for the assistant.* It would drift from the app. Rejected.
- *Drawing images in the Worker without a browser.* A second renderer, no globe, and too much CPU. Rejected.

## Limits

- No server can force a browser open. Gemini is not documented to show MCP Apps for custom servers, so there the link is the way in.
- Browser time is billed, so exports have their own daily limit, and files are deleted after 7 days.
- Terra Historica is not changed.
