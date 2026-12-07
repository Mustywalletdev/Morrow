import type { NextConfig } from "next";

// The Velocity SDK's browser build still requires a few Node built-ins at module load
// (e.g. `fs` in its keypair-file helper, which the app never calls). Resolve them to an empty module.
const empty = "./src/lib/empty-module.js";

const config: NextConfig = {
  reactStrictMode: true,
  turbopack: {
    resolveAlias: {
      fs: { browser: empty },
      "fs/promises": { browser: empty },
      net: { browser: empty },
      tls: { browser: empty },
      child_process: { browser: empty },
    },
  },
};

export default config;
