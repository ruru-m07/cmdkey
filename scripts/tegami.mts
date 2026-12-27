import { tegami } from "tegami";
import { runCli } from "tegami/cli";
import { github } from "tegami/plugins/github";

const paper = tegami({
  ignore: ["cmdkey", "web"],
  groups: {
    cmdkey: {
      syncBump: true,
      syncGitTag: true,
    },
  },
  npm: {
    client: "bun",
    trustedPublish: {
      provider: "github",
      workflow: "publish.yml",
    },
  },
  packages: {
    "@cmdkey/core": { group: "cmdkey" },
    "@cmdkey/react": { group: "cmdkey" },
    "@cmdkey/ui": { group: "cmdkey" },
  },
  plugins: [
    github({
      repo: "ruru-m07/cmdkey",
      versionPr: {
        base: "main",
      },
    }),
  ],
});

await runCli(paper);
