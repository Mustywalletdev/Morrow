/**
 * Deploys a program through the upgradeable BPF loader with web3.js only (no Solana CLI):
 * create + write a buffer, verify it byte for byte, then DeployWithMaxDataLen.
 * Devnet only. Keypairs are read from paths given in env and never printed.
 *
 *   DEPLOYER_KEYPAIR=/path/wallet.json PROGRAM_KEYPAIR=/path/program.json PROGRAM_SO=/path/morrow.so \
 *   [RPC_URL=https://api.devnet.solana.com] [MAX_LEN_RATIO=1.3] npx tsx scripts/deploy-program.ts
 */
import fs from "node:fs";
import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  SYSVAR_CLOCK_PUBKEY,
  SYSVAR_RENT_PUBKEY,
  Transaction,
  TransactionInstruction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";

const LOADER = new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111");
const RPC = process.env.RPC_URL || "https://api.devnet.solana.com";
const CHUNK = 950;
const CONCURRENCY = 8;

const need = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`set ${k}`);
  return v;
};
const loadKp = (p: string) => Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(p, "utf8"))));
const u32 = (n: number) => {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n);
  return b;
};
const u64 = (n: bigint) => {
  const b = Buffer.alloc(8);
  b.writeBigUInt64LE(n);
  return b;
};

/** Close a buffer we own and return its rent to `payer` (CloseBuffer = 5). */
async function closeBuffer(conn: Connection, payer: Keypair, buffer: PublicKey) {
  const sig = await sendAndConfirmTransaction(
    conn,
    new Transaction().add(
      new TransactionInstruction({
        programId: LOADER,
        keys: [
          { pubkey: buffer, isSigner: false, isWritable: true },
          { pubkey: payer.publicKey, isSigner: false, isWritable: true },
          { pubkey: payer.publicKey, isSigner: true, isWritable: false },
        ],
        data: u32(5),
      }),
    ),
    [payer],
  );
  console.log(`closed buffer ${buffer.toBase58()}, rent returned: ${sig}`);
}

async function main() {
  if (process.env.CLOSE_BUFFER) {
    const conn = new Connection(RPC, "confirmed");
    const payer = loadKp(need("DEPLOYER_KEYPAIR"));
    await closeBuffer(conn, payer, new PublicKey(process.env.CLOSE_BUFFER));
    console.log(`balance ${(await conn.getBalance(payer.publicKey)) / LAMPORTS_PER_SOL} SOL`);
    return;
  }
  if (!/devnet|127\.0\.0\.1|localhost/.test(RPC)) throw new Error(`refusing to deploy to ${RPC}: devnet only`);
  const payer = loadKp(need("DEPLOYER_KEYPAIR"));
  const program = loadKp(need("PROGRAM_KEYPAIR"));
  const elf = fs.readFileSync(need("PROGRAM_SO"));
  const ratio = Number(process.env.MAX_LEN_RATIO || 1.3);
  const maxLen = Math.floor(elf.length * ratio);
  const conn = new Connection(RPC, "confirmed");

  const [programData] = PublicKey.findProgramAddressSync([program.publicKey.toBuffer()], LOADER);
  const existing = await conn.getAccountInfo(program.publicKey);
  if (existing) throw new Error(`${program.publicKey.toBase58()} already exists on this cluster; this script only does first deploys`);

  const bufferLen = 37 + elf.length; // tag(4) + Option<Pubkey>(33) + bytes
  const pdLen = 45 + maxLen; // tag(4) + slot(8) + Option<Pubkey>(33) + bytes
  const [rentBuffer, rentPd, rentProgram] = await Promise.all([
    conn.getMinimumBalanceForRentExemption(bufferLen),
    conn.getMinimumBalanceForRentExemption(pdLen),
    conn.getMinimumBalanceForRentExemption(36),
  ]);
  const before = await conn.getBalance(payer.publicKey);
  console.log(`deployer ${payer.publicKey.toBase58()}  balance ${before / LAMPORTS_PER_SOL} SOL`);
  console.log(`program  ${program.publicKey.toBase58()}  size ${elf.length} bytes  max-len ${maxLen} (${ratio}x)`);
  console.log(`rent: buffer ${rentBuffer / LAMPORTS_PER_SOL} (refunded at deploy), programdata ${rentPd / LAMPORTS_PER_SOL}, program ${rentProgram / LAMPORTS_PER_SOL}`);
  const peak = Math.max(rentBuffer, rentPd) + rentProgram + 0.05 * LAMPORTS_PER_SOL;
  if (before < peak) throw new Error(`balance ${before / LAMPORTS_PER_SOL} SOL < needed ~${peak / LAMPORTS_PER_SOL} SOL`);

  // 1. buffer
  const buffer = Keypair.generate();
  await sendAndConfirmTransaction(
    conn,
    new Transaction().add(
      SystemProgram.createAccount({ fromPubkey: payer.publicKey, newAccountPubkey: buffer.publicKey, lamports: rentBuffer, space: bufferLen, programId: LOADER }),
      new TransactionInstruction({
        programId: LOADER,
        keys: [
          { pubkey: buffer.publicKey, isSigner: false, isWritable: true },
          { pubkey: payer.publicKey, isSigner: false, isWritable: false },
        ],
        data: u32(0), // InitializeBuffer
      }),
    ),
    [payer, buffer],
  );
  console.log(`buffer ${buffer.publicKey.toBase58()} created`);

  // 2. write chunks
  const offsets: number[] = [];
  for (let o = 0; o < elf.length; o += CHUNK) offsets.push(o);
  const writeIx = (o: number) =>
    new TransactionInstruction({
      programId: LOADER,
      keys: [
        { pubkey: buffer.publicKey, isSigner: false, isWritable: true },
        { pubkey: payer.publicKey, isSigner: true, isWritable: false },
      ],
      data: Buffer.concat([u32(1), u32(o), u64(BigInt(Math.min(CHUNK, elf.length - o))), elf.subarray(o, o + CHUNK)]), // Write { offset, bytes }
    });
  let done = 0;
  const queue = [...offsets];
  const worker = async () => {
    for (let o = queue.shift(); o !== undefined; o = queue.shift()) {
      for (let attempt = 1; ; attempt++) {
        try {
          await sendAndConfirmTransaction(conn, new Transaction().add(writeIx(o)), [payer], { commitment: "confirmed" });
          break;
        } catch (e) {
          if (attempt >= 5) throw e;
          await new Promise((r) => setTimeout(r, 1000 * attempt));
        }
      }
      if (++done % 50 === 0 || done === offsets.length) console.log(`  wrote ${done}/${offsets.length} chunks`);
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  // 3. verify the buffer holds exactly the ELF
  const buf = await conn.getAccountInfo(buffer.publicKey, "confirmed");
  if (!buf || !Buffer.from(buf.data.subarray(37)).equals(elf)) throw new Error("buffer contents do not match the program binary; not deploying");
  console.log("buffer verified byte for byte");

  // 4. program account + DeployWithMaxDataLen, one transaction (buffer closed if this fails)
  const sig = await sendAndConfirmTransaction(
    conn,
    new Transaction().add(
      SystemProgram.createAccount({ fromPubkey: payer.publicKey, newAccountPubkey: program.publicKey, lamports: rentProgram, space: 36, programId: LOADER }),
      new TransactionInstruction({
        programId: LOADER,
        keys: [
          { pubkey: payer.publicKey, isSigner: true, isWritable: true },
          { pubkey: programData, isSigner: false, isWritable: true },
          { pubkey: program.publicKey, isSigner: false, isWritable: true },
          { pubkey: buffer.publicKey, isSigner: false, isWritable: true },
          { pubkey: SYSVAR_RENT_PUBKEY, isSigner: false, isWritable: false },
          { pubkey: SYSVAR_CLOCK_PUBKEY, isSigner: false, isWritable: false },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
          { pubkey: payer.publicKey, isSigner: true, isWritable: false },
        ],
        data: Buffer.concat([u32(2), u64(BigInt(maxLen))]), // DeployWithMaxDataLen
      }),
    ),
    [payer, program],
  ).catch(async (e) => {
    await closeBuffer(conn, payer, buffer.publicKey).catch((c) => console.error("could not close buffer:", c.message));
    throw e;
  });
  console.log(`deployed: ${sig}`);

  // 5. verify on-chain
  const pd = await conn.getAccountInfo(programData, "confirmed");
  const prog = await conn.getAccountInfo(program.publicKey, "confirmed");
  if (!prog?.executable || !pd || !Buffer.from(pd.data.subarray(45, 45 + elf.length)).equals(elf)) throw new Error("post-deploy verification failed");
  const after = await conn.getBalance(payer.publicKey);
  console.log(`verified: program executable, programdata ${programData.toBase58()} (${pd.data.length} bytes) holds the binary`);
  console.log(`upgrade authority: ${payer.publicKey.toBase58()}`);
  console.log(`SOL spent: ${(before - after) / LAMPORTS_PER_SOL}  remaining: ${after / LAMPORTS_PER_SOL}`);
}

main().catch((e) => {
  console.error("DEPLOY FAILED:", e.message ?? e);
  process.exit(1);
});
