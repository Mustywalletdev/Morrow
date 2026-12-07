"use client";
/** MORROW data + actions: useMorrowUser, useVaults, useVault, useVaultHistory, useAllocationPreview. */
import { useCallback } from "react";
import { PublicKey } from "@solana/web3.js";
import { useMorrowContext } from "./MorrowContext";
import { useAsync } from "./useAsync";
import { useSendTx } from "./useSendTx";
import { buildTx } from "@/lib/tx";
import { QUOTE_MINT_OVERRIDE } from "@/lib/config";
import type { Split, UserConfig, Vault, VaultPurpose, WithdrawalMode } from "@/lib/morrow/client";
import { buildAllocationTx, previewAllocation } from "@/lib/allocation/buildAllocationTx";

export function useMorrowUser() {
  const { morrow, wallet, venue, connection, refreshKey } = useMorrowContext();
  const owner = wallet?.publicKey.toBase58();
  const { data: config, loading, error } = useAsync<UserConfig | null>(
    async () => (wallet ? morrow.fetchUserConfig(wallet.publicKey) : null),
    [owner, refreshKey, morrow],
  );
  const tx = useSendTx();

  /** One transaction: create the Velocity account if missing, then init_user (HWM = current PnL). */
  const onboard = useCallback(async () => {
    if (!wallet || !venue) return null;
    return tx.send("Onboard: init_user", async () => {
      const mint = QUOTE_MINT_OVERRIDE ?? venue.quoteMint();
      const ixs = [...(await venue.ensureAccount()), await morrow.initUser(wallet.publicKey, mint, venue.pnlAccount())];
      return buildTx(connection, wallet.publicKey, ixs, 600_000);
    });
  }, [wallet, venue, morrow, connection, tx]);

  const setSplits = useCallback(
    async (splits: Split[]) => {
      if (!wallet) return null;
      return tx.send("Save splits", async () => buildTx(connection, wallet.publicKey, [await morrow.setSplits(wallet.publicKey, splits)]));
    },
    [wallet, morrow, connection, tx],
  );

  return { config: config ?? null, loading: loading && config === undefined, error, onboarded: !!config, onboard, setSplits, tx: tx.status, busy: tx.busy };
}

export function useVaults() {
  const { morrow, wallet, venue, connection, refreshKey } = useMorrowContext();
  const { config } = useMorrowUser();
  const count = config?.vaultCount ?? 0;
  const { data, loading, error } = useAsync<Vault[]>(
    async () => (wallet && count ? morrow.fetchVaults(wallet.publicKey, count) : []),
    [wallet?.publicKey.toBase58(), count, refreshKey],
  );
  const tx = useSendTx();

  const createVault = useCallback(
    async (p: { name: string; purpose: VaultPurpose; mode: WithdrawalMode; beneficiary: PublicKey | null; unlockTs: number }) => {
      if (!wallet || !config) return null;
      const mint = config.mint ?? QUOTE_MINT_OVERRIDE ?? venue?.quoteMint();
      return tx.send(`Create vault "${p.name}"`, async () =>
        buildTx(connection, wallet.publicKey, [await morrow.createVault(wallet.publicKey, mint, config.vaultCount, p)]),
      );
    },
    [wallet, config, venue, morrow, connection, tx],
  );

  return { vaults: data ?? [], loading, error, createVault, tx: tx.status, busy: tx.busy };
}

/** A vault by address (works for vaults the connected wallet doesn't own, e.g. as beneficiary). */
export function useVault(address: string | null) {
  const { morrow, wallet, connection, refreshKey } = useMorrowContext();
  const { data, loading, error } = useAsync<Vault | null>(async () => (address ? morrow.fetchVaultByAddress(new PublicKey(address)) : null), [address, refreshKey]);
  const tx = useSendTx();
  const vault = data ?? null;

  const deposit = useCallback(
    async (amount: bigint) => {
      if (!wallet || !vault) return null;
      return tx.send("Deposit", async () => buildTx(connection, wallet.publicKey, [await morrow.deposit(wallet.publicKey, vault, amount)]));
    },
    [wallet, vault, morrow, connection, tx],
  );
  const withdraw = useCallback(
    async (amount: bigint) => {
      if (!wallet || !vault) return null;
      const { createAssociatedTokenAccountIdempotentInstruction, getAssociatedTokenAddressSync } = await import("@solana/spl-token");
      return tx.send("Withdraw", async () =>
        buildTx(connection, wallet.publicKey, [
          createAssociatedTokenAccountIdempotentInstruction(wallet.publicKey, getAssociatedTokenAddressSync(vault.mint, wallet.publicKey, true), wallet.publicKey, vault.mint),
          await morrow.withdraw(wallet.publicKey, vault, amount),
        ]),
      );
    },
    [wallet, vault, morrow, connection, tx],
  );

  return { vault, loading: loading && data === undefined, error, deposit, withdraw, tx: tx.status, busy: tx.busy };
}

export function useVaultHistory(address: string | null) {
  const { morrow, refreshKey } = useMorrowContext();
  const { data, loading, error } = useAsync(async () => (address ? morrow.fetchVaultHistory(new PublicKey(address)) : []), [address, refreshKey]);
  return { history: data ?? [], loading, error };
}

/** What the one-tap prompt would save right now, and the action that sends it. */
export function useAllocationPreview() {
  const { venue, wallet, morrow, connection, refreshKey } = useMorrowContext();
  const { config } = useMorrowUser();
  const { data, loading, error } = useAsync(
    async () => {
      if (!venue || !config) return null;
      await venue.refresh();
      return previewAllocation(venue, config);
    },
    [venue, config?.highWaterMark, config?.splits.map((s) => `${s.vaultId}:${s.bps}`).join(","), refreshKey],
  );
  const tx = useSendTx();
  const confirm = useCallback(async () => {
    if (!venue || !wallet || !config) return null;
    return tx.send("Save profit to vaults", async () => {
      await venue.refresh();
      const fresh = await previewAllocation(venue, config);
      if (!fresh) throw new Error("Not onboarded");
      return buildAllocationTx({ connection, venue, morrow, owner: wallet.publicKey, preview: fresh });
    });
  }, [venue, wallet, config, connection, morrow, tx]);
  return { preview: data ?? null, loading, error, confirm, tx: tx.status, busy: tx.busy };
}
