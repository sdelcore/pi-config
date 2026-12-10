# Personal Pi configuration

This repository is a Pi package and a Home Manager module. Pi and its LiteLLM
extension are pinned through `flake.lock`. Custom tools are grouped by feature under `extensions/` and registered explicitly in `package.json`.

- `webfetch` fetches HTTP and HTTPS pages as Markdown, text, or HTML.
- `web_search` runs [OMP’s one-shot search](https://github.com/can1357/oh-my-pi/blob/main/docs/tools/web_search.md) with the `omp` already on your PATH. It does not launch an agent session, install OMP, or copy its provider stack. Search uses OMP’s configured web model and credentials, separately from Pi’s LiteLLM provider. Optionally set `PI_WEB_SEARCH_MODEL` in your environment to pin an OMP search selector (for example `web/duckduckgo`). A host without OMP can still use Pi and webfetch.

Run `npm test` on Node 22.6+ for fixture tests; they require no real provider credentials. For a live provider check, run `omp q --limit 5 'Pi coding agent documentation'` from your home directory.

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
