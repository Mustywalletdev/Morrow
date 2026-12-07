import type { NextConfig } from "next";

// The Velocity SDK's browser build still requires a few Node built-ins at module load
// (e.g. `fs` in its keypair-file helper, which the app never calls). Resolve them to an empty module.
const empty = "./src/lib/empty-module.js";

const config: NextConfig = {
  reactStrictMode: true,
  // Fully static site (the app runs in the browser against Solana RPC), served by Cloudflare Workers static assets.
  output: "export",
  images: { unoptimized: true },
  turbopack: {
    resolveAlias: {
      // The SDK's browser build stubs out AnchorProvider/Program, so `VelocityClient` throws on
      // construction there. Its Node build (real @coral-xyz/anchor) runs fine in the browser and
      // is the same code the localnet scripts exercise.
      "@velocity-exchange/sdk": { browser: "@velocity-exchange/sdk/lib/node/index.js" },
      fs: { browser: empty },
      "fs/promises": { browser: empty },
      net: { browser: empty },
      tls: { browser: empty },
      child_process: { browser: empty },
    },
  },
};

export default config;
