/** Client for the localnet's extra RPC methods (see scripts/localnet/server.ts). Localnet only. */
export interface LocalnetInfo {
  cluster: "localnet";
  forkOf: string;
  velocityProgram: string;
  morrowProgram: string;
  quoteMint: string;
  maker: string;
  makerQuote: { bid: number; ask: number } | null;
  prices: Record<string, number>;
  slot: number;
  unixTimestamp: number;
  clonedAccounts: number;
  transactions: number;
}

async function call<T>(rpcUrl: string, method: string, params: unknown[]): Promise<T> {
  const res = await fetch(rpcUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const j = (await res.json()) as { result?: T; error?: { message: string } };
  if (j.error) throw new Error(j.error.message);
  return j.result as T;
}

export const localnet = {
  info: (rpc: string) => call<LocalnetInfo>(rpc, "localnet_info", []),
  setPrice: (rpc: string, market: string, usd: number) => call<{ symbol: string; price: number }>(rpc, "localnet_setPrice", [market, usd]),
  /** Airdrop SOL and mint quote tokens (dUSDT) straight into the wallet's ATA. */
  fund: (rpc: string, owner: string, sol: number, usd: number) => call<{ owner: string; ata: string }>(rpc, "localnet_fund", [owner, sol, usd]),
  warp: (rpc: string, seconds: number) => call<{ unixTimestamp: number; slot: number }>(rpc, "localnet_warp", [seconds]),
};
