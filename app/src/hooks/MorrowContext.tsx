"use client";
/**
 * App-wide state: connection, the active wallet (wallet-adapter, or a localnet demo wallet),
 * the MORROW client, the perps venue, the chain clock, and a refresh counter that every data hook
 * depends on (bumped after each confirmed transaction and on a timer).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { PublicKey, type Connection } from "@solana/web3.js";
import { CLUSTER, MORROW_PROGRAM_ID, RPC_URL, VELOCITY_ENV } from "@/lib/config";
import { MorrowClient } from "@/lib/morrow/client";
import { api } from "@/lib/api";
import type { VelocityVenue } from "@/lib/perps/velocity";
import type { PerpsVenue, WalletLike } from "@/lib/perps/types";
import { localnet, type LocalnetInfo } from "@/lib/localnet";
import { devWallet, type DevWalletName } from "@/lib/devWallets";

interface Ctx {
  connection: Connection;
  wallet: WalletLike | null;
  /** Localnet demo wallet in use, if any. */
  devWalletName: DevWalletName | null;
  setDevWalletName: (n: DevWalletName | null) => void;
  morrow: MorrowClient;
  venue: PerpsVenue | null;
  venueError: string | null;
  /** Chain unix time (localnet clock can be warped), seconds. */
  nowTs: number;
  localnetInfo: LocalnetInfo | null;
  /** Devnet: whether this deployment can fetch Pyth-signed prices to post with trades (null while checking). */
  pythLive: boolean | null;
  refreshKey: number;
  refresh: () => void;
}

const MorrowCtx = createContext<Ctx | null>(null);

export function MorrowProvider({ children }: { children: ReactNode }) {
  const { connection } = useConnection();
  const adapter = useWallet();
  const [devWalletName, setDevWalletNameState] = useState<DevWalletName | null>(null);
  const [venue, setVenue] = useState<PerpsVenue | null>(null);
  const [venueError, setVenueError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [localnetInfo, setLocalnetInfo] = useState<LocalnetInfo | null>(null);
  const [nowTs, setNowTs] = useState(() => Math.floor(Date.now() / 1000));
  const [pythLive, setPythLive] = useState<boolean | null>(null);
  useEffect(() => {
    if (CLUSTER !== "devnet") return;
    api
      .health()
      .then((h) => setPythLive(h.pyth))
      .catch(() => setPythLive(false));
  }, []);
  const refresh = useCallback(() => setRefreshKey((k) => k + 1), []);

  useEffect(() => {
    if (CLUSTER === "localnet") setDevWalletNameState((localStorage.getItem("morrow.localnet.active") as DevWalletName) || null);
  }, []);
  const setDevWalletName = useCallback((n: DevWalletName | null) => {
    if (n) localStorage.setItem("morrow.localnet.active", n);
    else localStorage.removeItem("morrow.localnet.active");
    setDevWalletNameState(n);
  }, []);

  const wallet: WalletLike | null = useMemo(() => {
    if (CLUSTER === "localnet" && devWalletName) return devWallet(devWalletName);
    if (adapter.publicKey && adapter.signTransaction && adapter.signAllTransactions) {
      return { publicKey: adapter.publicKey, signTransaction: adapter.signTransaction, signAllTransactions: adapter.signAllTransactions } as WalletLike;
    }
    return null;
  }, [devWalletName, adapter.publicKey, adapter.signTransaction, adapter.signAllTransactions]);

  const morrow = useMemo(() => new MorrowClient(connection, MORROW_PROGRAM_ID), [connection]);

  // Localnet: the house maker's authority and the chain clock come from the server.
  useEffect(() => {
    if (CLUSTER !== "localnet") return;
    let alive = true;
    const poll = () =>
      localnet
        .info(RPC_URL)
        .then((i) => {
          if (!alive) return;
          setLocalnetInfo(i);
          setNowTs(i.unixTimestamp);
        })
        .catch(() => alive && setLocalnetInfo(null));
    poll();
    const t = setInterval(poll, 3000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  useEffect(() => {
    if (CLUSTER === "localnet") return;
    const t = setInterval(() => setNowTs(Math.floor(Date.now() / 1000)), 10_000);
    return () => clearInterval(t);
  }, []);

  const makerKey = localnetInfo?.maker ?? null;
  const walletKey = wallet?.publicKey.toBase58() ?? null;
  useEffect(() => {
    setVenue(null);
    setVenueError(null);
    if (!wallet || (CLUSTER === "localnet" && !makerKey)) return;
    let cancelled = false;
    let v: VelocityVenue | null = null;
    // The Velocity SDK is large: load it only once a wallet is connected, so pages render first.
    import("@/lib/perps/velocity")
      .then(({ VelocityVenue }) => {
        if (cancelled) return;
        const venue = new VelocityVenue({
          env: VELOCITY_ENV,
          makerAuthorities: makerKey ? [new PublicKey(makerKey)] : [],
          pollMs: CLUSTER === "localnet" ? 2000 : 5000,
          // Devnet: post Pyth-signed prices with each trade (via this site's API) so orders fill.
          oracleUpdate: CLUSTER === "devnet" ? (ids) => api.pythUpdate(ids).catch(() => null) : undefined,
        });
        v = venue;
        return venue.init(wallet, connection).then(() => !cancelled && setVenue(venue));
      })
      .catch((e) => !cancelled && setVenueError((e as Error).message));
    return () => {
      cancelled = true;
      v?.unsubscribe().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [walletKey, makerKey, connection]);

  // Background refresh so oracle prices and balances stay current.
  useEffect(() => {
    const t = setInterval(refresh, 8000);
    return () => clearInterval(t);
  }, [refresh]);

  const value: Ctx = { connection, wallet, devWalletName, setDevWalletName, morrow, venue, venueError, nowTs, localnetInfo, pythLive, refreshKey, refresh };
  return <MorrowCtx.Provider value={value}>{children}</MorrowCtx.Provider>;
}

export function useMorrowContext(): Ctx {
  const c = useContext(MorrowCtx);
  if (!c) throw new Error("useMorrowContext outside MorrowProvider");
  return c;
}
