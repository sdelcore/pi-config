# Personal Pi configuration

This repository is a Pi package and a Home Manager module. Pi is pinned through
`flake.lock`; extensions placed in `extensions/` are discovered by Pi.

The module installs Pi and configures the two LiteLLM models used by the NixOS
configuration. It reads the API key at request time from
`/var/lib/opnix/secrets/litellmApiKey`, not from the Nix store. Model limits are
based on the LiteLLM catalog; adding a model currently requires editing the
module. Settings remain writable, but managed defaults and the package list are
restored on activation.

The NixOS configuration imports this repository as a private GitHub flake over
SSH. Each machine evaluating it needs GitHub SSH access. It supplies the shared
agent instructions and MCP servers. Pi discovers
skills in `~/.agents/skills` automatically. Do not put credentials in this
repository or the Nix store.

For development, `nix run path:.` runs the pinned Pi without activating Home
Manager. Local Pi packages do not install their own dependencies; extensions
must have their dependencies provided explicitly.
