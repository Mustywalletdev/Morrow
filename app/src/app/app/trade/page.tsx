"use client";
import { useState } from "react";
import { ArrowDownToLine, Gauge, Radio, TrendingDown, TrendingUp, TriangleExclamationPoint, Wallet, X, Zap } from "lucide-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { MarketStrip } from "@/components/live/MarketStrip";
import { MarketChart } from "@/components/live/MarketChart";
import { usePerps } from "@/hooks/usePerps";
import { useAllocationPreview, useMorrowUser } from "@/hooks/useMorrow";
import { useMorrowContext } from "@/hooks/MorrowContext";
import { humanAge, useOracleStatus } from "@/hooks/useOracleStatus";
import TxStatus from "@/components/TxStatus";
import AllocationPrompt from "@/components/AllocationPrompt";
import { PageHeader, Stat } from "@/components/app/kit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { CLUSTER, RPC_URL } from "@/lib/config";
import { localnet } from "@/lib/localnet";
import { formatUnits, parseUnits, usd } from "@/lib/format";
import { cn } from "@/lib/utils";

const BASE_DECIMALS = 9; // perp base size precision

export default function TradePage() {
  const { wallet, pythLive } = useMorrowContext();
  const { setVisible } = useWalletModal();
  const [base, setBase] = useState("SOL");
  const market = `${base}-PERP`;
  const oracle = useOracleStatus(market);
  // Velocity's own devnet keeper can pause. When the site's Pyth Pro relay is configured, every order
  // transaction first posts a fresh signed price, so trading works regardless.
  const fresh = CLUSTER === "devnet" && !!pythLive;
  const stale = !!oracle?.stale && !fresh;

  return (
    <div className="space-y-6">
      <PageHeader title="Trade" description="Perpetual futures on Velocity devnet, with test dollars. When you close a position in profit, MORROW offers to save your split." />

      {fresh ? (
        <div className="flex items-start gap-3 rounded-2xl bg-lime/[0.06] p-4 text-sm ring-1 ring-lime/20">
          <Zap className="mt-0.5 size-4 shrink-0 text-lime" />
          <p className="text-white/60">
            <span className="font-medium text-lime">Live prices.</span> Each order posts a fresh signed Pyth Pro price for every market on-chain in the same
            transaction, so Velocity fills against the current price.
          </p>
        </div>
      ) : (
        stale && (
          <details className="group rounded-2xl bg-[#ffb37a]/[0.07] text-sm ring-1 ring-[#ffb37a]/20">
            <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
              <TriangleExclamationPoint className="size-4 shrink-0 text-[#ffb37a]" />
              <span className="flex-1 text-[#ffcfa8]">Orders are paused: Velocity&apos;s test price feed is offline.</span>
              <span className="shrink-0 text-xs text-white/45 underline-offset-2 group-open:hidden hover:underline">Why?</span>
            </summary>
            <p className="-mt-1 px-4 pb-4 pl-11 text-white/55">
              Velocity, the trading venue, stopped updating its devnet price {oracle?.ageSec != null ? `${humanAge(oracle.ageSec)} ago` : "a while ago"}, and it
              won&apos;t fill orders at an old price. MORROW can post a fresh Pyth price with each order instead; that switches on as soon as the site has a Pyth
              API key. Prices, the chart, vaults, deposits and splits all work now.
            </p>
          </details>
        )
      )}

      <Card>
        <CardHeader>
          <CardTitle>{market}</CardTitle>
          {oracle && (
            <Badge variant={stale ? "loss" : "gain"}>
              <span className={cn("size-1.5 rounded-full", stale ? "bg-loss" : "bg-gain")} />
              {fresh ? "Pyth Pro · live" : stale ? "Feed paused" : "Feed live"}
            </Badge>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <MarketStrip selected={base} onSelect={setBase} />
          <MarketChart symbol={base} height={360} />
        </CardContent>
      </Card>

      {wallet ? (
        <Trade market={market} stale={stale} />
      ) : (
        <Card className="flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center">
          <div className="flex-1">
            <div className="font-display text-lg">Ready to place a test trade?</div>
            <p className="mt-1 text-sm text-white/45">Connect a devnet wallet. You&apos;ll get free test SOL and 1,000 dUSDT from the Overview checklist.</p>
          </div>
          <Button variant="primary" onClick={() => setVisible(true)}>
            <Wallet /> Connect wallet
          </Button>
        </Card>
      )}
    </div>
  );
}

function Trade({ market, stale }: { market: string; stale: boolean }) {
  const { localnetInfo, refresh } = useMorrowContext();
  const { snapshot, venueReady, venueError, deposit, open, close, tx, busy } = usePerps();
  const { config } = useMorrowUser();
  const { preview } = useAllocationPreview();
  const [side, setSide] = useState<"long" | "short">("long");
  const [size, setSize] = useState("1");
  const [closeSize, setCloseSize] = useState("");
  const [depositAmt, setDepositAmt] = useState("1000");
  const [inputError, setInputError] = useState<string | null>(null);
  const [newPrice, setNewPrice] = useState("");
  const [promptHidden, setPromptHidden] = useState(false);

  if (venueError) return <div className="rounded-2xl bg-loss/[0.08] p-4 text-sm text-loss ring-1 ring-loss/20">Velocity: {venueError}</div>;
  if (!venueReady || !snapshot)
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 rounded-3xl" />
          ))}
        </div>
        <Skeleton className="h-80 rounded-3xl" />
      </div>
    );

  const parse = (s: string, d: number) => {
    try {
      setInputError(null);
      const v = parseUnits(s, d);
      if (v <= 0n) throw new Error("Amount must be positive");
      return v;
    } catch (e) {
      setInputError((e as Error).message);
      return null;
    }
  };
  const afterClose = async (p: Promise<string | null>) => {
    if (await p) setPromptHidden(false);
  };
  const price = snapshot.prices[market];
  const base = market.split("-")[0];
  const notional = (() => {
    try {
      return price != null ? Number(size) * price : null;
    } catch {
      return null;
    }
  })();

  return (
    <div className="space-y-6">
      {!promptHidden && config && <AllocationPrompt onSkip={() => setPromptHidden(true)} />}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Collateral" value={usd(snapshot.collateral)} hint={`${usd(snapshot.freeCollateral)} free to withdraw`} icon={Gauge} />
        <Stat
          label="Realized PnL"
          value={usd(snapshot.realizedPnl)}
          tone={snapshot.realizedPnl > 0n ? "gain" : snapshot.realizedPnl < 0n ? "loss" : undefined}
          hint="Cumulative, after fees and funding"
          icon={TrendingUp}
        />
        <Stat label="High-water mark" value={config ? usd(config.highWaterMark) : "–"} hint="Profit up to here is already counted" icon={Radio} />
        <Stat label="Ready to save" value={preview ? usd(preview.plan.eligible) : "–"} tone="lime" hint={preview?.blocked ?? "Above your high-water mark"} icon={ArrowDownToLine} />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Card>
            {CLUSTER === "localnet" && localnetInfo?.makerQuote && market === "SOL-PERP" && (
              <div className="border-b border-line px-6 py-3 font-mono text-xs text-white/45">
                House maker: bid ${localnetInfo.makerQuote.bid} · ask ${localnetInfo.makerQuote.ask}
              </div>
            )}
            <CardHeader>
              <CardTitle>Open positions</CardTitle>
            </CardHeader>
            <CardContent>
              {snapshot.positions.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/10 py-12 text-center text-sm text-white/40">No open positions.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-white/40">
                        <th className="pb-3 font-normal">Market</th>
                        <th className="pb-3 font-normal">Size</th>
                        <th className="pb-3 font-normal">Entry</th>
                        <th className="pb-3 font-normal">Unrealized PnL</th>
                        <th className="pb-3 text-right font-normal">Close</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {snapshot.positions.map((p) => (
                        <tr key={p.market}>
                          <td className="py-3">
                            <div className="flex items-center gap-2">
                              {p.market}
                              <Badge variant={p.side === "long" ? "gain" : "loss"}>{p.side}</Badge>
                            </div>
                          </td>
                          <td className="py-3 font-mono">{formatUnits(p.size, BASE_DECIMALS, 4)}</td>
                          <td className="py-3 font-mono">${p.entryPrice.toFixed(4)}</td>
                          <td className={cn("py-3 font-mono", p.unrealizedPnl > 0n ? "text-gain" : p.unrealizedPnl < 0n ? "text-loss" : "")}>{usd(p.unrealizedPnl)}</td>
                          <td className="py-3">
                            <div className="flex items-center justify-end gap-2">
                              {p.market === market && (
                                <>
                                  <Input value={closeSize} onChange={(e) => setCloseSize(e.target.value)} placeholder="size" className="h-8 w-20 text-xs" />
                                  <Button
                                    size="sm"
                                    variant="subtle"
                                    disabled={busy || stale}
                                    onClick={() => {
                                      const s = parse(closeSize, BASE_DECIMALS);
                                      if (s) afterClose(close(p.market, s));
                                    }}
                                  >
                                    Part
                                  </Button>
                                </>
                              )}
                              <Button size="sm" variant="primary" disabled={busy || stale} onClick={() => afterClose(close(p.market))}>
                                <X /> Close
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          {CLUSTER === "localnet" && (
            <Card className="border-lime/15">
              <CardHeader>
                <div>
                  <CardTitle className="text-lime/80">Local fork · oracle control</CardTitle>
                  <p className="mt-1 text-xs text-white/40">Moves the controlled price feed Velocity&apos;s program reads. The house maker re-quotes around it.</p>
                </div>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center gap-2">
                <Input value={newPrice} onChange={(e) => setNewPrice(e.target.value)} placeholder={price?.toFixed(4)} className="h-9 w-32" />
                {[-2, 2, 4].map((pct) => (
                  <Button key={pct} size="sm" variant="subtle" onClick={() => price && setNewPrice((price * (1 + pct / 100)).toFixed(4))}>
                    {pct > 0 ? "+" : ""}
                    {pct}%
                  </Button>
                ))}
                <Button
                  size="sm"
                  variant="primary"
                  onClick={async () => {
                    try {
                      const r = await localnet.setPrice(RPC_URL, market, Number(newPrice));
                      const { toast } = await import("sonner");
                      toast.success(`${r.symbol} oracle set to $${r.price}`);
                      setTimeout(refresh, 1500);
                    } catch (e) {
                      const { toast } = await import("sonner");
                      toast.error((e as Error).message);
                    }
                  }}
                >
                  Set price
                </Button>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardContent className="pt-6">
              <div className="grid grid-cols-2 gap-1 rounded-full bg-white/[0.05] p-1 ring-1 ring-line">
                {(["long", "short"] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => setSide(s)}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-full py-2 text-sm font-medium capitalize transition-colors",
                      side === s ? (s === "long" ? "bg-gain text-ink" : "bg-loss text-white") : "text-white/55 hover:text-white",
                    )}
                  >
                    {s === "long" ? <TrendingUp className="size-4" /> : <TrendingDown className="size-4" />} {s}
                  </button>
                ))}
              </div>
              <div className="mt-5">
                <Label>Size</Label>
                <div className="relative">
                  <Input value={size} onChange={(e) => setSize(e.target.value)} inputMode="decimal" className="h-14 pr-16 text-lg" />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-white/40">{base}</span>
                </div>
              </div>
              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between text-white/50">
                  <dt>Oracle price</dt>
                  <dd className="font-mono text-white/80">{price != null ? `$${price.toFixed(4)}` : "–"}</dd>
                </div>
                <div className="flex justify-between text-white/50">
                  <dt>Notional</dt>
                  <dd className="font-mono text-white/80">{notional != null && isFinite(notional) ? `$${notional.toLocaleString("en-US", { maximumFractionDigits: 2 })}` : "–"}</dd>
                </div>
                <div className="flex justify-between text-white/50">
                  <dt>Order type</dt>
                  <dd className="text-white/80">Market</dd>
                </div>
              </dl>
              <Button
                size="lg"
                variant={side === "long" ? "gain" : "loss"}
                className="mt-5 w-full capitalize"
                disabled={busy || !snapshot.hasAccount || stale}
                onClick={() => {
                  const s = parse(size, BASE_DECIMALS);
                  if (s) open(market, side, s);
                }}
              >
                {stale ? "Price feed paused" : `${side} ${market}`}
              </Button>
              {!snapshot.hasAccount && <p className="mt-2 text-center text-xs text-white/40">Deposit collateral below to create your Velocity account.</p>}
              {inputError && <p className="mt-3 text-sm text-loss">{inputError}</p>}
              <TxStatus status={tx} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Collateral</CardTitle>
              <span className="text-xs text-white/40">{usd(snapshot.walletQuote)} in wallet</span>
            </CardHeader>
            <CardContent>
              <div className="relative">
                <Input value={depositAmt} onChange={(e) => setDepositAmt(e.target.value)} inputMode="decimal" className="pr-20" />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-white/40">dUSDT</span>
              </div>
              <Button
                variant="subtle"
                className="mt-3 w-full"
                disabled={busy}
                onClick={() => {
                  const a = parse(depositAmt, 6);
                  if (a) deposit(a);
                }}
              >
                <ArrowDownToLine /> {snapshot.hasAccount ? "Deposit collateral" : "Create account and deposit"}
              </Button>
              <p className="mt-3 text-xs text-white/35">Collateral stays on Velocity. MORROW only ever withdraws the amount you choose to save.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
