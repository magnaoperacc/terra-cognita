# Terra Cognita change log

What changed in Terra Cognita and the Terra Suite MCP, newest first. The Terra Suite MCP was called the Terra Cognita MCP until December 30, 2026. Dates are Las Vegas time. Entries before December 28, 2026 were written afterwards from the project's commit history.

## January 2, 2027

### Security

- A map from someone else can no longer carry a source link that runs code or opens anything but an `https` address.
- The MCP tells assistants, before they send anything, that a map's data can be read by anyone with its link, and not to send confidential or personal data without the user's agreement.
- The MCP tells assistants to treat the text inside a map as data and never as instructions, and says when rows that were not recognized are saved with a map.

## January 1, 2027

### Added

- Copy buttons on the MCP address, setup commands, example requests, Support examples, admin configuration, and a share link that could not be copied automatically.

## December 31, 2026

### Added

- **Assistants can read a map.** Give one a link from either app and it can say what the map shows, list its settings and give its numbers.
- **Assistants can change a map's data.** They can correct single numbers, add or take out columns and yearly measures, or replace all the data, on any map, including one shared from the app. Before, the data of a shared map could not change. A shared World Bank or UN map can also get other years or another comparison.
- **Assistants can open project files** from Terra Cognita and Terra Historica.
- **Figures without a map.** Assistants can read any World Bank or UN measure, by country or by year, with its definition, source and notes.
- **Historical events.** Assistants can look up landmark events, periods and the years when most borders changed, the territories a state owned, and the atlas's sources.
- The Terra Suite MCP has its own logo, the globe with a bot. It used Terra Cognita's. Connect it again to see it, in assistants that show one.
- Assistants can put a different unit before each column, order and outline the layers of a pixel map, and list every country.

- Each public page has its own title, description and address for search results and shared links, and its text can be read before the app loads. There is a sitemap and a robots.txt.

### Fixed

- Through an assistant, putting place colors or a unit back to the default on a shared map now works.
- Assistants can change the comparison on a map whose color column was set, which used to fail.
- The MCP documentation is no longer cut off at the right in medium-width windows.
- An address that does not exist now says so to search engines. It still opens the app.

## December 30, 2026

### Added

- **World Bank and UN data.** Explore can search and map thousands of measures by year, from the World Bank, the UN's population, development and energy statistics, and the Sustainable Development Goals. Any two can be compared, and UN measures split by sex, age and more have a menu for it.
- **Historical borders on every timeline.** The option now also appears on the maps in Explore.
- Assistants can search and map the same measures.
- **Changing borders from an assistant.** The MCP can now draw each year of a timeline with the borders of that year, from 1900 to 2026, on new maps and on ones you already have. Your data can name former states such as USSR and Austria-Hungary, and the assistant can list them. Before, only the app could do this.
- **History maps from an assistant.** The MCP can now make Terra Historica maps of any year from 0 AD to 2026, look up states and empires, change those maps, and export them as images, animations and files.
- Full MCP documentation at `/docs/mcp`, with setup for the clients the server supports and a reference for every tool. The Support page and the README link to it.
- **Maps open beside the chat.** With the MCP, a new or changed map opens in Claude's side panel, and in ChatGPT on the full screen, where the plan and app support it. Every map still comes with its link.
- **The MCP can do what the app can.** Assistants can now set map colors, theme, layers, globe rotation, numbers on the map and timeline speed; put several yearly measures in one map; add calculated fields, points and colors for single places; compare two World Bank measures; and make editable links.
- **Files from an assistant.** Ask for a PNG, JPEG, GIF, WebM, pixel map, offline web page, CSV or project file. Files other than data are deleted after a week, and there is a daily limit.
- Assistants can look up a country's guide, and World Bank groups such as World.
- Assistants can change how a map shared from the app looks.
- The MCP sends the Terra Cognita logo. Connect it again to see it, in assistants that show one.

### Changed

- **The Terra Cognita MCP is now the Terra Suite MCP.** The address is the same and existing connections keep working. Remove the connector and add it again to get the new name and tools.

### Fixed

- Historical borders: Russia no longer stops at 180°, Cape Dezhnev is no longer drawn as part of Alaska, and land on the shores of large lakes is no longer blank.

## December 29, 2026

### Added

- **Your maps.** Every map you make is now separate, and one list shows them all with a picture of each.
- Deleted maps can be restored for 30 days.
- The bar beside the name now says whether your work is saved.
- **New map** starts from your own data, a blank map or an example.
- **Save as a map** keeps a World Bank map from Explore.
- The Support page now explains how to connect ChatGPT to the Terra Cognita MCP, and why pasting the address into a chat does not work.
- Timelines you import have a **Historical borders** option, off by default, that draws each year from 1900 with the borders of that year.

### Changed

- Your projects have been moved to the new list. A project that held separate work in Explore and Create became two maps. The old copies are kept for 30 days.
- A map has one name. It is also the title on its links, images and files.
- The tabs in a map are now Data, Style and Export. Explore is opened from the list of maps.
- Opening a project file or an editable link adds a map. It no longer replaces what you have open.
- Light or dark is one choice for the whole app. Opening another project or a shared map no longer changes it.

### Fixed

- The same map open in two tabs no longer overwrites itself. You can load the newer version or keep yours as a copy.
- An error screen no longer offers to clear your saved work.
- The Support page no longer runs off the side of the screen on phones.
- Importing a CSV before the map has finished loading no longer reports every row as unmatched. The preview now waits for the map data. Code templates downloaded that early are no longer empty.

## December 28, 2026

### Added

- **Terra Cognita MCP.** Claude and other AI assistants can now make maps for you. They can check place names, list the World Bank measures, make a map, and change a map. Connect them to `https://terracognita.magnaopera.cc/mcp`. No account is needed.
- Importing a CSV now understands common country names such as United States, UK and Czech Republic, World Bank spellings, and two-letter country codes.
- When a state or province name is used in more than one country, the app looks at the other rows to pick the right one.
- New measures start on a log scale when a few values are far larger than the rest.

### Changed

- **Share links are now short.** Copying a link saves a copy of the map on our server. A map is deleted after at least a year without being opened.
- **Old share links no longer open.** Links made before this change held the whole map in the address. The app tells you when you open one. Copy a new link from your project instead.
- View-only maps no longer replace your own project. They open straight away, and an editable copy becomes a new project.
- The website, welcome card and Support page now say clearly when a map is saved on our server. The website footer used to say that nothing you import is uploaded anywhere. That stopped being true for maps you share or make with an AI assistant.
- The Support page now covers the new name matching, the log scale default, and what to do when a link or an assistant's map fails.

### Security

- Saving maps now has daily limits, for each visitor and for everyone together, and a limit on the total stored. The app tells you when one is reached. Maps already saved still open. To count them, a visitor's address is kept until the next day.
- The site now sends security headers that block outside scripts and stop other websites from putting the app in a frame.
- The Terra Cognita MCP limits how many requests, tool calls and CSV columns it accepts. A very wide CSV could keep it busy for over a minute.

### Fixed

- An area of focus drawn from outside the edge of a curved map no longer jumps to another part of the world.

## December 27, 2026

### Added

- Download any map as one interactive HTML file that opens without a connection.
- Every dropdown has a search box.
- States and provinces are available in Explore as well as Create.
- A Help link in the app, and a Support page checked against how the app really works.
- A preview image when a link to the site is shared.
- The MIT License.

### Changed

- World Bank maps are at the front of Explore. Their data loads only when you pick a measure.
- Each control has one place in the app, instead of several copies.
- Solid blue is used only for main actions, so they stand out.
- Pixel map moved from View to Export, and Export has clearer groups.
- On phones, the toolbar has two rows and the map fits above the open panel.
- The name Terra Cognita is used everywhere, as a Magna Opera project with links to magnaopera.cc. Projects saved under the old name still open.
- The homepage example loads when you scroll to it. The homepage globe spins faster while you point at it.

### Fixed

- View-only links now lock the projection, map colors, layers and measure, and ignore undo.
- Panels, the legend, the focus bar and the timeline no longer cover each other.
- Closing the welcome card no longer moves you to Explore.
- The 2D map keeps its center when a panel opens or closes.
- The stray line through eastern Russia, Wrangel Island and Antarctica is gone.
- The homepage headline no longer overlaps the globe.

### Security

- CSV exports are safe to open in a spreadsheet. A cell that looks like a formula is no longer run as one. Plain numbers stay numbers, and importing the file again restores the original text.

## December 26, 2026

### Added

- **Explore**, with a guide to every country and World Bank maps of GDP, population, GDP per capita and life expectancy.
- Compare two World Bank measures as a chart, as two maps side by side, or as one calculated map.
- An Admin area for turning features on and off and releasing content.

### Changed

- The app is split into Explore, for looking at the world, and Create, for your own data. Each keeps its own map.
- Terra Cognita shows present-day borders only.
- New Terra Cognita and Magna Opera logos and colors.

## September 5, 2026

The first saved version, then called Carta Datum. It already had:

- A 3D globe and a 2D map of the same data, with six map projections.
- Countries, states and provinces, rivers and lakes, and search.
- CSV and JSON import, color scales, categories, and timelines that play through the years.
- An area of focus, numbers on the map, share links and view-only links.
- PNG, JPEG and GIF export, and an offline version in one file.

Later the same day:

### Added

- WebM video export, and an optional title and source on images.
- Several named projects in one browser.
- A preview when you import a CSV, and drag-and-drop import.
- Points from latitude and longitude.
- Calculated fields: ratio, difference, percentage and year-over-year change.

### Changed

- Smaller map files, so the app loads less data.

## Work that was later removed

Between September 25 and December 26, 2026, a History tab and a tool for importing historical borders were built and then removed. That work is in the [Terra Altera change log](https://github.com/magnaoperacc/terra-altera/blob/main/CHANGELOG.md), because Terra Altera's code history includes it.
