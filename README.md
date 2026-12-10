# Personal Pi configuration

This repository is a Pi package and a Home Manager module. Pi and its LiteLLM
extension are pinned through `flake.lock`. Custom tools are grouped by feature under `extensions/` and registered explicitly in `package.json`.

- `webfetch` fetches HTTP and HTTPS pages as Markdown, text, or HTML.
- `web_search` calls the existing Exa search tool at `https://llm.sdelcore.com/v1/search/exa-search` directly. It returns up to five titles, URLs, and short snippets. It does not launch another process or use an LLM for search. Pi uses the managed LiteLLM key file below, or `PI_WEB_SEARCH_API_KEY` on a runner that grants the key access to `exa-search`. Exa credentials stay on the gateway.

Run `npm test` on Node 22.6+ for fixture tests; they require no real provider credentials. For a live check, ask Pi to use `web_search` to find the official Pi coding agent documentation. This sends the query through LiteLLM to Exa; use public search terms only.

The pinned LiteLLM extension discovers models from the gateway. It reads the
API key at request time from `/var/lib/opnix/secrets/litellmApiKey`, not from
the Nix store. The gateway is `https://llm.sdelcore.com`; insecure HTTP is disabled. Settings remain writable, but managed defaults
and the package list are restored on activation.

GitHub Copilot is a built-in Pi provider. Run `/login github-copilot` and follow
the device login on each machine; credentials stay in Pi's private auth file.

Pi includes `pi-subagents` for delegated and parallel work. Workers default to
LiteLLM Luna and the oracle to Sol; per-run overrides can select other available
models. Use `/subagents-models` to inspect the current mapping. Pi defaults to
Sol for the main agent; you can select a different model interactively.

The NixOS configuration imports this repository as a private GitHub flake over
SSH. Machines using that SSH flake URL need GitHub SSH access. It supplies the shared
agent instructions and MCP servers. Pi discovers
skills in `~/.agents/skills` automatically. Do not put credentials in this
repository or the Nix store.

For development, `nix run path:.` runs the pinned Pi without activating Home
Manager. The Home Manager module builds pinned npm dependencies for subagents;
local Pi packages do not install dependencies automatically.
