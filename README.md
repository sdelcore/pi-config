# Personal Pi configuration

This repository is a Pi package and a Home Manager module. Pi and its LiteLLM
extension are pinned through `flake.lock`. Custom tools are grouped by feature under `extensions/` and registered explicitly in `package.json`.

- `webfetch` fetches HTTP and HTTPS pages as Markdown, text, or HTML.
- `websearch` is provided by [pi-web-access](https://github.com/nicobailon/pi-web-access), pinned in Home Manager. Only its search tool is enabled, in retrieval-only mode. The existing `webfetch` still reads pages.

Run `npm test` on Node 22.6+ for `webfetch` fixture tests.

Pi installs the pinned npm package when it first loads on a machine with registry
access. Search defaults to SearXNG with no automatic hosted fallback. Enable JSON
on your instance and set `SEARXNG_BASE_URL` before launching Pi, then ask it to
use `websearch` for the official Pi documentation. To opt into hosted keyless
Exa instead, change `provider` to `"exa"` and
`webSearch.allowedProviders` to `["exa"]` in `~/.pi/agent/web-search.json`,
then restart Pi. Only use public search terms.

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
