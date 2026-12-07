/** Worker entry for the static-assets deployment (wrangler.jsonc): /api/* here, everything else from ./out. */
import { handleApi, type ApiEnv } from "./api";

interface Env extends ApiEnv {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

export default {
  async fetch(request: Request, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }) {
    return (await handleApi(request, env, ctx)) ?? env.ASSETS.fetch(request);
  },
};
