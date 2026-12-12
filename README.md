# No Quest Left

**Every quest. Nothing missed.**

Follow a campaign one step at a time. The map shows your route so far. Before a chapter closes, a checklist calls out anything you could miss and blocks the next step until you check it off.

Try **Sea of Glass**, an original five-step walkthrough in English, Brazilian Portuguese and Spanish. Switch languages without losing progress. The lines connect destinations directly. They do not calculate walking routes.

## Quick start

With Node.js 22 or later, run `npm start` and open [localhost:4173](http://localhost:4173). The server has no runtime dependencies.

With Docker, run `docker compose up -d --build`. Stop it with `docker compose down`. Both options default to loopback. Use [llms.txt](llms.txt) for assisted installation.

## Your data

Progress stays in the current browser under the current site address. Export before switching devices, clearing browser data or changing domains. Back up the destination before restoring. The demo retains the original storage key for existing users. No account or analytics service is required.

## Hosting and local games

Run `npm run build` to create a standalone static site in `dist/`. Serve that directory at the site root over HTTPS. For Cloudflare Pages, use Node 22, build command `npm run build` and output directory `dist`. Keep secrets outside the source tree.

The public package includes the engine, demo and two text guides. Open `?game=vale` for The Blood of Dawnwalker or `?game=leonida` for GTA VI. Add `&edition=ultimate` to use a separate Ultimate save. Guide text is in Brazilian Portuguese. The demo and interface support three languages. Locations are approximate. Chapter reviews are editorial recommendations and can include activities still available later. Progress measures the guide, not in-game completion. Verify deadlines in your journal and keep a separate save. No third-party map tiles or player data are included. If you already have both private companion projects installed as sibling directories named `gta6-map-data` and `dawnwalker-companion`, run `npm run local`. This starts a launcher linking to the separate apps on ports 8080 and 4747. Keep those services private. Their content, translations and progress are independent.

## Development

Run `npm ci` and `npm run check`. Use `npm run format` to apply formatting. Run `npm run release` with the zip utility installed to package a distribution.

- [Contribution guide](CONTRIBUTING.md) · [Community standards](CODE_OF_CONDUCT.md)
- [Security](SECURITY.md) · [Release notes](CHANGELOG.md) · [MIT license](LICENSE)

## Guide references

These unofficial checklists draw on our local playthrough notes. The following external references can contain spoilers.

- The Blood of Dawnwalker · [Atlas](https://dawnwalkergameguide.wiki/map) and [PowerPyx walkthrough](https://www.powerpyx.com/the-blood-of-dawnwalker-walkthrough-all-quests/).
- GTA VI · [Gator Map](https://gatormap.com/), [PC Gamer mission list](https://www.pcgamer.com/games/grand-theft-auto/gta-6-mission-list/) and [PowerPyx completion checklist](https://www.powerpyx.com/gta-6-100-completion-checklist-guide/).
