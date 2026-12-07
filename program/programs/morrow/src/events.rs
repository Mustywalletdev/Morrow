use anchor_lang::prelude::*;

use crate::state::{SplitInput, VaultPurpose, WithdrawalMode};

#[event]
pub struct UserInitialized {
    pub owner: Pubkey,
    pub mint: Pubkey,
    pub high_water_mark: i64,
    pub ts: i64,
}

#[event]
pub struct VaultCreated {
    pub owner: Pubkey,
    pub vault: Pubkey,
    pub vault_id: u16,
    pub name: String,
    pub purpose: VaultPurpose,
    pub mode: WithdrawalMode,
    pub beneficiary: Option<Pubkey>,
    pub unlock_ts: i64,
    pub ts: i64,
}

#[event]
pub struct SplitsUpdated {
    pub owner: Pubkey,
    pub splits: Vec<SplitInput>,
    pub total_bps: u16,
    pub ts: i64,
}

#[event]
pub struct Allocated {
    pub owner: Pubkey,
    pub vault: Pubkey,
    pub amount: u64,
    pub cumulative_pnl: i64,
    pub new_hwm: i64,
    pub ts: i64,
}

#[event]
pub struct AllocationSummary {
    pub owner: Pubkey,
    pub eligible: u64,
    pub total: u64,
    pub capped: bool,
    pub ts: i64,
}

#[event]
pub struct Deposited {
    pub vault: Pubkey,
    pub depositor: Pubkey,
    pub amount: u64,
    pub ts: i64,
}

#[event]
pub struct Withdrawn {
    pub vault: Pubkey,
    pub signer: Pubkey,
    pub destination: Pubkey,
    pub amount: u64,
    pub ts: i64,
}
