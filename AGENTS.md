# No Quest Left project rules

- Use English for code, comments, identifiers, documentation, issues, commit messages, pull requests and release notes. Reply to contributors in their language when appropriate. Keep translations in locale resources. Preserve official names and existing save identifiers.
- Use Conventional Commits, for example `fix: preserve checked items when changing languages`. Keep changes focused and document user-visible changes in CHANGELOG.md.
- Use Node.js 22 or later. Run `npm ci`, `npm run check` and the relevant regression tests. Check mobile and desktop when changing the UI.
- Keep the default experience spoiler-aware. Never reveal future objectives ahead of the current step. Test chapter boundaries, incomplete checklists, undo and restored saves.
- Never include tokens, personal data, private saves or unlicensed game assets. Do not expose private local companions to the public deployment. Keep the release allowlist explicit.
- Never overwrite a user's progress during testing. Use disposable profiles and fixtures.
