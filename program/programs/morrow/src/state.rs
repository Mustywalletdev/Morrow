use anchor_lang::prelude::*;

pub const MAX_SPLITS: usize = 8;
pub const MAX_NAME_LEN: usize = 32;
pub const BPS_DENOMINATOR: u64 = 10_000;

pub const USER_SEED: &[u8] = b"user";
pub const VAULT_SEED: &[u8] = b"vault";
pub const VAULT_TOKEN_SEED: &[u8] = b"vault_token";

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Default, PartialEq, Eq, Debug, InitSpace)]
pub struct Split {
    pub vault_id: u16,
    pub bps: u16,
    pub active: bool,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug)]
pub struct SplitInput {
    pub vault_id: u16,
    pub bps: u16,
}

/// PDA `["user", owner]`.
#[account]
#[derive(InitSpace)]
pub struct UserConfig {
    pub owner: Pubkey,
    /// Savings mint (dUSDT), fixed at init.
    pub mint: Pubkey,
    /// Cumulative realized net PnL already accounted for, in mint base units.
    pub high_water_mark: i64,
    /// Lifetime amount allocated from trading.
    pub total_allocated: u64,
    /// Next vault_id; increments on create_vault.
    pub vault_count: u16,
    pub splits: [Split; MAX_SPLITS],
    pub bump: u8,
}

impl UserConfig {
    pub fn active_splits(&self) -> impl Iterator<Item = &Split> {
        self.splits.iter().filter(|s| s.active)
    }
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum VaultPurpose {
    Child,
    Home,
    Retirement,
    Giving,
    Savings,
    Other,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum WithdrawalMode {
    Flexible,
    TimeLocked,
    Beneficiary,
}

/// PDA `["vault", owner, vault_id.to_le_bytes()]`.
/// `mode`, `beneficiary`, `unlock_ts` and `mint` are immutable: no instruction writes them after create_vault.
#[account]
#[derive(InitSpace)]
pub struct Vault {
    pub owner: Pubkey,
    pub vault_id: u16,
    #[max_len(MAX_NAME_LEN)]
    pub name: String,
    pub purpose: VaultPurpose,
    pub mode: WithdrawalMode,
    pub beneficiary: Option<Pubkey>,
    pub unlock_ts: i64,
    pub mint: Pubkey,
    /// PDA token account `["vault_token", vault]`, authority = this Vault PDA.
    pub token_account: Pubkey,
    pub total_from_trading: u64,
    pub total_deposited: u64,
    pub total_withdrawn: u64,
    pub contribution_count: u32,
    pub created_ts: i64,
    pub bump: u8,
}
