/** Tiny client for the localnet's extra RPC methods: set-price | fund | warp | info. */
const url = process.env.NEXT_PUBLIC_RPC_URL?.includes("127.0.0.1") || process.env.NEXT_PUBLIC_RPC_URL?.includes("localhost")
  ? process.env.NEXT_PUBLIC_RPC_URL
  : `http://127.0.0.1:${process.env.LOCALNET_PORT || 8899}`;

const [cmd, ...args] = process.argv.slice(2);
const method = { "set-price": "localnet_setPrice", fund: "localnet_fund", warp: "localnet_warp", info: "localnet_info" }[cmd ?? ""];
if (!method) {
  console.error("usage: cli.ts set-price <MARKET> <USD> | fund <PUBKEY> [SOL] [USD] | warp <SECONDS> | info");
  process.exit(2);
}

(async () => {
  const res = await fetch(url!, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: args }),
  });
  const j = (await res.json()) as { result?: unknown; error?: { message: string } };
  if (j.error) {
    console.error(j.error.message);
    process.exit(1);
  }
  console.log(JSON.stringify(j.result, null, 2));
})();
