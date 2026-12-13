# No Quest Left

**Every quest. Nothing missed.**

Follow a campaign one step at a time. The map shows your route so far. Before a chapter closes, a checklist calls out anything you could miss and blocks the next step until you check it off.

Choose a game from the library or open `?game=demo` to try **Sea of Glass**, an original five-step walkthrough in English, Brazilian Portuguese and Spanish. Switch languages without losing progress. The lines connect destinations directly. They do not calculate walking routes.

## Quick start

With Node.js 22 or later, run `npm start` and open [localhost:4173](http://localhost:4173). The server has no runtime dependencies.

With Docker, run `docker compose up -d --build`. Stop it with `docker compose down`. Both options default to loopback. Use [llms.txt](llms.txt) for assisted installation.

## Your data

If another tab changes the same guest save, export your current view if needed, then choose **Reload** to continue with the stored version. A failed write leaves the last saved step in place. For an unreadable guest save, choose **Download original** before restoring a backup or starting over. Both replacements require confirmation.

On hosts with [optional account sync](sync/README.md), choose **Sign in → Create account**. Open a guide and choose **Account → Copy guest progress** to copy that edition from this browser. Keep your password safe. There is no email reset. Export both versions before resolving conflicts.

Guest progress stays in the current browser under the current site address. Export before switching devices, clearing browser data or changing domains. Back up the destination before restoring. The demo retains the original storage key for existing users. No account or analytics service is required.

## Hosting and local games

Run `npm run build` to create a standalone static site in `dist/`. Serve that directory at the site root over HTTPS. For Cloudflare Pages, use Node 22, build command `npm run build` and output directory `dist`. Keep secrets outside the source tree.

The public package includes the engine, demo and two text guides. Open `?game=vale` for The Blood of Dawnwalker or `?game=leonida` for GTA VI. Add `&edition=ultimate` to use a separate Ultimate save. Both guides support Brazilian Portuguese, English and Spanish. English and Spanish include machine-assisted translations. Original mission names, locations and atlas labels may stay in their source language. Locations are approximate. Chapter reviews are editorial recommendations and can include activities still available later. Progress measures the guide, not in-game completion. Verify deadlines in your journal and keep a separate save. No third-party map tiles or player data are included. If you already have both standalone companion projects installed as sibling directories named `gta6-map-data` and `dawnwalker-companion`, run `npm run local`. This starts a launcher linking to the separate apps on ports 8080 and 4747. Keep those services private. Their content, translations and progress are independent.

## Development

Run `npm ci` and `npm run check`. Use `npm run format` to apply formatting. Run `npm run release` with the zip utility installed to package a distribution.

- [Contribution guide](CONTRIBUTING.md) · [Community standards](CODE_OF_CONDUCT.md)
- [Security](SECURITY.md) · [Release notes](CHANGELOG.md) · [MIT license](LICENSE)

## Guide references

These unofficial checklists draw on our local playthrough notes. The following external references can contain spoilers.

- The Blood of Dawnwalker · [Atlas](https://dawnwalkergameguide.wiki/map) and [PowerPyx walkthrough](https://www.powerpyx.com/the-blood-of-dawnwalker-walkthrough-all-quests/).
- GTA VI · [Gator Map](https://gatormap.com/), [PC Gamer mission list](https://www.pcgamer.com/games/grand-theft-auto/gta-6-mission-list/) and [PowerPyx completion checklist](https://www.powerpyx.com/gta-6-100-completion-checklist-guide/).

The Gear Up checklist uses the [GamesRadar+ walkthrough](https://www.gamesradar.com/games/grand-theft-auto/gta-6-chapter-1-walkthrough/4/), [Jason’s house reading guide](https://gta6-japan.com/en/guides/jason-house-five-books-chapter-one/) and [Vice Keys fishing guide](https://getvicekeys.com/guides/gta-6-off-the-hook-magazine-fishing-spots).

In GTA VI, expand **Optional detours** to see nearby collectibles, secrets and suggested return visits. A blue + pin takes you to a detour. Checking one saves that visit without advancing the main route or completing a chapter task.

See the [GTA VI route review](ROUTE-REVIEW.md) for coverage, per-chapter references and the command to check a new atlas. The expandable sections contain gameplay spoilers.

## Using the campaign view

On phones, drag the handle or tap it to adjust the panel. The map button in the top right expands or restores the atlas. On larger screens the guide sits beside the map. Use the target button to return to the objective.

- **Map** shows the current step. Tap the next stop or a numbered marker to read the full instruction. Marking a visit moves to the next unvisited route stop. The mission advances only through **Complete and continue**.
- **Quests** shows the current checklist, route and completed steps. **Review tasks** takes you to outstanding requirements. Future steps remain hidden.
- **Collection** searches available map layers and tracks visits by category. Full atlas searches may reveal locations ahead of the story.
- **Secrets** separates Easter eggs, clues and mystery routes in Leonida. Vale Sangora offers exploration categories.
- **More** holds save exports, restore, map information, credits and edition switching where supported. Account settings and language are available in the header.

## Campaign maps

A step can define a complete `route` as an ordered array of `{ id, point }` objects. Use the atlas visit ID for each stop and supply its coordinates as `[x, y]` for offline use. Add a label under `stops[stepId][id]` in each language. A complete route takes precedence over the hosted list and nearby suggestions. The map uses live coordinates when available. Keeping visit IDs stable preserves checked stops when a route changes.

Use `route: []` to suppress nearby stops during a restricted sequence. A route entry may use `from` to reuse an earlier step’s instructions for the same ID, `separate: true` for a different activity at a previously visited location, or `ultimate: true` for an edition-specific stop. A task’s optional `visits` array displays a count of related visits. Players still confirm the task themselves. A step’s localized `note` appears above the first stop. In Leonida, numbers show stop order and amber exclamation marks identify checklist tasks. The chapter step number resets when a new chapter begins. The header tracks overall progress.

The public chart plots the current reference, a straight line from the previous stop and numbered side stops when coordinates are available. Use the destination selector for overlapping markers. Drag to pan, pinch to zoom, or use the zoom buttons and arrow keys. Coordinates use separate atlas units for each game. A reference is not a verified mission trigger. The opening Dawnwalker markers fall on the atlas margin.

For a detailed background, use tiles you are authorized to use. Run one of these commands with Node 22 or later from your local checkout. Keep output files outside any public folder.

```sh
node pack-map.mjs vale /path/to/tiles ~/Vale.nqlmap
node pack-map.mjs leonida /path/to/tiles/oficial ~/Leonida.nqlmap
```

Vale expects 512px WebP tiles at z/x/y.webp (native level 5). Leonida expects 256px JPEG tiles at z/z,y,x.jpg (level 0 uses 32 units per pixel). Select **More → Local map** in the matching guide and open the file. Only use trusted files. The browser reads tiles locally and releases the file when you leave or reload the page. The map is separate from your progress export.

### Hosted map layers

The live site loads map imagery and category icons separately from the engine. Credits go to Rockstar Games, GTADB and Gator Map for Leonida, Dawnwalker Game Guide for Vale Sangora and dawnwalker.org for its borders. These assets are outside the MIT distribution. The source package retains the offline chart and local file option.

A host can supply its own authorized layers under `/cartography/v1/{leonida,vale}/`. The tile index in `index.json` maps zoom/column strings to row numbers. Images use zoom/column/row.jpg for Leonida and .webp for Vale. Define `layers.json` with rows of [id, category, display name, x, y], a colors dictionary, and category lists named near (Leonida) or places (Vale). Optional regions are arrays of polygons with rings in atlas coordinates. Render trusted category icons from icons/category.svg. Keep private saves and source directories outside the web root.

On the live site choose a layer and tap a marker to review nearby entries. Marking a visit does not complete a quest. Visit IDs travel with the campaign export. Switching editions keeps progress separate.

### Leonida discoveries

Use **Easter eggs** for isolated sightings, **Clues** for references tied to other activities, and **Mysteries** for a guided sequence. This is an editorial classification of the current atlas. Some clues have no complete guide. Routes appear at their suggested chapter and show one step at a time. The active purple marker follows that step when a reference exists. Expand the preparation section before starting. Completing a mystery does not check off a side quest or a map visit. Export the campaign to carry all three records to another device.

## Games and attribution

No Quest Left is an independent fan project. The official game sites are [Grand Theft Auto VI by Rockstar Games](https://www.rockstargames.com/VI) and [The Blood of Dawnwalker by Rebel Wolves and Bandai Namco](https://www.bandainamcoent.com/games/dawnwalker).

Community sources include [Gator Map](https://gatormap.com/), [Dawnwalker Game Guide](https://dawnwalkergameguide.wiki/map) and [Dawnwalker.org](https://dawnwalker.org/maps/vale-sangora). The engine’s MIT license does not cover third-party artwork, map layers, icons or guide materials. Redistribution permissions for those materials remain unverified. Check the terms of each source before reuse. For attribution corrections or removal requests, contact noquestleft@gmail.com.

See [game packs and installation](https://github.com/noquestleft/game-packs) and [map assets](https://github.com/noquestleft/assets) for the original local companions.
