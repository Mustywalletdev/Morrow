"use client";
import { useState } from "react";
import { usePerps } from "@/hooks/usePerps";
import { useAllocationPreview, useMorrowUser } from "@/hooks/useMorrow";
import { useMorrowContext } from "@/hooks/MorrowContext";
import TxStatus from "@/components/TxStatus";
import AllocationPrompt from "@/components/AllocationPrompt";
import { CLUSTER, RPC_URL } from "@/lib/config";
import { localnet } from "@/lib/localnet";
import { formatUnits, parseUnits, usd } from "@/lib/format";

const BASE_DECIMALS = 9; // perp base size precision

export default function Trade() {
  const { wallet, localnetInfo, refresh } = useMorrowContext();
  const { snapshot, venueReady, venueError, deposit, open, close, tx, busy } = usePerps();
  const { config } = useMorrowUser();
  const { preview } = useAllocationPreview();
  const [market, setMarket] = useState("SOL-PERP");
  const [side, setSide] = useState<"long" | "short">("long");
  const [size, setSize] = useState("1");
  const [closeSize, setCloseSize] = useState("");
  const [depositAmt, setDepositAmt] = useState("1000");
  const [inputError, setInputError] = useState<string | null>(null);
  const [newPrice, setNewPrice] = useState("");
  const [priceMsg, setPriceMsg] = useState<string | null>(null);
  const [promptHidden, setPromptHidden] = useState(false);

  if (!wallet) return <p>Connect a wallet.</p>;
  if (venueError) return <p className="text-red-700">Velocity: {venueError}</p>;
  if (!venueReady || !snapshot) return <p>Loading Velocity…</p>;

  const parse = (s: string, d: number) => {
    try {
      setInputError(null);
      return parseUnits(s, d);
    } catch (e) {
      setInputError((e as Error).message);
      return null;
    }
  };
  const afterClose = async (p: Promise<string | null>) => {
    if (await p) setPromptHidden(false);
  };
  const pos = snapshot.positions.find((p) => p.market === market);
  const price = snapshot.prices[market];

  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold">Trade</h1>

      <section className="border p-3">
        <h2 className="font-bold">Account</h2>
        <table>
          <tbody>
            <tr><th>Collateral on Velocity</th><td>{usd(snapshot.collateral)}</td></tr>
            <tr><th>Free collateral (withdrawable)</th><td>{usd(snapshot.freeCollateral)}</td></tr>
            <tr><th>dUSDT in wallet</th><td>{usd(snapshot.walletQuote)}</td></tr>
            <tr><th>Cumulative realized PnL</th><td>{usd(snapshot.realizedPnl)}</td></tr>
            <tr><th>High-water mark</th><td>{config ? usd(config.highWaterMark) : "not onboarded"}</td></tr>
            <tr><th>Eligible to save now</th><td>{preview ? usd(preview.plan.eligible) : "–"}</td></tr>
          </tbody>
        </table>
        <p className="mt-2">
          <input value={depositAmt} onChange={(e) => setDepositAmt(e.target.value)} size={10} /> dUSDT{" "}
          <button
            className="border px-2"
            disabled={busy}
            onClick={() => {
              const a = parse(depositAmt, 6);
              if (a && a > 0n) deposit(a);
            }}
          >
            {snapshot.hasAccount ? "Deposit collateral" : "Create Velocity account + deposit"}
          </button>
        </p>
      </section>

      <section className="border p-3">
        <h2 className="font-bold">Order</h2>
        <p>
          <select value={market} onChange={(e) => setMarket(e.target.value)}>
            {snapshot.markets.map((m) => (
              <option key={m.symbol}>{m.symbol}</option>
            ))}
          </select>{" "}
          oracle: {price != null ? `$${price.toFixed(4)}` : "–"}
          {CLUSTER === "localnet" && localnetInfo?.makerQuote && market === "SOL-PERP" && (
            <> · house maker bid ${localnetInfo.makerQuote.bid} / ask ${localnetInfo.makerQuote.ask}</>
          )}
        </p>
        <p>
          <label><input type="radio" checked={side === "long"} onChange={() => setSide("long")} /> Long</label>{" "}
          <label><input type="radio" checked={side === "short"} onChange={() => setSide("short")} /> Short</label>{" "}
          Size <input value={size} onChange={(e) => setSize(e.target.value)} size={8} /> {market.split("-")[0]}{" "}
          <button
            className="border px-2"
            disabled={busy || !snapshot.hasAccount}
            onClick={() => {
              const s = parse(size, BASE_DECIMALS);
              if (s && s > 0n) open(market, side, s);
            }}
          >
            Open {side}
          </button>
        </p>
        {inputError && <p className="text-red-700">{inputError}</p>}
        <TxStatus status={tx} />
      </section>

      <section className="border p-3">
        <h2 className="font-bold">Open positions</h2>
        {snapshot.positions.length === 0 ? (
          <p>None.</p>
        ) : (
          <table>
            <thead>
              <tr><th>Market</th><th>Side</th><th>Size</th><th>Entry</th><th>Unrealized PnL</th><th /></tr>
            </thead>
            <tbody>
              {snapshot.positions.map((p) => (
                <tr key={p.market}>
                  <td>{p.market}</td>
                  <td>{p.side}</td>
                  <td>{formatUnits(p.size, BASE_DECIMALS, 4)}</td>
                  <td>${p.entryPrice.toFixed(4)}</td>
                  <td>{usd(p.unrealizedPnl)}</td>
                  <td>
                    <button className="border px-2" disabled={busy} onClick={() => afterClose(close(p.market))}>
                      Close all
                    </button>{" "}
                    {p.market === market && (
                      <>
                        <input value={closeSize} onChange={(e) => setCloseSize(e.target.value)} size={6} placeholder="size" />{" "}
                        <button
                          className="border px-2"
                          disabled={busy || !pos}
                          onClick={() => {
                            const s = parse(closeSize, BASE_DECIMALS);
                            if (s && s > 0n) afterClose(close(p.market, s));
                          }}
                        >
                          Close part
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {!promptHidden && config && <AllocationPrompt onSkip={() => setPromptHidden(true)} />}
      {config && preview?.blocked && <p className="text-sm">Save prompt: {preview.blocked}</p>}

      {CLUSTER === "localnet" && (
        <section className="border p-3">
          <h2 className="font-bold">Localnet oracle (demo control)</h2>
          <p className="text-sm">Moves the controlled Pyth Lazer price that Velocity&apos;s program reads. The house maker re-quotes around it.</p>
          <input value={newPrice} onChange={(e) => setNewPrice(e.target.value)} size={10} placeholder={price?.toFixed(4)} />{" "}
          {[-2, 2, 4].map((pct) => (
            <button key={pct} className="border px-2 mr-1" onClick={() => price && setNewPrice((price * (1 + pct / 100)).toFixed(4))}>
              {pct > 0 ? "+" : ""}
              {pct}%
            </button>
          ))}
          <button
            className="border px-2"
            onClick={async () => {
              try {
                const r = await localnet.setPrice(RPC_URL, market, Number(newPrice));
                setPriceMsg(`${r.symbol} oracle set to $${r.price}`);
                setTimeout(refresh, 1500);
              } catch (e) {
                setPriceMsg((e as Error).message);
              }
            }}
          >
            Set price
          </button>{" "}
          {priceMsg}
        </section>
      )}
    </div>
  );
}
