import { useEffect } from 'react';
import { CopyableBlock } from '../ui/common/CopyButton.jsx';
import { SitePage, SiteLink } from './SiteChrome.jsx';
import { CONTACT_LINKS } from './contact.js';

const SECTIONS = [
  ['getting-started', 'Getting started'],
  ['exploring', 'Exploring and selecting regions'],
  ['world-bank', 'World Bank and UN maps'],
  ['importing', 'CSV and JSON import'],
  ['points', 'Latitude and longitude points'],
  ['colouring', 'Colouring and scales'],
  ['calculated', 'Calculated fields'],
  ['timelines', 'Timelines'],
  ['focus', 'Area of focus'],
  ['exporting', 'Exporting'],
  ['sharing', 'Share links and view-only'],
  ['ai', 'Making maps with an AI assistant'],
  ['mobile', 'Mobile use'],
  ['offline', 'Offline use'],
  ['troubleshooting', 'Troubleshooting'],
  // There is nowhere to send a report until contact.js lists somewhere.
  ...(CONTACT_LINKS.length ? [['feedback', 'Bug reports and feature requests']] : [])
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

export default function Support({ path }) {
  // The browser looks for #section before React has drawn it, so a link
  // straight to a section has to be followed once the page exists.
  useEffect(() => {
    const id = location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);

  return (
    <SitePage
      path={path}
      title="Support"
      lead="How each part of Terra Cognita works, and what to do when something looks wrong."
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
          <Section id="getting-started" title="Getting started">
            <p>
              Open <SiteLink to="/app">the app</SiteLink>. There is nothing to install and no
              account to create. The data you import stays in your browser until
              you <a href="#sharing">copy a share link</a>, which saves a copy of that map on our
              server. Maps made by <a href="#ai">an AI assistant</a> are saved there too.
            </p>
            <p>
              <strong>New map</strong> starts one from a CSV or a project file, from a blank map, or from an
              example. Inside a map, the bar at the top opens <strong>Data</strong>, <strong>Style</strong>,
              and <strong>Export</strong>. Choose one again, or press <kbd>Escape</kbd>, to close it.
            </p>
            <p>
              <strong>Explore</strong>, on the list of maps, has country guides and maps of World Bank and UN data.{' '}
              <strong>Save as a map</strong> keeps what you see there as a map of your own.
            </p>
            <p>
              Undo and redo are <kbd>⌘Z</kbd> and <kbd>⇧⌘Z</kbd>, or{' '}
              <kbd>Ctrl+Z</kbd> and <kbd>Ctrl+Shift+Z</kbd>. They cover data and styling, not
              View settings.
            </p>
            <p>
              Every dropdown has a search box: open it and type to narrow the list.
            </p>
          </Section>

          <Section id="maps" title="Your maps">
            <p>
              <strong>Your maps</strong> lists every map you have made or opened. A map has one name, which is
              also the title on its links, images, and files. Click the name to change it.
            </p>
            <ul>
              <li>Everything is saved as you work. The words beside the name say so, and say when it could not be saved.</li>
              <li>The <strong>⋯</strong> menu renames, duplicates, downloads, or deletes a map. A deleted map stays under <strong>Recently deleted</strong> for 30 days.</li>
              <li>Opening a project file or an editable link always adds a map. It never replaces the one you have open.</li>
              <li>If the same map is open in two tabs and both change it, the app asks which to keep.</li>
              <li>Maps are kept in this browser only. Clearing its site data removes them, so <strong>Download</strong> a project file of anything you could not bear to lose.</li>
            </ul>
          </Section>

          <Section id="exploring" title="Exploring and selecting regions">
            <ul>
              <li><strong>3D globe</strong>: drag to rotate, scroll to zoom. Set the rotation in turns per minute under <strong>View</strong>; zero holds it still.</li>
              <li><strong>2D map</strong>: drag to pan, scroll to zoom, and choose from six projections under <strong>View</strong>: Natural Earth, Robinson, Winkel Tripel, Mercator, Equirectangular, and Van der Grinten.</li>
              <li><strong>Hover</strong> shows a region’s values. In Explore, before you pick an indicator, it shows key figures, trends, and rankings for the country.</li>
              <li><strong>Click</strong> in Explore opens a country guide and zooms to the country; closing the guide puts the view back. In your own map it opens the region panel, where you can set a manual colour or add your own label and value fields.</li>
              <li><strong>Search</strong> matches a name, an ISO code, or an administrative code, and opens the result. The view moves to it in Explore and on the globe; in your own map, the 2D view highlights it without moving.</li>
              <li><strong>Detail</strong>, under <strong>View</strong>: <strong>National</strong> shows 251 countries and territories; <strong>Subnational</strong> shows 4,596 first-level subdivisions such as states, provinces, and prefectures. World Bank and UN maps are national only, so clear the indicator first.</li>
              <li><strong>Layers</strong>: rivers, lakes, and a graticule, under <strong>View</strong>.</li>
            </ul>
          </Section>

          <Section id="world-bank" title="World Bank and UN maps">
            <p>
              In <strong>Explore</strong>, choose one of the cards, such as GDP or Fertility rate, or
              choose <strong>Search all measures</strong> to find any of thousands on economy, health,
              education, population, energy, environment and more. Filter the search by source or
              topic. The map opens on the latest year that most countries report, and the timeline
              along the bottom goes through the rest. <strong>Clear indicator map</strong> returns to
              the plain map.
            </p>
            <ul>
              <li>Some UN measures are split, such as by sex, age or fuel. Choose which under <strong>Show</strong>.</li>
              <li>Turn on <strong>Historical borders</strong> in the timeline to draw each year with the borders of that year. The figures are still those of present-day countries, so each keeps its own land inside a former state such as the USSR. Land that was a separate territory then, such as Alaska before 1959, stays grey.</li>
              <li>The search lists measures with yearly figures for at least two countries and terms that allow reuse. The ones left out, and why, are in <a href="/data/measures/left-out.json">this list</a>.</li>
            </ul>
            <p>To compare two indicators, choose a second one, from either source, under <strong>Compare indicators</strong>, then a comparison view:</p>
            <ul>
              <li><strong>Country A/B chart</strong> plots each country by both values. Select a point to open that country.</li>
              <li><strong>Synchronized map A / map B</strong> shows two 2D maps that move together. The 3D globe shows indicator A only.</li>
              <li><strong>Calculated map</strong> colours countries by A divided by B, A minus B, or A as a percentage of B. The last two need indicators in the same unit.</li>
            </ul>
            <p>
              Comparisons use only the countries and years that both indicators cover. Gaps are
              missing observations and are never estimated.
            </p>
            <p>
              GDP, Population, GDP per capita, Life expectancy and all UN figures are dated copies
              stored with the app. Other World Bank measures are read from the World Bank when you
              choose them, which needs a connection and tells the World Bank which measure you
              asked for. A map you save or share keeps its own copy. The retrieval date is above the map.
              Definitions, providers, and licence terms are under <strong>Definition, source &amp;
              rights</strong>.
            </p>
          </Section>

          <Section id="importing" title="CSV and JSON import">
            <p>Open <strong>Data</strong> and choose <strong>Import CSV or JSON</strong>, drop a file on the map, or use <strong>Paste data</strong>. A simple file has one row per region:</p>
            <CopyableBlock>{`code,GDP
USA,29298013000000
CAN,2242182000000
Japan,4204494000000`}</CopyableBlock>
            <h3>Check the columns</h3>
            <p>
              A CSV opens a preview first, with the number of rows that matched and a role for
              each column:
            </p>
            <ul>
              <li><strong>Region key</strong> identifies the region. The first column gets this role; if yours is elsewhere, give that column the role and change the first one. Exactly one column must have it.</li>
              <li><strong>Value field</strong> becomes a field you can colour by.</li>
              <li><strong>Color</strong> paints the region directly, with a hex code such as <code>#c0392b</code>. A column named <code>color</code>, <code>colour</code>, <code>fill</code>, or <code>hex</code> gets this role.</li>
              <li><strong>Ignore</strong> leaves the column out.</li>
              <li><strong>Latitude</strong> and <strong>Longitude</strong> import <a href="#points">points</a> instead of regions.</li>
            </ul>
            <p>
              Rows that match nothing are listed in the preview and skipped. Importing again adds to
              the map: a field with the same name is updated, and the rest are kept.
            </p>
            <h3>Naming regions</h3>
            <p>
              Names and codes both work. For countries, use common names such
              as <code>United States</code>, <code>UK</code>, or <code>Czech Republic</code>, World
              Bank spellings, or two- and three-letter ISO codes such as <code>US</code>{' '}
              and <code>USA</code>. For states and provinces, use names or ISO 3166-2 codes such
              as <code>US-CA</code>. Set the detail level under <strong>View</strong> before importing.
            </p>
            <p>
              Codes are the safest choice, because some names could mean two places. A country name
              such as <code>Korea</code> is skipped. When a state or province name is used in more than one
              country, the app goes by the other rows: <code>Florida</code> is in the United States
              if the rest of the file is US states.
            </p>
            <p>
              <strong>Data → CSV templates</strong> downloads every accepted code, national or
              subnational, with empty columns for one value or for eleven years.
            </p>
            <h3>Writing numbers</h3>
            <ul>
              <li><code>$1.2T</code>, <code>18.4%</code>, <code>(3,200)</code>, and <code>42 million</code> all work. The short forms are K, M, B, and T; brackets mean a negative number.</li>
              <li>Use a point for decimals. Commas are read as thousands separators, so <code>1,5</code> becomes 15.</li>
              <li>Columns may be separated by commas, semicolons, or tabs.</li>
            </ul>
            <h3>JSON</h3>
            <p>
              <strong>Download project file</strong>, under <strong>Export</strong>, makes a file that opens
              here again as a map of its own. You can also write region
              data by hand, using codes rather than names:
            </p>
            <CopyableBlock>{`{
  "USA": { "fields": [{ "k": "GDP", "v": "$27.4T" }] },
  "CAN": { "color": "#c0392b" }
}`}</CopyableBlock>
            <p>
              Hand-written data replaces the region data of the map you have open. Undo brings the
              previous data back. A project file never replaces anything: it is added to your maps.
            </p>
          </Section>

          <Section id="points" title="Latitude and longitude points">
            <p>A CSV with latitude and longitude columns adds dots to the map and the globe:</p>
            <CopyableBlock>{`name,lat,lng,size,color
Nairobi,-1.29,36.82,8,#1f77b4
Lima,-12.05,-77.04,5,#e76f51`}</CopyableBlock>
            <ul>
              <li>The coordinates must be decimal degrees, in columns named <code>lat</code> or <code>latitude</code> and <code>lng</code>, <code>lon</code>, or <code>longitude</code>. Columns with other names can be given the role in the preview.</li>
              <li><code>name</code>, <code>size</code> (2 to 30), and <code>color</code> (a six-digit hex code) are optional.</li>
              <li>Points keep the size and colour in the file. Ramps and calculated fields apply to regions only.</li>
              <li>Another import adds more points. Remove them all under <strong>Data → Loaded data</strong>.</li>
            </ul>
          </Section>

          <Section id="colouring" title="Colouring and scales">
            <p>
              Open <strong>Style</strong>. Fields that are mostly numbers, and text fields
              whose values repeat, are detected automatically. A field needs values for at least two
              regions. With several fields loaded and no timeline, the <strong>Showing</strong> button over
              the map switches between them.
            </p>
            <ul>
              <li><strong>Ramps</strong>: Blues, Viridis, Warm, Red ↔ Blue, Pink ↔ Green, Spectral, or a custom range where you pick the low, optional middle, and high colours. <strong>Reverse ramp</strong> flips any of them.</li>
              <li><strong>Scales</strong>: linear, quantile, or log, for ramps that run from low to high. Quantile puts a similar number of regions in each of seven colours. A new measure starts on log when a few values are far larger than the rest, and on linear otherwise.</li>
              <li><strong>Log</strong> treats zero and negative values as no data. If your field contains any, also set a minimum clamp above zero; otherwise the remaining values are coloured on a linear scale.</li>
              <li><strong>Two-sided ramps</strong> (Red ↔ Blue, Pink ↔ Green, Spectral, and a custom range with a middle colour) have a <strong>Midpoint</strong> instead. They are always linear on each side of it, and the quantile and log settings do not change that.</li>
              <li><strong>Clamps</strong>: set a minimum or maximum to stop one outlier flattening everything else. <strong>Use the data extremes</strong> resets them.</li>
              <li><strong>Units</strong>: <strong>Unit shown before</strong> puts a symbol such as $ in front of plain numbers in the legend, tooltip, and map labels. Each field has its own, and it never changes the value.</li>
              <li><strong>Numbers on the map</strong>: <strong>Show numbers on the map</strong> prints each region’s value, in full or shortened to <code>18.3T</code>. Where labels would overlap, the largest values are kept.</li>
              <li><strong>Categorical fields</strong> get one colour per category, each individually editable.</li>
              <li><strong>Manual colours win.</strong> A colour set in the region panel or a Color column overrides the ramp for that region.</li>
            </ul>
            <p>
              <strong>View</strong> sets the default land, water, and border colours. They never
              change a value or a computed colour.
            </p>
          </Section>

          <Section id="calculated" title="Calculated fields">
            <p>
              <strong>Style → Calculated fields</strong> makes a new field from ones you
              have loaded. Choose the fields and a calculation, give the result a name, and select{' '}
              <strong>Add calculated field</strong>. Then pick it under <strong>Field</strong> to map it.
            </p>
            <ul>
              <li><strong>Ratio</strong> is A divided by B, <strong>difference</strong> is A minus B, and <strong>A as % of B</strong> is the ratio times 100.</li>
              <li><strong>Year-over-year change in A</strong> needs a timeline. It is this year’s value minus last year’s, in the field’s own unit, not a percentage.</li>
              <li>A region is left blank when a value is missing or the calculation would divide by zero.</li>
              <li>Only the timeline series on screen can be combined with other fields. To combine two measures, import them as columns of one ordinary CSV.</li>
            </ul>
          </Section>

          <Section id="timelines" title="Timelines">
            <p>A timeline is one wide CSV: the region down the first column, the year across the top row.</p>
            <CopyableBlock>{`GDP (current US$),2020,2021,2022
USA,21375281000000,23725645000000,26054614000000
CHN,14687744000000,17820460000000,17881782000000`}</CopyableBlock>
            <ul>
              <li>Import it like any other CSV. A header row that is mostly four-digit years, with at least two of them, is read as a timeline.</li>
              <li>The top-left cell names the series. A general heading such as <code>Country Code</code> is ignored, and the series is called “Value”.</li>
              <li><strong>Replace series</strong> swaps the measure on screen for another file. <strong>Add series</strong> keeps both and lets you switch between them.</li>
              <li>Playback runs at the <strong>sec / frame</strong> you set. Drag the slider to any year.</li>
              <li><strong>Lock color scale</strong> (on by default) fits the ramp to every year at once, so the colours show the data moving. The quantile scale is the exception: it regroups regions each year.</li>
              <li><strong>Show numbers</strong> prints each region’s value for the year on the map.</li>
              <li>The tooltip shows the value for the year you are looking at. If a region has a more recent one, or none for that year, the latest available is listed separately.</li>
              <li><strong>Historical borders</strong> draws each year from 1900 with the borders of that year. Rows can then name former states such as USSR. A country that did not exist yet is coloured on its present-day land. Off by default, and for country timelines only, your own or from Explore. An <a href="#ai">AI assistant</a> can turn it on too.</li>
            </ul>
          </Section>

          <Section id="focus" title="Area of focus">
            <p>
              A focus outlines one area, dims everything around it, and moves the view to fit. It
              never changes the data or the colours inside it.
            </p>
            <ul>
              <li><strong>One region</strong>: click it and choose <strong>Focus on</strong> in its panel. Explore does this for you when you select a country.</li>
              <li><strong>A rectangle</strong>: choose <strong>View → Draw an area</strong> and drag on the 2D map, in any projection, or on the 3D globe. It covers every region whose centre falls inside, and shows in both views.</li>
              <li>The bar over the map lets you refit the view, change the focus, or clear it.</li>
            </ul>
            <p>
              The focus is saved with the map and included in share links and exports. To leave
              it out of an image, switch off <strong>Highlight the area of focus</strong> under{' '}
              <strong>Export</strong>. Setting a focus stops the globe turning.
            </p>
          </Section>

          <Section id="exporting" title="Exporting">
            <p>Open <strong>Export</strong>.</p>
            <ul>
              <li><strong>PNG</strong> and <strong>JPEG</strong> capture the current view at 1×, 2×, or 3× the on-screen resolution. The background is always filled in, not transparent.</li>
              <li><strong>GIF</strong> and <strong>WebM</strong> animate a loaded timeline, one frame per year, up to 1,000 pixels wide. They start at the timeline’s speed, and you can set a different one. From the globe you can also add a rotation.</li>
              <li>WebM records in real time, so a long timeline takes as long as it plays. Browsers that cannot record it export a GIF instead. Either export can be cancelled.</li>
              <li><strong>Include title and source</strong> adds a caption in the top-left corner with the title and source you type. Leave either one blank to omit it.</li>
              <li>The color scale and the year stamp are optional. Numbers appear if they are switched on for the map.</li>
              <li>These exports carry a small Terra Cognita mark in the top-right corner. World Bank and UN maps also print their source and licence along the bottom.</li>
            </ul>
            <p>
              <strong>Download interactive map</strong> saves the current map as one HTML file of
              about 6 to 8 MB. It opens in any modern browser without a connection, on the view you
              left it on, with your data, colours, legend, and timeline. Whoever opens it can switch
              between the globe and the 2D map, change the projection, layers, and field shown, zoom,
              search, play the timeline, and download images and data, but cannot edit the map.
            </p>
            <p>
              The file holds only the detail level on screen, National or Subnational. Anyone who has
              it can extract the data, so do not use it for anything confidential.
            </p>
            <p>
              <strong>Pixel map</strong>, on the 2D map only, exports the whole world as a PNG in
              solid colours with crisp edges, without your data, labels, or the mark. You can choose
              its colours, border thickness, layers, and resolution.
            </p>
            <p>
              <strong>Data files</strong> downloads a project file, which reopens for editing, or a
              CSV for analysis. With a timeline loaded, the CSV has one row per region and year, so
              keep the project file if you want to load the map again.
            </p>
          </Section>

          <Section id="sharing" title="Share links and view-only">
            <p>
              <strong>Copy shareable link</strong> saves a copy of the map on our server and copies a
              short link to it. The copy holds its data, colours, scales, projection, area
              of focus, timeline, and current year.
            </p>
            <ul>
              <li>The link does not save your zoom, pan, or globe position. To make it open on a particular area, set an <a href="#focus">area of focus</a> first.</li>
              <li>It carries only the map on screen.</li>
              <li>It is a copy. Later changes to your map do not reach people who already have the link, and theirs do not reach you.</li>
              <li>Whoever opens it gets a new map of their own, beside any they already have. A view-only link is only looked at, and nothing is saved.</li>
            </ul>
            <p>
              Switch on <strong>View only</strong> before copying to hide the editing controls. You
              can add a title, description, source, date, and author for the banner. The recipient
              can explore, search, select regions, and play the timeline, but cannot change the data,
              the field shown, its ramp and scale, the projection, the map colours, or the layers.
              They can still switch between the globe and the 2D map, turn the globe, set an area of
              focus, and download the images and data. Turn off <strong>Interactive
              timeline</strong> to show a single year without playback controls.
            </p>
            <p className="callout">
              Anyone with the link can open the map and read its data, and view-only does not change
              that: it hides controls, and the recipient can choose <strong>Make an editable
              copy</strong>. There is no way to delete a shared map early. It is deleted after at
              least a year without being opened. Do not share anything confidential this way.
            </p>
            <p>
              Links made before December 2026 carried the whole map in the address. They no longer
              open, so copy a new link from your map. To send a map without saving it on the
              server, use a project file or an interactive map file instead.
            </p>
          </Section>

          <Section id="ai" title="Making maps with an AI assistant">
            <p>
              The Terra Suite MCP lets Claude, ChatGPT, and other AI assistants that support MCP
              connectors make maps for you, in Terra Cognita and
              in <a href="https://terrahistorica.magnaopera.cc/">Terra Historica</a>. Add a custom
              connector with this address, then ask for a map:
            </p>
            <CopyableBlock as="code" text="https://terracognita.magnaopera.cc/mcp" />
            <p>
              No account or key is needed. Setup for Claude, Claude Code, Cursor, VS Code, Gemini,
              and other clients, plus a reference for every tool, is on
              the <SiteLink to="/docs/mcp">MCP documentation</SiteLink> page.
            </p>
            <p>
              The assistant can map data you give it, or any World Bank
              or UN measure in <strong>Explore</strong>, and can set colors, labels, timelines, calculated
              fields, comparisons, layers, the globe and an area of focus. It can also look up a
              country&rsquo;s guide, read the figures of any World Bank or UN measure, and check which
              place names Terra Cognita recognizes.
            </p>
            <h3>Working on a map you have</h3>
            <ul>
              <li><strong>Ask about it</strong>: give the assistant a share link and ask what the map shows, or for its numbers.</li>
              <li><strong>Change it</strong>: ask for another look, a corrected number, another column or year, or new data. You get a new link, and the old one keeps showing the old map.</li>
              <li><strong>Send a project file</strong>: give the assistant a project you downloaded, and it opens it as a map.</li>
            </ul>
            <h3>Changing borders and history</h3>
            <ul>
              <li>Ask for a timeline &ldquo;with the borders of each year&rdquo; and it is drawn with <strong>Historical borders</strong> on, from 1900 to 2026. Your data can name former states such as USSR.</li>
              <li>Ask for a year or an empire, such as &ldquo;the world in 1500&rdquo; or &ldquo;the Ottoman Empire at its height&rdquo;, and you get a Terra Historica map. It covers 0 AD to 2026 and needs no data. You can also ask what happened in a year or a century.</li>
            </ul>
            <h3>Seeing the map</h3>
            <p>
              In Claude the map opens beside the chat, and in ChatGPT on the full screen, where your plan
              and app support it. The assistant always gives you a link as well. In Gemini, and anywhere
              else the map does not appear, select that link. It opens the map view-only. Choose <strong>Make
              an editable copy</strong> to work on it yourself, or ask the assistant for an editable link.
            </p>
            <h3>Getting files</h3>
            <p>
              Ask for a PNG, JPEG, GIF, WebM video, pixel map, offline web page, CSV or project file, and the
              assistant replies with a download link. Images, videos and web pages are deleted after a week,
              and only so many can be made each day. When that runs out, open the map and use
              its <strong>Export</strong> panel, which has no limit.
            </p>
            <h3>If you connected before</h3>
            <p>
              This was called the Terra Cognita MCP until December 30, 2026. The address is the same, so
              your connection still works. To get the new name, changing borders and history maps, remove
              the connector and add it again.
            </p>
            <h3>The logo</h3>
            <p>
              Terra Suite sends its logo when you connect. Each assistant decides whether to show it. If a form asks
              for an icon, use <a href="/logo-256.png" download>this file</a>.
            </p>
            <h3>Connecting ChatGPT</h3>
            <p>
              Pasting the address into a chat does not connect it. ChatGPT can only open it as a web
              page, which leads back here. Add it as a custom MCP server first:
            </p>
            <ol>
              <li>On a computer, open <a href="https://chatgpt.com/plugins" target="_blank" rel="noopener noreferrer">chatgpt.com/plugins</a> and sign in.</li>
              <li>Select the plus button, then <strong>Add custom MCP server</strong>.</li>
              <li>Name it Terra Suite, add <a href="/logo-256.png" download>the logo</a> if there is a place for an icon, and enter the address above under <strong>Connection</strong>.</li>
              <li>Choose no authentication, accept the warning, then select <strong>Create as a plugin</strong>.</li>
              <li>Start a new chat with Terra Suite turned on and ask for a map.</li>
            </ol>
            <p>
              If you cannot see that option, your ChatGPT plan or workspace may not allow custom MCP
              servers. OpenAI decides this and changes the steps from time to time, so check <a href="https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt" target="_blank" rel="noopener noreferrer">OpenAI&rsquo;s
              guide</a>. Other clients are covered on
              the <SiteLink to="/docs/mcp">MCP documentation</SiteLink> page.
            </p>
            <h3>Before you use the map</h3>
            <p>
              Check the numbers. The source beside the map is what the assistant reported, and
              the apps do not verify it. Borders before modern times are scholarly estimates.
            </p>
            <p className="callout">
              These maps are saved on the server like any <a href="#sharing">share link</a>, with the
              data and title the assistant sent. Anyone with the link can open one or download its data, and it is deleted
              after at least a year without being opened. Do not use this for confidential information.
            </p>
          </Section>

          <Section id="mobile" title="Mobile use">
            <ul>
              <li>On a phone, the map’s tabs move to the bottom of the screen and panels open as bottom sheets.</li>
              <li>Rotating the device refits the map without a reload.</li>
              <li>The 3D globe needs WebGL. If it is unavailable the app uses the 2D map automatically.</li>
              <li>Subnational detail is a much larger map and can be slow on older phones. National is lighter.</li>
            </ul>
          </Section>

          <Section id="offline" title="Offline use">
            <p>
              The hosted app needs a connection to load. To look at a map without one, use{' '}
              <strong>Download interactive map</strong> under <a href="#exporting">Export</a>. That
              file can be explored but not edited, so keep a project file too if you want to carry on
              working on the map later.
            </p>
            <p>
              Developers with the source code can build the whole workspace as one HTML file that
              works without a connection, using <code>npm run build:offline</code>.
            </p>
          </Section>

          <Section id="troubleshooting" title="Troubleshooting">
            <dl className="faq">
              <dt>Some rows in my CSV were “not found”.</dt>
              <dd>The region column did not match a code or a name the app knows, or the name could mean more than one place. <strong>Data → Matching</strong> lists the rows that were skipped. Use codes from a CSV template, and check that <strong>View → Detail</strong> is National for countries or Subnational for states and provinces.</dd>

              <dt>My data loaded but the map did not change colour.</dt>
              <dd>Open <strong>Style</strong> and check that your field is selected. If it is not listed, fewer than two regions have a value, or too many of the values are not readable as numbers.</dd>

              <dt>Some regions are grey.</dt>
              <dd>They have no value for this field or year. The legend shows the “No data” colour. On a log scale, zero and negative values count as no data too.</dd>

              <dt>One country is dark and everything else is pale.</dt>
              <dd>An outlier is stretching the scale. Set a maximum clamp, or use the quantile or log scale with a one-directional ramp such as Blues.</dd>

              <dt>Changing the scale does nothing.</dt>
              <dd>Two-sided ramps are always linear. Choose Blues, Viridis, Warm, or a custom range without a middle colour.</dd>

              <dt>The globe will not appear.</dt>
              <dd>WebGL is unavailable or disabled, so the app uses the 2D map. Everything except the 3D view still works.</dd>

              <dt>A shared link will not open.</dt>
              <dd>Check that the whole link was copied. A shared map is deleted after at least a year without being opened, and links made before December 2026 no longer work. Ask the sender for a new one.</dd>

              <dt>The app will not make a share link.</dt>
              <dd>Check your connection. If the app says the map is too large, send a project file instead. If it says too many links were made, wait a minute and try again. If it says no more links can be saved today, try again tomorrow or send a project file.</dd>

              <dt>My AI assistant says it cannot save a map.</dt>
              <dd>Too many maps were made in the last minute. Wait a minute, then ask again.</dd>

              <dt>The app says my map could not be saved.</dt>
              <dd>The browser’s storage for this site may be full or turned off. Download the map to keep your work, then delete maps you no longer need.</dd>

              <dt>My work disappeared.</dt>
              <dd>Look under <strong>Recently deleted</strong> on the list of maps first. Maps are kept in this browser, so private windows, cleared site data, and a different browser or device all start empty. Open a project file to bring one back.</dd>
            </dl>
          </Section>

          {!!CONTACT_LINKS.length && <Section id="feedback" title="Bug reports and feature requests">
            <p>
              Bug reports are welcome. The contact links are on
              the <SiteLink to="/about">About page</SiteLink>. Useful things to include:
            </p>
            <ul>
              <li>What you expected and what happened instead.</li>
              <li>2D or 3D, National or Subnational.</li>
              <li>Browser and device.</li>
              <li>A share link or a project file that reproduces it, if the data can be shared.</li>
            </ul>
          </Section>}
        </div>
      </div>
    </SitePage>
  );
}
