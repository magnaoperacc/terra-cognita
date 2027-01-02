import { useEffect } from 'react';
import { CopyableBlock } from '../ui/common/CopyButton.jsx';
import { SitePage, SiteLink } from './SiteChrome.jsx';

const ENDPOINT = 'https://terracognita.magnaopera.cc/mcp';

const SECTIONS = [
  ['overview', 'What the MCP does'],
  ['connect', 'Connect a client'],
  ['chatgpt', 'ChatGPT'],
  ['claude', 'Claude, Claude Desktop, and Claude.ai'],
  ['claude-code', 'Claude Code'],
  ['cursor', 'Cursor'],
  ['vscode', 'VS Code'],
  ['gemini', 'Gemini'],
  ['other', 'Other clients'],
  ['using', 'Using the tools'],
  ['find-regions', 'find_regions'],
  ['list-indicators', 'list_indicators'],
  ['read-measure', 'read_measure'],
  ['create-map', 'create_map'],
  ['update-map', 'update_map'],
  ['read-map', 'read_map'],
  ['export-map', 'export_map'],
  ['country-guide', 'country_guide'],
  ['changing-borders', 'Changing borders'],
  ['find-historical-states', 'find_historical_states'],
  ['find-historical-events', 'find_historical_events'],
  ['create-history-map', 'create_history_map'],
  ['update-history-map', 'update_history_map'],
  ['data', 'Data sources and licenses'],
  ['limits', 'Limits'],
  ['privacy', 'Privacy'],
  ['versioning', 'Versioning'],
  ['troubleshooting', 'Troubleshooting']
];

function Section({ id, title, children }) {
  return (
    <section id={id} className="support-section">
      <h2>
        <a className="anchor" href={`#${id}`} aria-label={`Link to ${title}`}>#</a>
        {title}
      </h2>
      {children}
    </section>
  );
}

function ParamTable({ rows }) {
  return (
    <div className="docs-table-wrap">
      <table className="docs-table">
        <thead>
          <tr>
            <th>Parameter</th>
            <th>Type</th>
            <th>Default</th>
            <th>Notes</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, type, fallback, notes]) => (
            <tr key={name}>
              <td><code>{name}</code></td>
              <td>{type}</td>
              <td>{fallback}</td>
              <td>{notes}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function McpDocs({ path }) {
  useEffect(() => {
    const id = location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, []);

  return (
    <SitePage
      path={path}
      title="Terra Suite MCP"
      lead="Connect an AI assistant to Terra Cognita and Terra Historica, then ask it to make, read, change, or export a map."
    >
      <div className="site-shell support-layout">
        <nav className="support-toc" aria-label="On this page">
          <span className="cu-label">On this page</span>
          <ul>
            {SECTIONS.map(([id, title]) => (
              <li key={id}><a href={`#${id}`}>{title}</a></li>
            ))}
          </ul>
        </nav>

        <div className="prose support-body">
          <p>
            This page is the full reference. A shorter guide, including ChatGPT setup, is on
            the <SiteLink to="/support">Support</SiteLink> page under{' '}
            <a href="/support#ai">Making maps with an AI assistant</a>.
          </p>

          <Section id="overview" title="What the MCP does">
            <img src="/mcp-logo.svg" width="72" height="72" alt="The Terra Suite MCP logo: a globe with a bot" />
            <p>
              The Terra Suite MCP is a remote Model Context Protocol server for two apps. An
              assistant that supports MCP can call its tools to make maps, read and change them, and
              export files. It can do nearly everything the two apps can. What it cannot do is listed
              under <a href="#limits">Limits</a>.
            </p>
            <ul>
              <li><strong>Terra Cognita</strong> maps numbers: your own data, or any of thousands of World Bank and UN measures. A timeline can draw each year with the <a href="#changing-borders">borders of that year</a>.</li>
              <li><strong>Terra Historica</strong> maps history: the world’s states and borders in any year from 0 AD to 2026.</li>
            </ul>
            <p>
              Terra Altera, the third app in the Terra Suite, has no MCP tools. This server was called
              the Terra Cognita MCP until 30 December 2026.
            </p>
            <ul>
              <li>Endpoint: <CopyableBlock as="code" text={ENDPOINT} /></li>
              <li>Transport: Streamable HTTP. Clients send JSON-RPC with <code>POST</code>. A successful reply is an event stream.</li>
              <li>Authentication: none. Leave the key and token fields empty.</li>
              <li>Account: none.</li>
              <li>Server name: <code>terra-suite</code>. Current server version: <code>2.1.0</code>.</li>
              <li><CopyableBlock as="code" text="https://terrahistorica.magnaopera.cc/mcp" /> reaches the same server and has the same tools. Connect one address, not both.</li>
            </ul>
            <p>
              Opening the endpoint in a browser redirects to the Support page. A plain{' '}
              <code>GET</code> from an MCP client is refused with status 405. That is expected.
              Use a client that can <code>POST</code> to a Streamable HTTP URL.
            </p>
            <p>
              The server keeps no session between requests. Each request is handled on its own.
              It exposes twelve tools and two resources, the map views of the two apps that some
              assistants show beside the chat.
            </p>
            <p>
              After a tool makes or changes a map, Claude can open the map in
              its side panel, and ChatGPT can open it full screen, where the plan and app support
              MCP Apps. Every map also comes with a link. In assistants that cannot show the map
              view, open that link.
            </p>
            <p>
              Maps are saved on the server of the app that shows them. Anyone with the link can open the map
              and read its data. Use it for information you are willing to share.
            </p>
          </Section>

          <Section id="connect" title="Connect a client">
            <p>
              Use this address in every client:
            </p>
            <CopyableBlock as="code" text={ENDPOINT} />
            <p>
              Choose no authentication, or the equivalent “no sign-in” option. If a form asks for
              an icon, use <a href="/logo-256.png" download>this logo file</a>. Client menus change.
              The steps below match each vendor’s documentation as of December 2026. If a label
              differs, follow the linked official guide.
            </p>
          </Section>

          <Section id="chatgpt" title="ChatGPT">
            <p>
              Pasting the address into a chat opens that address as a web page. Add it as a custom
              MCP server first. Custom MCP servers are available on ChatGPT Business and
              Enterprise/Edu, on the web.
            </p>
            <ol>
              <li>On a computer, open <a href="https://chatgpt.com/plugins" target="_blank" rel="noopener noreferrer">chatgpt.com/plugins</a> and sign in.</li>
              <li>Select the plus button, then <strong>Add custom MCP server</strong>.</li>
              <li>Name it Terra Suite. Add the logo if there is a place for an icon. Under <strong>Connection</strong>, enter the address above.</li>
              <li>Choose no authentication, accept the warning, then select <strong>Create as a plugin</strong>.</li>
              <li>Install the plugin if ChatGPT asks, start a new chat, turn Terra Suite on, and ask for a map.</li>
            </ol>
            <p>
              If you cannot see that option, your plan or workspace may not allow custom MCP
              servers. OpenAI decides this and changes the steps from time to time. See{' '}
              <a href="https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt" target="_blank" rel="noopener noreferrer">OpenAI’s guide</a>.
            </p>
          </Section>

          <Section id="claude" title="Claude, Claude Desktop, and Claude.ai">
            <p>
              Claude.ai, Claude Desktop, and the Claude mobile apps use the same custom connectors.
              Claude connects from Anthropic’s servers, so the public HTTPS address is enough.
              Free plans can add one custom connector.
            </p>
            <ol>
              <li>Open Claude’s connectors. On a Free, Pro, Max, or Ultra plan, open the Connectors directory, select <strong>Add</strong>, then <strong>Add custom connector</strong>.</li>
              <li>On a Team or Enterprise plan, an Owner adds it under <strong>Organization settings → Connectors</strong>. Choose the custom or Web option if Claude asks.</li>
              <li>Enter the address above. Choose no sign-in. Add the connector, then connect it if Claude shows <strong>Connect</strong>.</li>
              <li>In a chat, turn the connector on from the <strong>+</strong> menu if it is off, then ask for a map.</li>
            </ol>
            <p>
              See{' '}
              <a href="https://claude.com/docs/connectors/custom/add-unlisted" target="_blank" rel="noopener noreferrer">Claude’s guide to custom connectors</a>.
              Connect this hosted server by URL. A local desktop extension is a separate Claude
              Desktop feature.
            </p>
          </Section>

          <Section id="claude-code" title="Claude Code">
            <p>In a terminal, add the remote server with Streamable HTTP:</p>
            <CopyableBlock>{`claude mcp add --transport http terra-suite ${ENDPOINT}`}</CopyableBlock>
            <p>
              Check it with <code>claude mcp list</code>. Then start <code>claude</code> and ask
              for a map. To share the server with a project, put this in <code>.mcp.json</code>:
            </p>
            <CopyableBlock>{`{
  "mcpServers": {
    "terra-suite": {
      "type": "http",
      "url": "${ENDPOINT}"
    }
  }
}`}</CopyableBlock>
            <p>
              See <a href="https://code.claude.com/docs/en/mcp" target="_blank" rel="noopener noreferrer">Claude Code’s MCP documentation</a>.
            </p>
          </Section>

          <Section id="cursor" title="Cursor">
            <p>
              Add a remote server in <code>.cursor/mcp.json</code> for one project, or in{' '}
              <code>~/.cursor/mcp.json</code> for every project:
            </p>
            <CopyableBlock>{`{
  "mcpServers": {
    "terra-suite": {
      "url": "${ENDPOINT}"
    }
  }
}`}</CopyableBlock>
            <p>
              Save the file. If the server does not appear, reload Cursor. Then ask the agent for
              a map. See <a href="https://cursor.com/docs/mcp" target="_blank" rel="noopener noreferrer">Cursor’s MCP documentation</a>.
            </p>
          </Section>

          <Section id="vscode" title="VS Code">
            <p>
              In current VS Code with Copilot, add an HTTP server from Chat customizations, or
              put this in <code>~/.copilot/mcp-config.json</code> for a personal setup, or in a
              workspace-root <code>.mcp.json</code> when that option is available:
            </p>
            <CopyableBlock>{`{
  "mcpServers": {
    "terra-suite": {
      "type": "http",
      "url": "${ENDPOINT}"
    }
  }
}`}</CopyableBlock>
            <p>
              Older Local harness setups used <code>.vscode/mcp.json</code> with a top-level{' '}
              <code>servers</code> object. That format is deprecated. See{' '}
              <a href="https://code.visualstudio.com/docs/agent-customization/mcp-servers/" target="_blank" rel="noopener noreferrer">VS Code’s MCP documentation</a>.
            </p>
          </Section>

          <Section id="gemini" title="Gemini">
            <p>
              In the Gemini web app, custom connected apps are added from Connected Apps. Google
              currently limits this to adults in the US, signed in with a personal Google Account,
              with History on. Connect the app on the web first. After that it can be used in the
              Gemini mobile app as well.
            </p>
            <ol>
              <li>On a computer, open <a href="https://gemini.google.com" target="_blank" rel="noopener noreferrer">gemini.google.com</a>.</li>
              <li>Open <strong>Settings → Connected Apps</strong>. If that item is missing, look under Personal Intelligence.</li>
              <li>Add a custom app and enter the address above. This server needs no credentials.</li>
              <li>In a chat, type <code>@</code> and select the app, then ask for a map.</li>
            </ol>
            <p>
              See{' '}
              <a href="https://support.google.com/gemini/answer/17209137?hl=en" target="_blank" rel="noopener noreferrer">Google’s guide to custom apps in Gemini</a>.
              The Gemini CLI uses a different setup. Add the Streamable HTTP address with{' '}
              <code>httpUrl</code> in <code>settings.json</code>, as described in{' '}
              <a href="https://google-gemini.github.io/gemini-cli/docs/tools/mcp-server.html" target="_blank" rel="noopener noreferrer">the Gemini CLI MCP documentation</a>:
            </p>
            <CopyableBlock>{`{
  "mcpServers": {
    "terra-suite": {
      "httpUrl": "${ENDPOINT}"
    }
  }
}`}</CopyableBlock>
            <p>
              Gemini’s public docs for custom apps describe tool use. Use the link the assistant
              returns to open the map.
            </p>
          </Section>

          <Section id="other" title="Other clients">
            <p>
              Any client that can call a remote Streamable HTTP MCP server with no authentication
              can use this endpoint. Give it the address above. If the client asks for a transport,
              choose Streamable HTTP or HTTP. If the map view is missing, open the returned link.
            </p>
            <p>
              Developers can run the same server locally. Build the app, then start Wrangler:
            </p>
            <CopyableBlock>{`npm run build
npx wrangler dev`}</CopyableBlock>
            <p>
              The local address is the Wrangler URL with <code>/mcp</code> added. Saving maps
              needs the Worker bindings. Preview deployments omit those bindings, so saving is off
              there.
            </p>
          </Section>

          <Section id="using" title="Using the tools">
            <p>
              Ask in ordinary language. The assistant chooses the tools. Useful prompts:
            </p>
            <ul>
              <li>“Map life expectancy around the world from 1960 to the latest year.”</li>
              <li>“Here is a CSV of coffee consumption by country. Put it on a map and name the source.”</li>
              <li>“Map the population of European countries from 1970 to 2000, with the borders of each year.”</li>
              <li>“Show the Mongol Empire at its height.”</li>
              <li>“Make a GIF of Europe’s borders from 1900 to 1950.”</li>
              <li>“Color California, Oregon, and Washington, and frame the map on the United States.”</li>
              <li>“Look up Japan’s country guide, including every year of GDP.”</li>
              <li>“Change that map to a globe, then export a PNG.”</li>
              <li>“Here is a link to my map. What is in it, and which country is highest?”</li>
              <li>“In that map, change Finland to 11.8 and take out the population column.”</li>
              <li>“What happened to the borders of Europe between 1910 and 1920?”</li>
            </ul>
            <p>
              Tool results are text. The four tools that make or change a map also
              return structured content with <code>id</code>, <code>url</code>, and{' '}
              <code>summary</code>. <code>export_map</code> returns a download URL, and for images
              a small JPEG preview. A failed call sets <code>isError</code> and returns a short
              message the assistant can act on.
            </p>
            <p>
              One HTTP request may contain at most 5 tool calls. CSV text across one request may
              be at most 1 MB, and a CSV may have at most 300 columns.
            </p>
          </Section>

          <Section id="find-regions" title="find_regions">
            <p>
              Checks which country or subdivision names Terra Cognita recognizes, and suggests
              matches for the rest. With only a country, it lists that country’s states or
              provinces and their codes. With nothing, it lists all 251 countries. <code>create_map</code> checks names too, so this tool is
              for long or unusual lists. Read-only.
            </p>
            <ParamTable rows={[
              ['names', 'array of strings', 'none', 'Names or codes to check. At most 5,000 items. Each name at most 200 characters.'],
              ['detail', 'countries or provinces', 'countries', 'Ignored when country is set. Then the tool always searches subdivisions.'],
              ['country', 'string', 'none', 'List or search only this country’s subdivisions. At most 200 characters.'],
              ['former_states', 'boolean', 'false', 'List the states since 1900 that no longer exist, and the years each is drawn, for a map with historical_borders.']
            ]} />
            <p>With <code>detail</code> set to provinces, give <code>names</code> or a <code>country</code>.</p>
            <CopyableBlock>{`{ "names": ["USA", "Korea", "Czech Republic"] }`}</CopyableBlock>
            <CopyableBlock>{`{ "country": "Canada" }`}</CopyableBlock>
            <p>
              The reply starts with how many names were recognized. Unrecognized names are listed
              with up to five suggestions each, and at most 50 unrecognized names are shown. Former
              states such as USSR are listed separately, with the years they are drawn. For states
              before 1900, use <a href="#find-historical-states">find_historical_states</a>.
            </p>
          </Section>

          <Section id="list-indicators" title="list_indicators">
            <p>
              Finds World Bank and UN measures that <code>create_map</code> can use without any CSV.
              Read-only. All parameters are optional.
            </p>
            <ul>
              <li><code>search</code>: words the name must contain, such as <code>co2 per capita</code>. The first 30 matches are returned.</li>
              <li><code>provider</code>: <code>world_bank</code> or <code>united_nations</code>.</li>
              <li><code>splits_of</code>: the code of a UN measure, to list its splits, such as by sex or age. Each has its own code, like <code>sdg:SG_GEN_PARL~1</code>.</li>
            </ul>
            <CopyableBlock>{`{ "search": "co2 per capita" }`}</CopyableBlock>
            <p>Without parameters it lists the most used. These four World Bank codes are stored with the app, and others from the World Bank are read live:</p>
            <ul>
              <li><code>NY.GDP.MKTP.CD</code>: GDP, current US$</li>
              <li><code>SP.POP.TOTL</code>: Population, people</li>
              <li><code>NY.GDP.PCAP.CD</code>: GDP per capita, current US$ per person</li>
              <li><code>SP.DYN.LE00.IN</code>: Life expectancy, years</li>
            </ul>
          </Section>

          <Section id="read-measure" title="read_measure">
            <p>
              Returns the numbers of a World Bank or UN measure, with its definition, unit, source,
              providers, license and retrieval date. Use it to answer a question without a map, or to
              check one. Read-only.
            </p>
            <ParamTable rows={[
              ['measure', 'string', 'required', 'A World Bank or UN code from list_indicators.'],
              ['places', 'array of strings', 'none', 'Up to 50 countries to give every year of, with the source’s notes, such as estimated. The four measures stored with the app also take World Bank groups, such as World.'],
              ['year', 'integer', 'latest most countries report', 'Without places: lists every country for this year, highest first.'],
              ['from_year', 'integer', 'first year', 'With places: first year.'],
              ['to_year', 'integer', 'last year', 'With places: last year.']
            ]} />
            <CopyableBlock>{`{ "measure": "SP.DYN.LE00.IN", "places": ["Japan", "World"], "from_year": 2000 }`}</CopyableBlock>
            <p>Years and countries without a figure at the source are left out. They are never filled in.</p>
          </Section>

          <Section id="create-map" title="create_map">
            <p>
              Makes a map and returns a link of the form{' '}
              <code>https://terracognita.magnaopera.cc/app#m=…</code>. Give either{' '}
              <code>csv</code>, <code>measure</code>, or <code>project</code>. A map of colored places or points alone
              can omit all three if <code>place_colors</code> or <code>points_csv</code> is set.
            </p>
            <ParamTable rows={[
              ['title', 'string', 'required', 'Shown above the map. 1 to 200 characters.'],
              ['description', 'string', 'none', 'One or two sentences. At most 1,000 characters.'],
              ['csv', 'string', 'none', 'Place data. First column: names or codes. Other columns: numbers or categories. For a timeline, put the measure name in the first header cell and years in the rest. For points, use name, latitude, and longitude. size and color are optional.'],
              ['measure', 'string', 'none', 'A World Bank or UN code from list_indicators. Give csv or measure.'],
              ['project', 'string', 'none', 'The text of a project file (.json) from Terra Cognita, to open it as a map. Region values in the JSON form the Data panel takes also work. Other settings sent with it replace its own. A project that shows the historical atlas goes to create_history_map.'],
              ['more_csv', 'array of strings', 'none', 'Up to 5 extra yearly CSVs for the same places. Needs a yearly csv. Each needs its own name in the first header cell.'],
              ['points_csv', 'string', 'none', 'Points to put on top of a place map. name, latitude, longitude. size and color optional.'],
              ['place_colors', 'object of hex colors', 'none', 'A color for single places by name. Wins over the data. Works without csv or measure.'],
              ['calculated_fields', 'array of objects', 'none', 'Up to 10 new columns. Each has name, a, optional b, and operation: ratio, difference, percent, or year_over_year.'],
              ['compare_with', 'string', 'none', 'With measure: a second World Bank or UN code.'],
              ['comparison', 'chart, maps, or calculate', 'chart', 'How to compare two measures.'],
              ['operation', 'ratio, difference, or percent', 'ratio', 'Used when comparison is calculate. difference and percent need the same unit.'],
              ['source', 'string', 'none', 'Where the csv numbers come from. Always give it. At most 500 characters. World Bank and UN maps set this themselves.'],
              ['year', 'integer', 'latest', 'Year to show first. For a measure, the only year shown unless from_year or to_year is set.'],
              ['from_year', 'integer', 'none', 'For a measure: start of an animated timeline.'],
              ['to_year', 'integer', 'none', 'For a measure: end of an animated timeline.'],
              ['detail', 'countries or provinces', 'from the names', 'Force countries or first-level subdivisions.'],
              ['color_by', 'string', 'first numeric column', 'Column to color by. For a yearly csv, the measure name. At most 200 characters.'],
              ['colors', 'blues, viridis, warm, redBlue, pinkGreen, spectral', 'viridis', 'Color ramp for numbers.'],
              ['custom_colors', 'object', 'none', 'Own ramp: low and high hex colors, optional mid. Replaces colors.'],
              ['category_colors', 'object of hex colors', 'none', 'Color for each category value.'],
              ['reverse_colors', 'boolean', 'false', 'Flip the ramp.'],
              ['scale', 'linear, log, or quantile', 'log or linear', 'Default is log when a few values dwarf the rest, otherwise linear. A log scale needs every value above zero.'],
              ['min', 'number', 'data minimum', 'Low end of the color scale.'],
              ['max', 'number', 'data maximum', 'High end of the color scale.'],
              ['midpoint', 'number', 'none', 'Middle of a diverging ramp, such as 0.'],
              ['unit_prefix', 'string, or object of strings', 'none', 'Put before numbers, such as $. At most 8 characters. For several columns, give one for each by name.'],
              ['show_numbers', 'boolean', 'false', 'Write each place’s value on the map.'],
              ['short_numbers', 'boolean', 'true', 'true: 1.2M. false: 1,200,000.'],
              ['seconds_per_frame', 'number', '1', 'Timeline speed. From 0.05 to 60.'],
              ['lock_scale', 'boolean', 'true', 'One color scale for all years. false: a new scale each year.'],
              ['historical_borders', 'boolean', 'false', 'Changing borders: draw each year of a country timeline with the borders of that year, from 1900 to 2026. See Changing borders below.'],
              ['hide_timeline', 'boolean', 'false', 'Show one year without playback controls. View-only maps only.'],
              ['theme', 'system, light, or dark', 'system', 'Map theme.'],
              ['map_colors', 'object', 'app defaults', 'Optional water, land, and border hex colors.'],
              ['layers', 'object', 'lakes on', 'rivers, lakes, and grid. grid is the longitude and latitude lines. Lakes stay on unless set to false.'],
              ['rotation', 'number', '0', 'Globe turns per minute. From 0 to 60. 0.6 is gentle.'],
              ['author', 'string', 'Made with an AI assistant', 'Shown above the map. At most 200 characters.'],
              ['date', 'string', 'none', 'Shown above the map, such as 2026-12-30. At most 50 characters.'],
              ['editable', 'boolean', 'false', 'true: the link opens as a map anyone can edit. Default is view-only, with a button to make an editable copy.'],
              ['projection', 'naturalEarth, robinson, winkel3, mercator, equirectangular, vanDerGrinten', 'naturalEarth', '2D projection.'],
              ['view', 'map or globe', 'map', 'Flat map or 3D globe. Two maps side by side need the flat map.'],
              ['focus', 'string', 'none', 'One place to frame and highlight. Maps of one country’s subdivisions are framed already. "none" turns that off.'],
              ['focus_area', 'object', 'none', 'Instead of focus: west, south, east, north in degrees, optional name. To cross the date line, make west greater than east.']
            ]} />
            <CopyableBlock>{`{
  "title": "Coffee consumption",
  "csv": "country,Coffee (kg)\\nFinland,12\\nBrazil,5.8\\nUnited States,4.2",
  "source": "Example figures for illustration",
  "colors": "blues",
  "unit_prefix": ""
}`}</CopyableBlock>
            <CopyableBlock>{`{
  "title": "Life expectancy",
  "measure": "SP.DYN.LE00.IN",
  "from_year": 1960,
  "to_year": 2024
}`}</CopyableBlock>
            <CopyableBlock>{`{
  "title": "Population of selected states",
  "csv": "Population (millions),1980,2000\\nUSSR,265,\\nRussia,,147\\nFrance,54,59",
  "source": "Example figures for illustration",
  "historical_borders": true
}`}</CopyableBlock>
            <p>
              The text reply starts with the link, then a summary: how many places matched, any
              names that were not recognized, the field and scale, the timeline, the focus, and
              the source. Unrecognized names are left off the map. The structured reply is{' '}
              <code>{'{ id, url, summary }'}</code>.
            </p>
            <p>
              Names and codes both work. Ambiguous names such as <code>Korea</code> are skipped.
              Leave unknown values blank. Hex colors must look like{' '}
              <code>#1f77b4</code>.
            </p>
          </Section>

          <Section id="update-map" title="update_map">
            <p>
              Makes a changed copy of a map and returns a new link. The old link keeps showing
              the old map. Works on maps from <code>create_map</code>, and on maps shared from
              the app.
            </p>
            <ParamTable rows={[
              ['map', 'string', 'required', 'The link of the map to change, or its id. At most 500 characters.'],
              ['title', 'string', 'kept', 'Optional on update. Same limits as create_map.'],
              ['set_values', 'object of objects', 'none', 'Add or correct single values, by place and then column. null removes one. A new column name adds a column. Not for yearly measures.'],
              ['drop_columns', 'array of strings', 'none', 'Up to 50 columns, calculated fields, or yearly measures to take out. Fields calculated from them go too.'],
              ['remove', 'array of setting names', 'none', 'Settings to put back to their defaults. title, csv, and measure stay unless you send a new value.']
            ]} />
            <p>
              Every other <code>create_map</code> parameter can be sent, except <code>project</code>. Send only what changes.
              New <code>csv</code> or <code>measure</code> clears settings tied to the old columns
              or years. Setting <code>colors</code> clears <code>custom_colors</code>. Setting{' '}
              <code>focus</code> clears <code>focus_area</code>, and the reverse. Setting{' '}
              <code>editable</code> clears <code>hide_timeline</code>, and the reverse.
            </p>
            <h3>Changing the data</h3>
            <ul>
              <li><strong>All of it:</strong> send a new <code>csv</code> or <code>measure</code>. The look of the map stays. On a map shared from the app, send the <code>source</code> of the new numbers too.</li>
              <li><strong>A few numbers:</strong> use <code>set_values</code>. The rest of the data need not be sent again.</li>
              <li><strong>A yearly measure:</strong> send it in <code>more_csv</code>. One with a new name is added, and one with the same name replaces the old one.</li>
              <li><strong>Less of it:</strong> use <code>drop_columns</code>.</li>
              <li><strong>A World Bank or UN map:</strong> change <code>from_year</code>, <code>to_year</code>, <code>compare_with</code>, <code>comparison</code>, or <code>operation</code>, and it is made again from the source. On other maps these need a <code>measure</code>.</li>
            </ul>
            <p>
              Send <code>historical_borders: true</code> to add changing borders to a timeline that
              has none, including one shared from the app. They stay on when you send newer yearly
              data, and go when the new data has no years. For a history map, use{' '}
              <a href="#update-history-map">update_history_map</a>.
            </p>
            <CopyableBlock>{`{
  "map": "https://terracognita.magnaopera.cc/app#m=abcdefghijklmnopqrst",
  "view": "globe",
  "colors": "warm"
}`}</CopyableBlock>
            <CopyableBlock>{`{
  "map": "https://terracognita.magnaopera.cc/app#m=abcdefghijklmnopqrst",
  "set_values": { "Finland": { "Coffee (kg)": 11.8 }, "Brazil": { "Coffee (kg)": null } },
  "drop_columns": ["Population"]
}`}</CopyableBlock>
            <p>
              If the map is missing or expired, the call fails and asks for a new map.
            </p>
          </Section>

          <Section id="read-map" title="read_map">
            <p>
              Says what is in a saved map of either app: its title, its settings, and its columns,
              years, and places. Use it on a map someone shares, before changing it, or to answer
              questions about it. Read-only.
            </p>
            <ParamTable rows={[
              ['map', 'string', 'required', 'The link of the map, or its id.'],
              ['data', 'boolean', 'false', 'Include the numbers, as CSV that create_map can take. For a history map, the states of the year it opens on.']
            ]} />
            <CopyableBlock>{`{ "map": "https://terracognita.magnaopera.cc/app#m=abcdefghijklmnopqrst", "data": true }`}</CopyableBlock>
            <p>
              The settings have the names the other tools take, so they can be sent back to make a
              similar map. At most about 60,000 characters of a Terra Cognita map’s numbers are
              returned. When they are cut off, the reply says so, and <code>export_map</code> with
              format csv has all of them.
            </p>
          </Section>

          <Section id="export-map" title="export_map">
            <p>
              Makes a file from a saved Terra Cognita or Terra Historica map and returns a download
              link. CSV and JSON are made at once. Images, animations, pixel maps, and HTML files are rendered in a browser
              on the server and can take up to 100 seconds. Images also come back as a small
              JPEG preview.
            </p>
            <ParamTable rows={[
              ['map', 'string', 'required', 'The link of the map, or its id.'],
              ['format', 'png, jpeg, gif, webm, pixel, html, csv, json', 'required', 'png or jpeg image; gif or webm animation of a timeline; pixel, a flat-colored world without data; html, the interactive map in one file; csv, the data, or for a history map the states of the year it opens on; json, a project file the app, or the project parameter here, can open.'],
              ['size', 'integer 1 to 3', '2', 'For png and jpeg. 1 screen, 2 print, 3 poster.'],
              ['legend', 'boolean', 'true', 'Draw the legend.'],
              ['year_label', 'boolean', 'true', 'Write the year on the file.'],
              ['title_and_source', 'boolean', 'true', 'Write the title and source on the file.'],
              ['highlight_focus', 'boolean', 'true', 'Dim what is outside the area of focus.'],
              ['seconds_per_frame', 'number', 'the map’s speed', 'For gif and webm. From 0.05 to 60.'],
              ['from_year', 'integer', '50 years before the map’s year', 'For gif and webm of a history map: first year.'],
              ['to_year', 'integer', '100 years after from_year', 'For gif and webm of a history map: last year.'],
              ['year_step', 'integer 1 to 500', '1, or more for long spans', 'For gif and webm of a history map: years between frames.'],
              ['spin', 'number', 'none', 'For gif and webm of a globe: degrees to turn each frame. From 0 to 12.'],
              ['pixel', 'object', 'pixel defaults', 'For pixel: land, water, borders, borderWidth 1 to 20, rivers, lakes, km2PerPixel 20 to 1000, centralMeridian, output composite or one layer, order of all five layers from bottom to top, and outlines, the layers to outline in black.']
            ]} />
            <CopyableBlock>{`{
  "map": "https://terracognita.magnaopera.cc/app#m=abcdefghijklmnopqrst",
  "format": "png",
  "size": 2
}`}</CopyableBlock>
            <p>
              An animation of a history map has at most 300 frames, and a WebM video of one at most 45
              seconds. An animation of a Terra Cognita timeline has every year the map holds, with
              changing borders if they are on.
            </p>
            <p>
              CSV and JSON links look like <code>/api/maps/&lt;id&gt;.csv</code> and{' '}
              <code>/api/maps/&lt;id&gt;.json</code>. Other files look like{' '}
              <code>/api/exports/&lt;id&gt;.&lt;type&gt;</code> and are deleted after 7 days.
              Anyone with the file link can download it. If the globe cannot be drawn, the file
              shows the flat map and the reply says so.
            </p>
          </Section>

          <Section id="country-guide" title="country_guide">
            <p>
              Returns Terra Cognita’s guide to a country: a short description, capital, top
              exports, a Wikipedia link, and the latest GDP, population, GDP per capita, and life
              expectancy with world ranks. Also accepts a subdivision, which returns the country’s
              guide, and World Bank groups such as World or Sub-Saharan Africa. Read-only.
            </p>
            <ParamTable rows={[
              ['place', 'string', 'required', 'A country, subdivision, or World Bank group. 1 to 200 characters.'],
              ['history', 'boolean', 'false', 'Include every year of each figure.']
            ]} />
            <CopyableBlock>{`{ "place": "Japan", "history": true }`}</CopyableBlock>
            <p>
              If the place is not recognized, the call fails and suggests using{' '}
              <code>find_regions</code>.
            </p>
          </Section>

          <Section id="changing-borders" title="Changing borders">
            <p>
              Set <code>historical_borders</code> to <code>true</code> in <code>create_map</code> or{' '}
              <code>update_map</code>, and the map draws each year of a timeline with the borders of
              that year. The app calls this option <strong>Historical borders</strong>.
            </p>
            <ul>
              <li>It works on country timelines: a <code>csv</code> with years across the top, or a <code>measure</code> with <code>from_year</code> or <code>to_year</code>.</li>
              <li>It covers 1900 to 2026. Other years use today’s borders. A timeline with no year in that range is refused.</li>
              <li>The CSV can name states that no longer exist, such as USSR, Yugoslavia, East Germany, or Austria-Hungary. <code>find_regions</code> with <code>former_states: true</code> lists them.</li>
              <li>A former state shows its values only in the years the source draws it. The reply gives those years. Some have gaps: the source leaves out Czechoslovakia from 1969 to 1990, and draws its land as part of the Soviet Union.</li>
              <li>A country that did not exist yet is colored on its present-day land. World Bank figures are for present-day countries, so its value for 1960 sits on today’s outline.</li>
              <li>It does not work with states and provinces, points, a map of one year, or two measures shown side by side.</li>
            </ul>
            <p>
              For borders before 1900, or a map of who ruled what with no numbers, use{' '}
              <a href="#create-history-map">create_history_map</a>.
            </p>
          </Section>

          <Section id="find-historical-states" title="find_historical_states">
            <p>
              Looks up states, empires, and peoples in Terra Historica’s atlas of 0 AD to 2026.
              By name, it says when each was on the map, what it was called, and who ruled it. By
              year, it lists every state of that year with its size, form, and ruler, and the events
              of the year. Read-only.
            </p>
            <ParamTable rows={[
              ['query', 'string', 'none', 'Name or part of one, in English. At most 200 characters.'],
              ['year', 'integer', 'none', 'From 0 to 2026. Alone, lists every state of the year. With query, says what the state was in that year, and lists the territories it owned.'],
              ['about', 'boolean', 'false', 'Include the atlas’s sources and licenses, what was changed in them, and its limits.']
            ]} />
            <p>Give at least one of them.</p>
            <CopyableBlock>{`{ "query": "Prussia", "year": 1800 }`}</CopyableBlock>
          </Section>

          <Section id="find-historical-events" title="find_historical_events">
            <p>
              Lists what Terra Historica’s atlas notes about a span of years: landmark events, large
              states that appear or disappear, the periods, and the years when the most borders
              changed. For one year, it also names the states whose borders changed. Use it to choose
              the year or span of a history map. Read-only. All parameters are optional.
            </p>
            <ParamTable rows={[
              ['search', 'string', 'none', 'Words an event must contain. At most 200 characters.'],
              ['from_year', 'integer', '0', 'First year, from 0 to 2026. Alone, only that year.'],
              ['to_year', 'integer', '2026', 'Last year.']
            ]} />
            <CopyableBlock>{`{ "from_year": 1910, "to_year": 1920 }`}</CopyableBlock>
            <CopyableBlock>{`{ "search": "Constantinople" }`}</CopyableBlock>
            <p>At most 120 events are returned. Search, or give fewer years, to see the rest.</p>
          </Section>

          <Section id="create-history-map" title="create_history_map">
            <p>
              Makes a map of the world’s states and borders in one year, on a timeline the viewer can
              play, and returns a link of the form{' '}
              <code>https://terrahistorica.magnaopera.cc/app#m=…</code>. The borders are the atlas’s
              own, so it takes no data.
            </p>
            <ParamTable rows={[
              ['title', 'string', 'required', 'Shown above the map. 1 to 200 characters.'],
              ['description', 'string', 'none', 'One or two sentences. At most 1,000 characters.'],
              ['year', 'integer', 'with focus, the year that state was largest', 'Year to open on, from 0 to 2026. Needed without focus or project.'],
              ['project', 'string', 'none', 'The text of a project file (.json) from Terra Historica, to open it as a map. Other settings sent with it replace its own.'],
              ['color_by', 'form, empire_colonies, empire, core_colony, area, distinct, or blank', 'form', 'form of state, such as kingdom or republic; empire_colonies, each empire with its colonies in a lighter shade; empire, only the major empires; core_colony, states against colonies; area, size; distinct, a color for each state; blank, borders only.'],
              ['territories', 'lighter, merged, or separate', 'lighter', 'Colonies and other possessions: a lighter shade of their owner, merged into it, or separate states.'],
              ['show_only', 'string', 'none', 'One group of the legend to keep in full color, such as “British Empire” with color_by empire.'],
              ['highlight_changes', 'boolean', 'false', 'Highlight the borders that changed that year.'],
              ['show_names', 'boolean', 'true', 'Write the names of states on the map.'],
              ['color_seed', 'integer 1 to 9999', 'none', 'Another number gives other colors, where color_by has a color for each state.'],
              ['seconds_per_year', 'number', '0.22', 'Timeline speed. From 0.02, which is 50 years a second, to 60.'],
              ['hide_timeline', 'boolean', 'false', 'Show one year without playback controls. View-only maps only.'],
              ['focus', 'string', 'none', 'A state of that year to frame and highlight, such as “Ottoman Empire”.'],
              ['projection', 'the create_map list, equalEarth, or mollweide', 'naturalEarth', '2D projection.'],
              ['focus_area, view, theme, map_colors, layers, rotation, author, date, editable', 'as in create_map', 'as in create_map', 'The same as in create_map.']
            ]} />
            <CopyableBlock>{`{
  "title": "Empires in 1914",
  "year": 1914,
  "color_by": "empire_colonies",
  "view": "globe"
}`}</CopyableBlock>
            <CopyableBlock>{`{
  "title": "The Mongol Empire at its height",
  "focus": "Mongol Empire",
  "color_by": "distinct"
}`}</CopyableBlock>
            <p>
              The reply gives the year, the period, how many states are on the map, the largest groups
              in the legend, the focus, and the events of the year. If a focus could mean several
              states, or was not on the map that year, the call fails and says which names or years
              would work.
            </p>
          </Section>

          <Section id="update-history-map" title="update_history_map">
            <p>
              Makes a changed copy of a history map and returns a new link. Works on maps from{' '}
              <code>create_history_map</code>, and on history maps shared from Terra Historica.
            </p>
            <ParamTable rows={[
              ['map', 'string', 'required', 'The link of the map to change.'],
              ['remove', 'array of setting names', 'none', 'Settings to put back to their defaults. title and year stay unless you send a new value.']
            ]} />
            <p>
              Every <code>create_history_map</code> parameter except <code>project</code> can be sent. Send only what changes.
            </p>
            <CopyableBlock>{`{
  "map": "https://terrahistorica.magnaopera.cc/app#m=abcdefghijklmnopqrst",
  "year": 1939,
  "highlight_changes": true
}`}</CopyableBlock>
          </Section>

          <Section id="data" title="Data sources and licenses">
            <ul>
              <li>Geography: Natural Earth, public domain. Present-day countries and first-level subdivisions.</li>
              <li>Historical borders, in both apps: <a href="https://doi.org/10.5281/zenodo.14714684" target="_blank" rel="noopener noreferrer">Cliopatria</a> by the Seshat Global History Databank, modified. <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>. Early borders are scholarly estimates. Land without a color was not mapped by the source, and was not necessarily empty.</li>
              <li>World Bank measures: GDP, population, GDP per capita and life expectancy are a snapshot retrieved 25 September 2026. The rest are read from the World Bank when a map is made. CC BY 4.0 unless the map says otherwise. World Bank additional terms apply.</li>
              <li>UN measures: World Population Prospects 2024 and the Human Development Report (CC BY 3.0 IGO), and the SDG Global Database and Energy Statistics Database (free to reuse with credit, on UNdata’s terms). Dated copies stored with the app.</li>
              <li>Country profiles: CIA World Factbook via the CC0 factbook.json archive, retrieved 28 September 2026. These are archived profiles.</li>
              <li>Wikipedia: the country guide returns a link to the article.</li>
              <li>CSV numbers from an assistant: whatever source the assistant sends. Terra Cognita maps those numbers as given. If no source is given, the map says “not given”.</li>
            </ul>
            <p>
              World Bank and UN maps, and maps with historical borders, print their source and license. Keep
              that credit if you reuse the figures or the borders.
            </p>
          </Section>

          <Section id="limits" title="Limits">
            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead>
                  <tr><th>Limit</th><th>Value</th></tr>
                </thead>
                <tbody>
                  <tr><td>Requests to <code>/mcp</code></td><td>120 per address per minute. 600 for each address Claude uses.</td></tr>
                  <tr><td>Requests to <code>/api/</code> and <code>/mcp</code> together</td><td>100 per address per 10 seconds, at the Cloudflare edge.</td></tr>
                  <tr><td>Tool calls in one request</td><td>5</td></tr>
                  <tr><td>CSV in one request</td><td>1 MB across every CSV and project field, 300 columns in one CSV</td></tr>
                  <tr><td>Maps saved</td><td>20 per address per minute. 300 for each address Claude uses.</td></tr>
                  <tr><td>Maps saved each day</td><td>100 maps or 40 MB per address. 3,000 maps or 250 MB for everyone, with a separate allowance of that size for Claude. Counted separately in each app.</td></tr>
                  <tr><td>Rendered files each day</td><td>20 per address. 100 files or 400 MB for everyone, with a separate allowance of that size for Claude.</td></tr>
                  <tr><td>One rendered file</td><td>100 seconds, 24 MB. An animation of a history map: 300 frames, or 45 seconds of WebM.</td></tr>
                  <tr><td>Map kept</td><td>At least a year after it was last opened</td></tr>
                  <tr><td>Rendered file kept</td><td>7 days</td></tr>
                </tbody>
              </table>
            </div>
            <p>
              Per-minute limits are approximate and count separately in each Cloudflare location.
              When a daily limit is reached, new maps or files wait until the next day. Maps
              already saved still open. When a rendered export is refused, open the map and use
              its Export panel.
            </p>
            <p>These need the apps themselves:</p>
            <ul>
              <li>Pixel maps with more detail than 20 km² a pixel. The app goes to 1.</li>
              <li>Your own list of maps, and undo. They are kept in your browser, and the server cannot see them. To give an assistant one of those maps, share a link to it or send its project file.</li>
            </ul>
          </Section>

          <Section id="privacy" title="Privacy">
            <p>
              The server needs no account. The assistant sends the tool arguments you asked for,
              including any CSV, title, and source. The app stores the saved map and its data. Terra Cognita
              also stores the request used to make it, so <code>update_map</code> can change it later.
              Opening the map returns the map itself, and <code>read_map</code> describes the map, not
              the request. A project file or values you send are saved as part of the map.
              Rows whose place was not recognized are kept in that request too, although the map does not show them.
            </p>
            <p>
              Anyone with a map link can open the map and download its data. A view-only link
              hides editing controls. Saved maps stay until they expire, and cannot be deleted sooner.
            </p>
            <p>
              To count daily limits, the server keeps the caller’s address until the next day.
              An IPv6 address counts as its whole /64. Claude’s users share a few addresses, so
              those addresses have a larger allowance and are counted as one pool.
            </p>
            <p className="callout">
              Send only information you are willing to store on the server and share by link.
            </p>
          </Section>

          <Section id="versioning" title="Versioning">
            <p>
              The server reports version <code>2.1.0</code> in its MCP <code>serverInfo</code>.
              Saved maps stay at share format <code>v: 1</code>. New optional fields are omitted
              when empty, so an older map still opens.
            </p>
            <p>
              Tool names have stayed the same as tools were added. A client that cached an older
              tool list should refresh it. In ChatGPT, a workspace admin may need to refresh the
              plugin’s tools after a server change.
            </p>
            <p>
              Version 2.1.0 added <code>read_map</code>, <code>read_measure</code>, and{' '}
              <code>find_historical_events</code>, project files, and changes to the data of any map.
            </p>
            <p>
              Version 2.0.0 renamed the Terra Cognita MCP to the Terra Suite MCP, and added the three
              history tools and <code>historical_borders</code>. The address is the same, so an
              existing connection keeps working under its old name. Remove the connector and add it
              again to pick up the new name, the logo, and the newer tools. Terra Historica’s own
              server became this one, so its address now has these tools too.
            </p>
            <p>
              Changes are listed in the project <a href="https://github.com/magnaoperacc/terra-cognita/blob/main/CHANGELOG.md" target="_blank" rel="noopener noreferrer">change log</a>.
            </p>
          </Section>

          <Section id="troubleshooting" title="Troubleshooting">
            <dl className="faq">
              <dt>The client cannot connect.</dt>
              <dd>Use <CopyableBlock as="code" text={ENDPOINT} /> with Streamable HTTP or HTTP, and no authentication. A browser visit to that address opens the Support page. Confirm the client can reach a public HTTPS URL on port 443.</dd>

              <dt>ChatGPT opens this site instead of connecting.</dt>
              <dd>The address was pasted into a chat. Add it as a custom MCP server from Plugins, then turn the plugin on in a new chat.</dd>

              <dt>The assistant cannot see the new tools or the logo.</dt>
              <dd>Remove the connector and add it again. In ChatGPT, refresh the plugin’s tool list if your workspace uses a frozen snapshot.</dd>

              <dt>The map does not appear beside the chat.</dt>
              <dd>Open the link in the reply. MCP Apps support depends on the assistant, the plan, and the app.</dd>

              <dt>The assistant says it cannot draw changing borders.</dt>
              <dd>It may be using an older tool list. Remove the connector and add it again. Changing borders need a timeline of countries with at least one year from 1900 to 2026.</dd>

              <dt>A former state disappears partway through a timeline.</dt>
              <dd>The source does not draw it in those years. Call <code>find_regions</code> with <code>former_states: true</code> to see the years of each one.</dd>

              <dt>Some places are missing from the map.</dt>
              <dd>The names were not recognized, or a name could mean more than one place. Call <code>find_regions</code>, fix the names, then call <code>update_map</code> with the corrected CSV, or with only those places in <code>set_values</code>.</dd>

              <dt>The assistant says it cannot save a map or make a file.</dt>
              <dd>A per-minute or daily limit was reached. Wait a minute, or try again tomorrow. For a file, open the map and use Export.</dd>

              <dt>A map link no longer opens.</dt>
              <dd>A saved map is deleted after at least a year without being opened. Ask for a new map.</dd>

              <dt>A download link no longer works.</dt>
              <dd>Rendered files are deleted after 7 days. Export the file again, or export it from the map.</dd>

              <dt>The numbers look wrong.</dt>
              <dd>Check the source beside the map. For a CSV, that source is what the assistant reported. World Bank and UN maps name their source and retrieval date in the reply.</dd>
            </dl>
          </Section>
        </div>
      </div>
    </SitePage>
  );
}
