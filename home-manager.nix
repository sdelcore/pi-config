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
  settings = {
    defaultProvider = "litellm";
    defaultModel = "chatgpt/gpt-6.1-sol";
    defaultThinkingLevel = "high";
    packages = [ "${self}" "${litellm}" "${subagents}/node_modules/pi-subagents" ];
    subagents = {
      defaultModel = "litellm/chatgpt/gpt-6-luna";
      agentOverrides.oracle.model = "litellm/chatgpt/gpt-6.1-sol";
      defaultInheritGlobalContext = true;
    };
    litellm = {
      providers.litellm.allowInsecureHttp = false;
      mcp.enabled = false;
      skills.enabled = false;
    };
  };
  models = {
    providers.litellm = {
      inherit baseUrl apiKey;
    };
  };
in
{
  home.packages = [ pi.packages.${pkgs.stdenv.hostPlatform.system}.default ];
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
  '';
}
