# Personal Pi configuration

This repository is a Pi package and a Home Manager module. Pi and its LiteLLM
extension are pinned through `flake.lock`. Custom tools are grouped by feature under `extensions/` and registered explicitly in `package.json`.

- `webfetch` fetches HTTP and HTTPS pages as Markdown, text, or HTML.
- `websearch` calls [SearXNG’s JSON API](https://docs.searxng.org/dev/search_api.html) directly and returns up to five titles, URLs, and short snippets. It does not call OMP, LiteLLM, or an LLM for search.

Run `npm test` on Node 22.6+ for fixture tests; they require no real provider credentials. For a live check, enable `json` under `search.formats` on your SearXNG instance, set `PI_SEARXNG_URL` to its base URL, then ask Pi to use `websearch` for the official Pi coding agent documentation. Use HTTPS (or HTTP on loopback for local testing). No public instance is used by default. SearXNG can forward queries to its upstream engines, so use public search terms only.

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
