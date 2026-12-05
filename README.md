# Personal Pi configuration

This repository is a Pi package and a Home Manager module. Pi and its LiteLLM
extension are pinned through `flake.lock`. It includes an OpenCode-derived
`webfetch` tool for fetching HTTP and HTTPS pages as Markdown, text, or HTML.

The pinned LiteLLM extension discovers models from the gateway. It reads the
API key at request time from `/var/lib/opnix/secrets/litellmApiKey`, not from
the Nix store. The gateway currently uses HTTP, so credentials and requests
are unencrypted on that network. Settings remain writable, but managed defaults
and the package list are restored on activation.

GitHub Copilot is a built-in Pi provider. Run `/login github-copilot` and follow
the device login on each machine; credentials stay in Pi's private auth file.

The NixOS configuration imports this repository as a private GitHub flake over
SSH. Each machine evaluating it needs GitHub SSH access. It supplies the shared
agent instructions and MCP servers. Pi discovers
skills in `~/.agents/skills` automatically. Do not put credentials in this
repository or the Nix store.

For development, `nix run path:.` runs the pinned Pi without activating Home
Manager. Local Pi packages do not install their own dependencies; extensions
must have their dependencies provided explicitly.
