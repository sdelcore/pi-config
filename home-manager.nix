{ self, pi, litellm }:
{ config, lib, pkgs, ... }:
let
  baseUrl = "http://llm.ai.tap";
  apiKey = "!${pkgs.coreutils}/bin/cat /var/lib/opnix/secrets/litellmApiKey";
  settings = {
    defaultProvider = "litellm";
    defaultModel = "chatgpt/gpt-6-luna";
    defaultThinkingLevel = "high";
    packages = [ "${self}" "${litellm}" ];
    litellm = {
      providers.litellm.allowInsecureHttp = true;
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
