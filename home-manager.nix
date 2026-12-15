{ self, pi, litellm }:
{ config, lib, pkgs, ... }:
let
  baseUrl = "https://llm.sdelcore.com";
  apiKey = "!${pkgs.coreutils}/bin/cat /var/lib/opnix/secrets/litellmApiKey";
  subagents = pkgs.buildNpmPackage {
    pname = "sdelcore-pi-extensions";
    version = "0.1.0";
    src = self;
    npmDepsHash = "sha256-MAOJMhC93/fFuWCeyKsKvsSfZMy8bzjaYOCCM9ZStdE=";
    dontNpmBuild = true;
    installPhase = ''
      mkdir -p "$out"
      cp -r node_modules "$out/"
    '';
  };
  defaultModel = "chatgpt/gpt-6.3-astra";
  settings = {
    defaultProvider = "litellm";
    inherit defaultModel;
    defaultThinkingLevel = "high";
    packages = [ "${self}" "${litellm}" "${subagents}/node_modules/pi-subagents" "npm:pi-web-access@0.48.0" ];
    subagents = {
      defaultModel = "litellm/chatgpt/gpt-6-luna";
      agentOverrides.oracle.model = "litellm/${defaultModel}";
      defaultInheritGlobalContext = true;
    };
    litellm = {
      providers.litellm.allowInsecureHttp = false;
      mcp.enabled = false;
      skills.enabled = false;
    };
  };
  webSearch = builtins.fromJSON (builtins.readFile ./web-search-settings.json);
  models = {
    providers.litellm = {
      inherit baseUrl apiKey;
    };
  };
in
{
  home.packages = [ pi.packages.${pkgs.stdenv.hostPlatform.system}.default ];
  home.file.".pi/agent/APPEND_SYSTEM.md".source = ./APPEND_SYSTEM.md;
  home.file.".pi/agent/agents/orchestrator.md".source = ./agents/orchestrator.md;
  home.file.".pi/agent/models.json".text = builtins.toJSON models;
  home.activation.piSettings = lib.hm.dag.entryAfter [ "writeBoundary" ] ''
    out="${config.home.homeDirectory}/.pi/agent/settings.json"
    mkdir -p "$(dirname "$out")"
    if [ -f "$out" ]; then
      ${pkgs.jq}/bin/jq --argjson managed '${builtins.toJSON settings}' \
        '. * $managed' "$out" > "$out.tmp"
    else
      printf '%s\n' '${builtins.toJSON settings}' > "$out.tmp"
    fi
    mv "$out.tmp" "$out"
    chmod 600 "$out"

    out="${config.home.homeDirectory}/.pi/agent/web-search.json"
    if [ ! -f "$out" ]; then
      printf '%s\n' '{}' > "$out"
      chmod 600 "$out"
    fi
    tmp="$(${pkgs.coreutils}/bin/mktemp "$out.XXXXXX")"
    if ${pkgs.jq}/bin/jq --argjson web '${builtins.toJSON webSearch}' \
        '$web.defaults * . * $web.policy' "$out" > "$tmp"; then
      mv "$tmp" "$out"
    else
      rm -f "$tmp"
      exit 1
    fi
  '';
}
