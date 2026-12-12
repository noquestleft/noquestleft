# Contributing

Thank you for helping players find their way. Small fixes, accessibility reports and translation reviews are welcome.

1. Check existing issues and describe the player problem in English. Hide spoilers and remove personal data.
2. Use a focused branch such as `fix/chapter-gate`. Follow [the project rules](AGENTS.md) and use English Conventional Commits.
3. Run `npm ci`, `npm run format` and `npm run check`. Include a regression test for a bug. Describe the result and any untested behavior in your pull request.
4. Submit only material you can distribute under the MIT license. Credit sources and include permission or license details for contributed assets. Keep private saves out of discussions.

## Campaigns and translations

Edit the shared route in `web/demo.json` and localize by step ID in `web/locales.json`. Coordinates are percentages from the top left of the 800 × 600 map. The demo uses a linear route. Place prerequisites before their dependents. Checklists must retain the same order and meaning across languages.

Changing a step order or checklist index can break saves. Add a migration with tests or use a new campaign ID. Never guess missing locations or deadlines. Label approximate references and cite the game version when contributing factual guides.

## Review

Reviewers check accessibility, mobile layout, progress compatibility, licensing and spoiler boundaries. Please explain decisions respectfully and leave room for first-time contributors.
