"use client";
/** Test funds: devnet SOL airdrop and Velocity's devnet dUSDT faucet, or the localnet's fund endpoint. */
import { useCallback, useState } from "react";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";
import { useMorrowContext } from "./MorrowContext";
import { useSendTx } from "./useSendTx";
import { buildTx } from "@/lib/tx";
import { CLUSTER, RPC_URL } from "@/lib/config";
import { localnet } from "@/lib/localnet";

export const FAUCET_DUSDT = 1_000_000_000n; // 1,000 dUSDT (6 decimals)

export function useFaucet() {
  const { connection, wallet, venue, refresh } = useMorrowContext();
  const tx = useSendTx();
  const [sol, setSol] = useState<{ state: "idle" | "pending" | "done" | "failed"; message?: string }>({ state: "idle" });

  /** Devnet airdrop is rate-limited per IP; on failure point the user to the web faucet. */
  const airdropSol = useCallback(async () => {
    if (!wallet) return;
    setSol({ state: "pending" });
    try {
      if (CLUSTER === "localnet") {
        await localnet.fund(RPC_URL, wallet.publicKey.toBase58(), 10, 20_000);
        setSol({ state: "done", message: "Funded with 10 SOL and 20,000 dUSDT" });
      } else {
        const sig = await connection.requestAirdrop(wallet.publicKey, LAMPORTS_PER_SOL);
        const bh = await connection.getLatestBlockhash();
        await connection.confirmTransaction({ signature: sig, ...bh }, "confirmed");
        setSol({ state: "done", message: "1 devnet SOL received" });
      }
      refresh();
    } catch (e) {
      const msg = (e as Error).message ?? String(e);
      setSol({
        state: "failed",
        message: /429|limit|Too Many/i.test(msg) ? "The devnet airdrop is rate-limited right now. Use faucet.solana.com instead." : msg.split("\n")[0],
      });
    }
  }, [wallet, connection, refresh]);

  const mintDusdt = useCallback(async () => {
    if (!wallet || !venue?.faucetIxs) return null;
    return tx.send("Get 1,000 test dUSDT", async () => buildTx(connection, wallet.publicKey, await venue.faucetIxs!(FAUCET_DUSDT)));
  }, [wallet, venue, connection, tx]);

  return { airdropSol, sol, mintDusdt, dusdtTx: tx.status, dusdtBusy: tx.busy, canMintDusdt: CLUSTER === "devnet" && !!venue?.faucetIxs };
}
