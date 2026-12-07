import { expect } from "chai";
import { Keypair, PublicKey, SystemProgram } from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { DAY, NOW, TestEnv, USD, fails, ok } from "./helpers";
import fixtures from "./fixtures/allocation.json";

const HUGE = 2n ** 64n - 1n;
const tx = (env: TestEnv, signers: Keypair[], ...ixs: any[]) => env.send(ixs, signers);

describe("MORROW program", () => {
  let env: TestEnv;
  beforeEach(() => {
    env = TestEnv.shared();
  });

  // README: profit made before joining MORROW is never counted.
  describe("1. init_user (Mode A)", () => {
    it("sets the HWM to the Velocity PnL at onboarding, so earlier profit is never allocated", async () => {
      const owner = await env.onboard(5_000n * USD);
      const cfg = env.fetch("userConfig", TestEnv.userConfigPda(owner.publicKey));
      expect(cfg.highWaterMark.toString()).to.equal((5_000n * USD).toString());
      expect(cfg.mint.toBase58()).to.equal(env.mint.toBase58());
      expect(cfg.owner.toBase58()).to.equal(owner.publicKey.toBase58());

      await env.withSplits(owner, [10_000]);
      fails(tx(env, [owner], await env.allocateIx(owner.publicKey, HUGE, [0])), "NothingToAllocate");
    });

    it("rejects a Velocity account that is not the owner's (wrong program, authority, PDA)", async () => {
      const owner = env.newWallet();
      const other = env.newWallet();

      env.setPnl(owner.publicKey, 0n, { programOwner: SystemProgram.programId });
      fails(tx(env, [owner], await env.initUserIx(owner.publicKey)), "InvalidVelocityAccount");

      env.setPnl(owner.publicKey, 0n, { authority: other.publicKey });
      fails(tx(env, [owner], await env.initUserIx(owner.publicKey)), "InvalidVelocityAccount");

      env.setPnl(other.publicKey, 0n); // other's genuine account passed for owner
      fails(
        tx(env, [owner], await env.initUserIx(owner.publicKey, { velocityUser: TestEnv.velocityUserPda(other.publicKey) })),
        "InvalidVelocityAccount",
      );

      const fake = Keypair.generate().publicKey; // right data, wrong address
      env.setPnl(owner.publicKey, 0n, { address: fake });
      fails(tx(env, [owner], await env.initUserIx(owner.publicKey, { velocityUser: fake })), "InvalidVelocityAccount");

      env.setPnl(owner.publicKey, 0n);
      ok(tx(env, [owner], await env.initUserIx(owner.publicKey)));
    });
  });

  describe("2. create_vault", () => {
    it("creates one vault of each mode with a program-owned token account", async () => {
      const owner = await env.onboard();
      const o = owner.publicKey;
      const maya = env.newWallet().publicKey;
      const r = ok(
        tx(
          env,
          [owner],
          await env.createVaultIx(o, 0, { name: "Maya's Future", purpose: "child", mode: "beneficiary", beneficiary: maya, unlockTs: NOW + 16 * 365 * DAY }),
          await env.createVaultIx(o, 1, { name: "Property", purpose: "home", mode: "timeLocked", unlockTs: NOW + 365 * DAY }),
          await env.createVaultIx(o, 2, { name: "Personal savings", purpose: "savings", mode: "flexible" }),
        ),
      );
      expect(r.events.filter((e) => e.name === "vaultCreated")).to.have.length(3);
      const v0 = env.fetch("vault", TestEnv.vaultPda(o, 0));
      expect(v0.name).to.equal("Maya's Future");
      expect(v0.mode).to.deep.equal({ beneficiary: {} });
      expect(v0.purpose).to.deep.equal({ child: {} });
      expect(v0.beneficiary.toBase58()).to.equal(maya.toBase58());
      expect(v0.unlockTs.toNumber()).to.equal(NOW + 16 * 365 * DAY);
      expect(v0.tokenAccount.toBase58()).to.equal(TestEnv.vaultTokenPda(TestEnv.vaultPda(o, 0)).toBase58());
      expect(env.fetch("vault", TestEnv.vaultPda(o, 1)).mode).to.deep.equal({ timeLocked: {} });
      expect(env.fetch("vault", TestEnv.vaultPda(o, 2)).mode).to.deep.equal({ flexible: {} });
      expect(env.fetch("userConfig", TestEnv.userConfigPda(o)).vaultCount).to.equal(3);
    });

    it("rejects bad configurations", async () => {
      const owner = await env.onboard();
      const o = owner.publicKey;
      const someone = env.newWallet().publicKey;
      const cv = async (p: any, mint?: PublicKey) => tx(env, [owner], await env.createVaultIx(o, 0, p, mint));
      fails(await cv({ name: "x", mode: "beneficiary", unlockTs: NOW + DAY }), "InvalidBeneficiaryConfig");
      fails(await cv({ name: "x", mode: "beneficiary", beneficiary: PublicKey.default, unlockTs: NOW + DAY }), "InvalidBeneficiaryConfig");
      fails(await cv({ name: "x", mode: "flexible", beneficiary: someone }), "InvalidBeneficiaryConfig");
      fails(await cv({ name: "x", mode: "timeLocked", beneficiary: someone, unlockTs: NOW + DAY }), "InvalidBeneficiaryConfig");
      fails(await cv({ name: "x", mode: "beneficiary", beneficiary: someone, unlockTs: NOW - 1 }), "UnlockInPast");
      fails(await cv({ name: "x", mode: "timeLocked", unlockTs: NOW }), "UnlockInPast");
      fails(await cv({ name: "x".repeat(33), mode: "flexible" }), "NameTooLong");
      fails(await cv({ name: "", mode: "flexible" }), "NameTooLong");
      fails(await cv({ name: "x", mode: "flexible", unlockTs: NOW + DAY }), "InvalidLockConfig");
      fails(await cv({ name: "y", mode: "flexible" }, env.createMint(6)), "MintMismatch");
      ok(await cv({ name: "é".repeat(16), mode: "flexible" })); // exactly 32 bytes
    });
  });

  describe("3. set_splits", () => {
    it("rejects totals over 100%, duplicates, unknown vaults and too many splits", async () => {
      const owner = await env.onboard();
      const o = owner.publicKey;
      await env.withSplits(owner, [1000, 1000]); // vaults 0 and 1
      const ss = async (s: { vaultId: number; bps: number }[], vaults?: PublicKey[]) => tx(env, [owner], await env.setSplitsIx(o, s, vaults));

      fails(await ss([{ vaultId: 0, bps: 6000 }, { vaultId: 1, bps: 4001 }]), "SplitsExceed100Percent");
      fails(await ss([{ vaultId: 0, bps: 100 }, { vaultId: 0, bps: 100 }]), "DuplicateSplit");
      fails(await ss([{ vaultId: 7, bps: 100 }], [TestEnv.vaultPda(o, 7)]), "UnknownVault");
      // vault id 1 claimed but vault 0's account passed
      fails(await ss([{ vaultId: 1, bps: 100 }], [TestEnv.vaultPda(o, 0)]), "UnknownVault");
      // someone else's vault with the same id
      const stranger = await env.onboard();
      await env.withSplits(stranger, [100]);
      fails(await ss([{ vaultId: 0, bps: 100 }], [TestEnv.vaultPda(stranger.publicKey, 0)]), "UnknownVault");
      const nine = Array.from({ length: 9 }, (_, i) => ({ vaultId: i, bps: 1 }));
      fails(await ss(nine, nine.map(() => TestEnv.vaultPda(o, 0))), "TooManySplits");

      const r = ok(await ss([{ vaultId: 1, bps: 2500 }, { vaultId: 0, bps: 7500 }]));
      expect(r.events[0].name).to.equal("splitsUpdated");
      const cfg = env.fetch("userConfig", TestEnv.userConfigPda(o));
      expect(cfg.splits.filter((s: any) => s.active).map((s: any) => [s.vaultId, s.bps])).to.deep.equal([[1, 2500], [0, 7500]]);
      // only the owner can change splits
      const s2 = await env.setSplitsIx(o, [{ vaultId: 0, bps: 1 }]);
      s2.keys[0].pubkey = stranger.publicKey;
      fails(tx(env, [stranger], s2), "ConstraintSeeds");
    });
  });

  describe("allocate", () => {
    let owner: Keypair;
    let vaults: PublicKey[];
    let ata: PublicKey;
    const START = 10_000n * USD;
    beforeEach(async () => {
      owner = await env.onboard(START, 1_000_000n * USD);
      vaults = await env.withSplits(owner, [1000, 1000, 500]);
      ata = getAssociatedTokenAddressSync(env.mint, owner.publicKey);
    });
    const allocate = async (maxTotal: bigint = HUGE) => tx(env, [owner], await env.allocateIx(owner.publicKey, maxTotal, [0, 1, 2]));
    const hwm = () => BigInt(env.fetch("userConfig", TestEnv.userConfigPda(owner.publicKey)).highWaterMark.toString());

    it("4. win: +$1,000 with 10/10/5 sends 100/100/50 and moves the HWM", async () => {
      const before = env.tokenBalance(ata);
      env.setPnl(owner.publicKey, START + 1_000n * USD);
      const r = ok(await allocate());
      expect(env.vaultBalances(vaults)).to.deep.equal([100n * USD, 100n * USD, 50n * USD]);
      expect(env.tokenBalance(ata)).to.equal(before - 250n * USD); // owner keeps the other 75%
      expect(hwm()).to.equal(START + 1_000n * USD);
      const cfg = env.fetch("userConfig", TestEnv.userConfigPda(owner.publicKey));
      expect(cfg.totalAllocated.toString()).to.equal((250n * USD).toString());
      const v0 = env.fetch("vault", vaults[0]);
      expect(v0.totalFromTrading.toString()).to.equal((100n * USD).toString());
      expect(v0.contributionCount).to.equal(1);
      expect(r.events.filter((e) => e.name === "allocated")).to.have.length(3);
      const summary = r.events.find((e) => e.name === "allocationSummary")!.data;
      expect(summary.eligible.toString()).to.equal((1_000n * USD).toString());
      expect(summary.total.toString()).to.equal((250n * USD).toString());
      expect(summary.capped).to.equal(false);
    });

    it("5. no double allocation: same PnL again fails with NothingToAllocate", async () => {
      env.setPnl(owner.publicKey, START + 1_000n * USD);
      ok(await allocate());
      fails(await allocate(), "NothingToAllocate");
      expect(env.vaultBalances(vaults)).to.deep.equal([100n * USD, 100n * USD, 50n * USD]);
    });

    it("6. loss then recovery: nothing below the HWM, then only the new 200 above it", async () => {
      env.setPnl(owner.publicKey, START + 1_000n * USD);
      ok(await allocate());
      env.setPnl(owner.publicKey, START + 400n * USD); // a $600 loss
      fails(await allocate(), "NothingToAllocate");
      expect(hwm()).to.equal(START + 1_000n * USD);
      env.setPnl(owner.publicKey, START + 1_200n * USD); // back above the high
      const r = ok(await allocate());
      expect(r.events.find((e) => e.name === "allocationSummary")!.data.eligible.toString()).to.equal((200n * USD).toString());
      expect(env.vaultBalances(vaults)).to.deep.equal([120n * USD, 120n * USD, 60n * USD]);
    });

    it("7. partial close: each realized increase is allocated", async () => {
      env.setPnl(owner.publicKey, START + 300n * USD); // first half closed
      ok(await allocate());
      env.setPnl(owner.publicKey, START + 500n * USD); // second half closed
      ok(await allocate());
      expect(env.vaultBalances(vaults)).to.deep.equal([50n * USD, 50n * USD, 25n * USD]);
    });

    it("8. cap: amounts scale down proportionally and the HWM still moves up", async () => {
      env.setPnl(owner.publicKey, START + 1_000n * USD);
      const r = ok(await allocate(100n * USD));
      expect(env.vaultBalances(vaults)).to.deep.equal([40n * USD, 40n * USD, 20n * USD]);
      expect(r.events.find((e) => e.name === "allocationSummary")!.data.capped).to.equal(true);
      expect(hwm()).to.equal(START + 1_000n * USD);
      fails(await allocate(), "NothingToAllocate"); // the cut-off part is not carried forward
    });

    it("9. rounding: tiny amounts round down and nothing is created", async () => {
      env.setPnl(owner.publicKey, START + 9n);
      fails(await allocate(), "NothingToAllocate"); // 0/0/0
      expect(hwm()).to.equal(START);
      env.setPnl(owner.publicKey, START + 19n);
      const before = env.tokenBalance(ata);
      ok(await allocate());
      expect(env.vaultBalances(vaults)).to.deep.equal([1n, 1n, 0n]);
      expect(env.tokenBalance(ata)).to.equal(before - 2n);
      expect(env.fetch("vault", vaults[2]).contributionCount).to.equal(0);
    });

    it("12. rejects wrong mint, forged vaults and wrong order in remaining_accounts", async () => {
      env.setPnl(owner.publicKey, START + 1_000n * USD);
      const o = owner.publicKey;
      const vt = vaults.map((v) => TestEnv.vaultTokenPda(v));
      const withRemaining = async (remaining: PublicKey[]) => tx(env, [owner], await env.allocateIx(o, HUGE, [], { remaining }));

      // swapped order
      fails(await withRemaining([vaults[1], vt[1], vaults[0], vt[0], vaults[2], vt[2]]), "VaultAccountMismatch");
      // vault token account of a different vault
      fails(await withRemaining([vaults[0], vt[1], vaults[1], vt[0], vaults[2], vt[2]]), "VaultAccountMismatch");
      // attacker-controlled token account in place of the vault's
      const attacker = env.newWallet();
      const attackerAta = env.fund(attacker.publicKey, 0n);
      fails(await withRemaining([vaults[0], attackerAta, vaults[1], vt[1], vaults[2], vt[2]]), "VaultAccountMismatch");
      // forged vault: identical bytes in an account not owned by MORROW
      const forged = Keypair.generate().publicKey;
      const real = env.svm.getAccount(vaults[0])!;
      env.svm.setAccount(forged, { ...real, owner: SystemProgram.programId });
      fails(await withRemaining([forged, vt[0], vaults[1], vt[1], vaults[2], vt[2]]), "VaultAccountMismatch");
      // forged vault: MORROW-owned bytes at a non-PDA address
      const forged2 = Keypair.generate().publicKey;
      env.svm.setAccount(forged2, real);
      fails(await withRemaining([forged2, vt[0], vaults[1], vt[1], vaults[2], vt[2]]), "VaultAccountMismatch");
      // another owner's vault
      const other = await env.onboard();
      const [ov] = await env.withSplits(other, [100]);
      fails(await withRemaining([ov, TestEnv.vaultTokenPda(ov), vaults[1], vt[1], vaults[2], vt[2]]), "VaultAccountMismatch");
      // missing accounts
      fails(await withRemaining([vaults[0], vt[0]]), "VaultAccountMismatch");
      // wrong mint for the owner's source account / config
      const otherMint = env.createMint(6);
      env.fund(o, 1_000n * USD, otherMint);
      fails(tx(env, [owner], await env.allocateIx(o, HUGE, [0, 1, 2], { mint: otherMint })), "MintMismatch");

      expect(env.vaultBalances(vaults)).to.deep.equal([0n, 0n, 0n]);
      ok(await allocate()); // the honest call still works afterwards
    });

    it("only the owner can allocate their own profit", async () => {
      env.setPnl(owner.publicKey, START + 1_000n * USD);
      const stranger = await env.onboard();
      const ix = await env.allocateIx(owner.publicKey, HUGE, [0, 1, 2]);
      ix.keys[0].pubkey = stranger.publicKey;
      fails(tx(env, [stranger], ix), "ConstraintSeeds");
    });
  });

  describe("10. deposit", () => {
    it("a third party deposits into a beneficiary vault", async () => {
      const owner = await env.onboard();
      const maya = env.newWallet().publicKey;
      ok(tx(env, [owner], await env.createVaultIx(owner.publicKey, 0, { name: "Maya's Future", mode: "beneficiary", beneficiary: maya, unlockTs: NOW + 16 * 365 * DAY })));
      const vault = TestEnv.vaultPda(owner.publicKey, 0);
      const grandma = env.newWallet();
      env.fund(grandma.publicKey, 500n * USD);
      const r = ok(tx(env, [grandma], await env.depositIx(grandma.publicKey, vault, 250n * USD)));
      expect(env.tokenBalance(TestEnv.vaultTokenPda(vault))).to.equal(250n * USD);
      const v = env.fetch("vault", vault);
      expect(v.totalDeposited.toString()).to.equal((250n * USD).toString());
      expect(v.contributionCount).to.equal(1);
      const ev = r.events.find((e) => e.name === "deposited")!.data;
      expect(ev.depositor.toBase58()).to.equal(grandma.publicKey.toBase58());

      fails(tx(env, [grandma], await env.depositIx(grandma.publicKey, vault, 0n)), "ZeroAmount");
      const otherMint = env.createMint(6);
      const wrongAta = env.fund(grandma.publicKey, 10n * USD, otherMint);
      fails(tx(env, [grandma], await env.depositIx(grandma.publicKey, vault, 1n, wrongAta, otherMint)), "MintMismatch");
      fails(tx(env, [grandma], await env.depositIx(grandma.publicKey, vault, 1n, wrongAta)), "ConstraintTokenMint");
    });
  });

  describe("11. withdraw rules", () => {
    let owner: Keypair, maya: Keypair, stranger: Keypair;
    let flex: PublicKey, locked: PublicKey, benef: PublicKey;
    const UNLOCK = NOW + 365 * DAY;
    beforeEach(async () => {
      owner = await env.onboard();
      maya = env.newWallet();
      stranger = env.newWallet();
      const o = owner.publicKey;
      ok(
        tx(
          env,
          [owner],
          await env.createVaultIx(o, 0, { name: "flex", mode: "flexible" }),
          await env.createVaultIx(o, 1, { name: "locked", mode: "timeLocked", unlockTs: UNLOCK }),
          await env.createVaultIx(o, 2, { name: "maya", mode: "beneficiary", beneficiary: maya.publicKey, unlockTs: UNLOCK }),
        ),
      );
      [flex, locked, benef] = [0, 1, 2].map((i) => TestEnv.vaultPda(o, i));
      for (const v of [flex, locked, benef]) ok(tx(env, [owner], await env.depositIx(o, v, 100n * USD)));
      for (const w of [maya, stranger]) env.fund(w.publicKey, 0n);
    });
    const wd = async (signer: Keypair, vault: PublicKey, amount = 10n * USD, dest?: PublicKey) => tx(env, [signer], await env.withdrawIx(signer.publicKey, vault, amount, dest));

    it("flexible: owner any time; stranger never", async () => {
      const r = ok(await wd(owner, flex));
      expect(r.events.find((e) => e.name === "withdrawn")!.data.amount.toString()).to.equal((10n * USD).toString());
      expect(env.fetch("vault", flex).totalWithdrawn.toString()).to.equal((10n * USD).toString());
      fails(await wd(stranger, flex), "Unauthorized");
      fails(await wd(owner, flex, 1_000n * USD), "InsufficientVaultBalance");
      fails(await wd(owner, flex, 0n), "ZeroAmount");
    });

    it("time-locked: owner blocked before unlock, allowed after; stranger never", async () => {
      fails(await wd(owner, locked), "VaultLocked");
      fails(await wd(stranger, locked), "Unauthorized");
      env.setTime(UNLOCK - 1);
      fails(await wd(owner, locked), "VaultLocked");
      env.setTime(UNLOCK);
      ok(await wd(owner, locked));
      fails(await wd(stranger, locked), "Unauthorized");
    });

    it("beneficiary: owner always blocked; beneficiary blocked before unlock, allowed after; stranger never", async () => {
      fails(await wd(owner, benef), "Unauthorized");
      fails(await wd(maya, benef), "VaultLocked");
      fails(await wd(stranger, benef), "Unauthorized");
      env.setTime(UNLOCK + DAY);
      fails(await wd(owner, benef), "Unauthorized");
      fails(await wd(stranger, benef), "Unauthorized");
      const mayaAta = getAssociatedTokenAddressSync(env.mint, maya.publicKey);
      ok(await wd(maya, benef, 100n * USD));
      expect(env.tokenBalance(mayaAta)).to.equal(100n * USD);
    });

    it("pays only into a token account owned by the signer", async () => {
      const strangerAta = getAssociatedTokenAddressSync(env.mint, stranger.publicKey);
      fails(await wd(owner, flex, 1n, strangerAta), "InvalidDestination");
      env.setTime(UNLOCK);
      const ownerAta = getAssociatedTokenAddressSync(env.mint, owner.publicKey);
      fails(await wd(maya, benef, 1n, ownerAta), "InvalidDestination");
    });
  });

  describe("13. isolation", () => {
    it("no instruction other than withdraw (under its rules) moves vault funds", async () => {
      const owner = await env.onboard(0n);
      const o = owner.publicKey;
      const maya = env.newWallet();
      ok(tx(env, [owner], await env.createVaultIx(o, 0, { name: "maya", mode: "beneficiary", beneficiary: maya.publicKey, unlockTs: NOW + DAY })));
      const vault = TestEnv.vaultPda(o, 0);
      const vt = TestEnv.vaultTokenPda(vault);
      ok(tx(env, [owner], await env.depositIx(o, vault, 100n * USD)));
      ok(tx(env, [owner], await env.setSplitsIx(o, [{ vaultId: 0, bps: 10_000 }])));
      env.setPnl(o, 1_000n * USD);

      // allocate using the vault's token account as the source
      fails(tx(env, [owner], await env.allocateIx(o, HUGE, [0], { ownerTokenAccount: vt })), "ConstraintTokenOwner");
      // deposit from the vault's token account into itself
      fails(tx(env, [owner], await env.depositIx(o, vault, 1n, vt)), "ConstraintTokenOwner");
      // withdraw by the owner of a beneficiary vault
      env.fund(maya.publicKey, 0n);
      fails(tx(env, [owner], await env.withdrawIx(o, vault, 1n)), "Unauthorized");
      // splits, vault creation and re-init touch no token balances
      ok(tx(env, [owner], await env.setSplitsIx(o, [{ vaultId: 0, bps: 5000 }])));
      ok(tx(env, [owner], await env.createVaultIx(o, 1, { name: "other", mode: "flexible" })));
      fails(tx(env, [owner], await env.initUserIx(o)), "already in use");

      expect(env.tokenBalance(vt)).to.equal(100n * USD);
    });
  });

  describe("fixtures: on-chain maths matches app/src/lib/allocation", () => {
    for (const f of fixtures) {
      it(f.name, async () => {
        const hwm = BigInt(f.highWaterMark);
        const owner = await env.onboard(hwm, 10n ** 15n);
        const vaults = await env.withSplits(owner, f.bps);
        env.setPnl(owner.publicKey, BigInt(f.cumulativePnl));
        const r = tx(env, [owner], await env.allocateIx(owner.publicKey, BigInt(f.maxTotal), f.bps.map((_, i) => i)));
        const exp = f.expected;
        if (exp.total === "0") {
          fails(r, "NothingToAllocate");
          return;
        }
        ok(r);
        expect(env.vaultBalances(vaults).map(String)).to.deep.equal(exp.amounts);
        const s = r.events.find((e) => e.name === "allocationSummary")!.data;
        expect([s.eligible.toString(), s.total.toString(), s.capped]).to.deep.equal([exp.eligible, exp.total, exp.capped]);
      });
    }
  });
});
