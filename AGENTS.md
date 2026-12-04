<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

<!-- LOVABLE:END -->

## Repository notes

- Toolchain: Bun (lockfile `bun.lock`) + TanStack Start + Supabase. Run `bun install`, then
  `bun run lint`, `bun run test`, `bun run build`, `bun run test:ssr`.
- Playwright worker checks also need `npm ci --prefix services/playwright-worker --ignore-scripts`. Its Docker service has a separate pinned npm lockfile.
- The `test` script chains Node test suites (`node --experimental-strip-types --test`) and one Bun
  suite; add new suites to the matching `test:*` script in `package.json`.
- Registries live in `config/*.registry.json`; generated catalogs end in `.generated.json` and are
  rebuilt by their scripts, not hand-edited.
- `skills/vendor/**` is vendored third-party content. Never edit it by hand, and never vendor
  executable upstream code: the marketplace serves `SKILL.md` only. See
  `docs/VENDORED_SKILLS.md`.
- Marketplace rows stay metadata-only. Anything installable must be `verified: true` and pass a
  separate security review; discovery never publishes to Supabase directly.
- A migration that has reached production is frozen: never edit it in place, because environments
  record it as applied and will not run it again. Ship follow-ups in a new migration with a later
  timestamp.

## Canonical resource consolidation

- Always maintain `https://github.com/hillstreet-org/open-connect` as the canonical product and reusable-resource repository. `v1-open-connect` and `open-custom-skills` are migration sources, not new runtime or publishing targets.
- Source pins and public-copy authorization live in `config/resource-migration.sources.json`; the generated file-by-file decisions, hashes and remaining deletion blockers live in `config/resource-migration.lock.json`.
- Never hand-edit `resources/migrated/**` or generated download/lock registries. Regenerate with `scripts/consolidate_resources.py` from reviewed pinned sources, then run its offline integrity check.
- Do not execute legacy SQL, copy restricted-license/executable support, silently overwrite existing resource IDs or review status, or mark a source repository safe to delete merely because names/slugs match.
- Content-addressed package archives are append-only. Retain old versions so prior deployments and rollbacks keep their matching download bytes and checksums.
- `master-kanor/manus-skills` and `master-kanor/manuskills` are also pinned migration sources. Snapshot ZIPs are comparison evidence only; never publish whole application snapshots, environment files, executable support or restricted-license packages.
- Keep new candidates unverified and unpublished until their actual content, license and runtime dependencies have been reviewed. Do not delete or archive the source repositories without explicit authorization and a completed retirement checklist.

<!-- RUNQL:BEGIN -->
# RunQL Context

This workspace stores RunQL files locally under this project folder.

RunQL storage root:

./RunQL

Useful paths:

- Queries: ./RunQL/queries
- Query index: ./RunQL/system/queries/queryIndex.json (auto-updated when a query is saved)
- Schemas: ./RunQL/schemas
- Connection profiles: ./RunQL/system/connections.json
- Prompt templates: ./RunQL/system/prompts

## Required Workflow (SQL Queries)

1. Search for existing queries first — check the query index and `./RunQL/queries` (including subdirectories).
2. If nothing relevant exists, read the schema and docs under `./RunQL/schemas`. Use `./RunQL/schemas/<connection>/manifest.json` to find available schemas, then read only the relevant `./RunQL/schemas/<connection>/<schema>/schema.json` and `description.json`. Ignore `./RunQL/schemas/deleted/` and `*_deleted` folders unless the user asks for archived content.
3. Only then create a new SQL query file. Prefer to reuse or extend existing patterns. Put saved SQL under `./RunQL/queries/<connection>/`.

## Required Workflow (Documentation Requests)

These templates are local RunQL workspace files. If the template for a request is missing, ask for the template or its instructions before generating the corresponding documentation.

1. **SQL query documentation:** follow `./RunQL/system/prompts/markdownDoc.txt`. Output goes in the same directory as the query with the same base name and a `.md` extension (e.g., `olympic_gold.sql` → `olympic_gold.md`).
2. **Schema description:** follow `./RunQL/system/prompts/describeSchema.txt`. Output goes to the matching bundle folder as `./RunQL/schemas/<connection>/<schema>/description.json`.
3. **Inline SQL comments:** follow `./RunQL/system/prompts/inlineComments.txt`.

Secrets are stored in VS Code SecretStorage and are not present in these files.
<!-- RUNQL:END -->
