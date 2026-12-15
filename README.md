# Personal Pi configuration

This repository is a Pi package and a Home Manager module. Pi and its LiteLLM
extension are pinned through `flake.lock`. Custom tools are grouped by feature under `extensions/` and registered explicitly in `package.json`.

- `webfetch` fetches HTTP and HTTPS pages as Markdown, text, or HTML.
- `websearch` is provided by [pi-web-access](https://github.com/nicobailon/pi-web-access), pinned in Home Manager. Only its search tool is enabled, in retrieval-only mode. The existing `webfetch` still reads pages.

Run `npm test` on Node 22.6+ for `webfetch` fixture tests.

Pi installs the pinned npm package when it first loads on a machine with registry
access. Search defaults to Exa's hosted MCP, which requires no key or local
server. An Exa key, if already configured, uses Exa's authenticated API.
Only use public search terms. To opt into SearXNG later, set `provider`
to `"searxng"` and `webSearch.allowedProviders` to `["searxng"]` in
`~/.pi/agent/web-search.json`, set `SEARXNG_BASE_URL` to a JSON-enabled
instance, and restart Pi.

The pinned LiteLLM extension discovers models from the gateway. It reads the
API key at request time from `/var/lib/opnix/secrets/litellmApiKey`, not from
the Nix store. The gateway is `https://llm.sdelcore.com`; insecure HTTP is disabled. Settings remain writable, but managed defaults
and the package list are restored on activation.

GitHub Copilot is a built-in Pi provider. Run `/login github-copilot` and follow
the device login on each machine; credentials stay in Pi's private auth file.

Pi uses `pi-subagents` for two levels of delegation. The main agent handles
user decisions and sends work to one `orchestrator`. The orchestrator reads
`~/.agents/skills/orchestrate/SKILL.md` and assigns work to specialists.
The main agent defaults to GPT-6.3 Astra. The orchestrator inherits the main
model. The oracle uses Astra and other specialists default to Luna.
Use `/subagents-models` to inspect the mapping.

Home Manager installs `agents/orchestrator.md` and `APPEND_SYSTEM.md`. The
latter sets the delegation policy and Simplified Technical English style.
Ask for direct work to skip delegation. A trusted project's own
`.pi/APPEND_SYSTEM.md` replaces the global prompt addition.

The NixOS configuration imports this repository as a private GitHub flake over
SSH. Machines using that SSH flake URL need GitHub SSH access. It supplies the shared
agent instructions and MCP servers. Pi discovers
skills in `~/.agents/skills` automatically. Do not put credentials in this
repository or the Nix store.

For development, `nix run path:.` runs the pinned Pi without activating Home
Manager. The Home Manager module builds pinned npm dependencies for subagents;
local Pi packages do not install dependencies automatically.
