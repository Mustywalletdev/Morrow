import { PublicKey } from "@solana/web3.js";

const u16le = (n: number) => {
  const b = Buffer.alloc(2);
  b.writeUInt16LE(n);
  return b;
};

export const userConfigPda = (programId: PublicKey, owner: PublicKey) =>
  PublicKey.findProgramAddressSync([Buffer.from("user"), owner.toBuffer()], programId)[0];

export const vaultPda = (programId: PublicKey, owner: PublicKey, vaultId: number) =>
  PublicKey.findProgramAddressSync([Buffer.from("vault"), owner.toBuffer(), u16le(vaultId)], programId)[0];

export const vaultTokenPda = (programId: PublicKey, vault: PublicKey) =>
  PublicKey.findProgramAddressSync([Buffer.from("vault_token"), vault.toBuffer()], programId)[0];
