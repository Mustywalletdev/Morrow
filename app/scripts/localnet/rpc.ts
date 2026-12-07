/**
 * The JSON-RPC (HTTP) + PubSub (WS, port+1) subset of the Solana API that web3.js, the wallet
 * adapter, Anchor and the Velocity SDK use, served from a LocalChain. Plus `localnet_*` extras.
 */
import http from "node:http";
import { PublicKey, VersionedTransaction } from "@solana/web3.js";
import bs58 from "bs58";
import { WebSocketServer, type WebSocket } from "ws";
import { LocalChain, type TxRecord } from "./chain";

export type Extra = (params: unknown[]) => Promise<unknown> | unknown;

class RpcError extends Error {
  constructor(public code: number, message: string, public data?: unknown) {
    super(message);
  }
}

const ctx = (chain: LocalChain) => ({ slot: chain.slot(), apiVersion: "2.3.13" });

function txJson(r: TxRecord) {
  if (!r.raw.length) {
    return null;
  }
  const vtx = VersionedTransaction.deserialize(r.raw);
  const m = vtx.message;
  const message = {
    accountKeys: m.staticAccountKeys.map((k) => k.toBase58()),
    header: m.header,
    recentBlockhash: m.recentBlockhash,
    instructions: m.compiledInstructions.map((ix) => ({
      programIdIndex: ix.programIdIndex,
      accounts: ix.accountKeyIndexes,
      data: bs58.encode(ix.data),
      stackHeight: null,
    })),
    ...(r.versioned ? { addressTableLookups: [] } : {}),
  };
  return {
    slot: r.slot,
    blockTime: r.blockTime,
    version: r.versioned ? 0 : "legacy",
    transaction: { signatures: vtx.signatures.map((s) => bs58.encode(s)), message },
    meta: {
      err: r.err,
      status: r.err ? { Err: r.err } : { Ok: null },
      fee: 5000,
      preBalances: message.accountKeys.map(() => 0),
      postBalances: message.accountKeys.map(() => 0),
      innerInstructions: [],
      logMessages: r.logs,
      preTokenBalances: [],
      postTokenBalances: [],
      rewards: [],
      loadedAddresses: { writable: [], readonly: [] },
      computeUnitsConsumed: r.unitsConsumed,
    },
  };
}

function rawFrom(param: string, cfg?: { encoding?: string }) {
  return cfg?.encoding === "base64" ? Buffer.from(param, "base64") : Buffer.from(bs58.decode(param));
}

export function startRpc(chain: LocalChain, port: number, extras: Record<string, Extra>) {
  const methods: Record<string, (p: any[]) => unknown> = {
    getHealth: () => "ok",
    getVersion: () => ({ "solana-core": "2.3.13-localnet", "feature-set": 0 }),
    getGenesisHash: () => "MorrowLocalnet11111111111111111111111111111",
    getSlot: () => chain.slot(),
    getBlockHeight: () => chain.slot(),
    getEpochInfo: () => ({ absoluteSlot: chain.slot(), blockHeight: chain.slot(), epoch: 0, slotIndex: chain.slot(), slotsInEpoch: 432000, transactionCount: chain.txs.size }),
    getBlockTime: () => chain.unix(),
    getLatestBlockhash: () => ({ context: ctx(chain), value: { blockhash: chain.latestBlockhash(), lastValidBlockHeight: chain.slot() + 150 } }),
    getRecentBlockhash: () => ({ context: ctx(chain), value: { blockhash: chain.latestBlockhash(), feeCalculator: { lamportsPerSignature: 5000 } } }),
    isBlockhashValid: () => ({ context: ctx(chain), value: true }),
    getFeeForMessage: () => ({ context: ctx(chain), value: 5000 }),
    getRecentPrioritizationFees: () => [],
    getMinimumBalanceForRentExemption: ([len]) => chain.rentExempt(Number(len)),
    getBalance: async ([pk]) => ({ context: ctx(chain), value: (await chain.getAccountJson(new PublicKey(pk)))?.lamports ?? 0 }),
    getAccountInfo: async ([pk, cfg]) => {
      if (cfg?.encoding === "jsonParsed") throw new RpcError(-32602, "localnet: jsonParsed is not supported, use base64");
      return { context: ctx(chain), value: await chain.getAccountJson(new PublicKey(pk)) };
    },
    getMultipleAccounts: async ([pks, cfg]) => {
      if (cfg?.encoding === "jsonParsed") throw new RpcError(-32602, "localnet: jsonParsed is not supported, use base64");
      await chain.ensure(pks);
      return { context: ctx(chain), value: await Promise.all(pks.map((k: string) => chain.getAccountJson(new PublicKey(k)))) };
    },
    getProgramAccounts: ([pid, cfg]) => {
      // Local state only (devnet accounts are not enumerated).
      const out = chain.programAccounts(new PublicKey(pid)).filter(({ account }) => {
        const data = Buffer.from(account!.data());
        return (cfg?.filters ?? []).every((f: any) => {
          if (f.dataSize !== undefined) return data.length === f.dataSize;
          if (f.memcmp) {
            const want = Buffer.from(f.memcmp.encoding === "base64" ? Buffer.from(f.memcmp.bytes, "base64") : bs58.decode(f.memcmp.bytes));
            return data.subarray(f.memcmp.offset, f.memcmp.offset + want.length).equals(want);
          }
          return true;
        });
      });
      const value = out.map(({ pubkey, account }) => ({
        pubkey: pubkey.toBase58(),
        account: { lamports: Number(account!.lamports()), owner: new PublicKey(account!.owner()).toBase58(), data: [Buffer.from(account!.data()).toString("base64"), "base64"], executable: account!.executable(), rentEpoch: 0, space: account!.data().length },
      }));
      return cfg?.withContext ? { context: ctx(chain), value } : value;
    },
    getTokenAccountBalance: async ([pk]) => {
      const a = await chain.getAccountJson(new PublicKey(pk));
      if (!a) throw new RpcError(-32602, "Invalid param: could not find account");
      const data = Buffer.from(a.data[0], "base64");
      const mint = new PublicKey(data.subarray(0, 32));
      await chain.ensure([mint]);
      const decimals = chain.getAccount(mint)?.data[44] ?? 0;
      const amount = data.readBigUInt64LE(64);
      return { context: ctx(chain), value: { amount: amount.toString(), decimals, uiAmount: Number(amount) / 10 ** decimals, uiAmountString: (Number(amount) / 10 ** decimals).toString() } };
    },
    requestAirdrop: ([pk, lamports]) => chain.airdrop(new PublicKey(pk), BigInt(lamports)),
    sendTransaction: async ([tx, cfg]) => {
      const rec = await chain.send(rawFrom(tx, cfg));
      if (rec.err && !cfg?.skipPreflight) {
        throw new RpcError(-32002, `Transaction simulation failed: ${JSON.stringify(rec.err)}`, { err: rec.err, logs: rec.logs, accounts: null, unitsConsumed: rec.unitsConsumed, returnData: null });
      }
      return rec.signature;
    },
    simulateTransaction: async ([tx, cfg]) => {
      const r = await chain.simulate(rawFrom(tx, cfg), !!cfg?.sigVerify);
      return { context: ctx(chain), value: { ...r, accounts: null, returnData: null } };
    },
    getSignatureStatuses: ([sigs]) => ({
      context: ctx(chain),
      value: sigs.map((s: string) => {
        const r = chain.txs.get(s);
        return r ? { slot: r.slot, confirmations: null, err: r.err, status: r.err ? { Err: r.err } : { Ok: null }, confirmationStatus: "finalized" } : null;
      }),
    }),
    getTransaction: ([sig, cfg]) => {
      const r = chain.txs.get(sig);
      if (!r) return null;
      if (cfg?.encoding === "base64") {
        const j = txJson(r)!;
        return { ...j, transaction: [r.raw.toString("base64"), "base64"] };
      }
      if (cfg?.encoding === "jsonParsed") throw new RpcError(-32602, "localnet: jsonParsed is not supported");
      return txJson(r);
    },
    getSignaturesForAddress: ([addr, cfg]) =>
      chain.signaturesFor(addr, cfg?.limit ?? 1000, cfg?.before, cfg?.until).map((r) => ({
        signature: r.signature,
        slot: r.slot,
        err: r.err,
        memo: null,
        blockTime: r.blockTime,
        confirmationStatus: "finalized",
      })),
  };

  for (const [k, fn] of Object.entries(extras)) methods[k] = fn as (p: any[]) => unknown;

  async function handle(req: { id: unknown; method: string; params?: unknown[] }) {
    const fn = methods[req.method];
    if (!fn) return { jsonrpc: "2.0", id: req.id, error: { code: -32601, message: `localnet: method ${req.method} not supported` } };
    try {
      chain.tick();
      return { jsonrpc: "2.0", id: req.id, result: await fn(req.params ?? []) };
    } catch (e) {
      const err = e as RpcError;
      if (!(err instanceof RpcError)) console.error(`[rpc] ${req.method} failed:`, err);
      return { jsonrpc: "2.0", id: req.id, error: { code: err.code ?? -32603, message: err.message, data: err.data } };
    }
  }

  const server = http.createServer(async (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "*");
    res.setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
    if (req.method === "OPTIONS") return res.end();
    if (req.method === "GET") return res.end("MORROW localnet RPC (Velocity devnet fork)\n");
    let body = "";
    for await (const chunk of req) body += chunk;
    let out: unknown;
    try {
      const parsed = JSON.parse(body);
      out = Array.isArray(parsed) ? await Promise.all(parsed.map(handle)) : await handle(parsed);
    } catch {
      out = { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } };
    }
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(out));
  });
  server.listen(port, "0.0.0.0");

  // PubSub: signatureSubscribe is what confirmTransaction relies on. Other subscriptions are
  // acknowledged; account and slot subscribers are notified on every transaction.
  const wss = new WebSocketServer({ port: port + 1, host: "0.0.0.0" });
  let nextId = 1;
  wss.on("connection", (ws: WebSocket) => {
    const sigSubs = new Map<number, string>();
    const accSubs = new Map<number, string>();
    const slotSubs = new Set<number>();
    const notify = (method: string, sub: number, result: unknown) =>
      ws.readyState === ws.OPEN && ws.send(JSON.stringify({ jsonrpc: "2.0", method, params: { result, subscription: sub } }));
    const sigDone = (sub: number, r: TxRecord) => {
      notify("signatureNotification", sub, { context: { slot: r.slot }, value: { err: r.err } });
      sigSubs.delete(sub);
    };
    const off = chain.onTx(async (r) => {
      for (const [sub, sig] of sigSubs) if (sig === r.signature) sigDone(sub, r);
      for (const [sub, acc] of accSubs) {
        if (!r.keys.includes(acc)) continue;
        const a = await chain.getAccountJson(new PublicKey(acc));
        notify("accountNotification", sub, { context: { slot: r.slot }, value: a });
      }
      for (const sub of slotSubs) notify("slotNotification", sub, { slot: r.slot, parent: r.slot - 1, root: r.slot - 1 });
    });
    ws.on("close", off);
    ws.on("message", (msg) => {
      let req: { id: unknown; method: string; params: any[] };
      try {
        req = JSON.parse(msg.toString());
      } catch {
        return;
      }
      const reply = (result: unknown) => ws.send(JSON.stringify({ jsonrpc: "2.0", id: req.id, result }));
      const id = nextId++;
      switch (req.method) {
        case "signatureSubscribe": {
          reply(id);
          const r = chain.txs.get(req.params[0]);
          if (r) setTimeout(() => sigDone(id, r), 0);
          else sigSubs.set(id, req.params[0]);
          return;
        }
        case "accountSubscribe":
          accSubs.set(id, req.params[0]);
          return reply(id);
        case "slotSubscribe":
          slotSubs.add(id);
          return reply(id);
        case "logsSubscribe":
        case "programSubscribe":
        case "rootSubscribe":
          return reply(id);
        default:
          if (req.method.endsWith("Unsubscribe")) {
            sigSubs.delete(req.params[0]);
            accSubs.delete(req.params[0]);
            slotSubs.delete(req.params[0]);
            return reply(true);
          }
          ws.send(JSON.stringify({ jsonrpc: "2.0", id: req.id, error: { code: -32601, message: `localnet: ${req.method} not supported` } }));
      }
    });
  });
  return { server, wss };
}
