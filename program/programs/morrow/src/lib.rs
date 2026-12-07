//! MORROW: purpose vaults funded from realized perp profit.
//!
//! Mode A: `init_user` and `allocate` read realized net PnL (`settled_perp_pnl`) directly from
//! the owner's Velocity `User` account; no PnL figure is ever taken from an argument.

use anchor_lang::prelude::*;

pub mod errors;
pub mod events;
pub mod instructions;
pub mod math;
pub mod state;
pub mod velocity;

use instructions::*;
use state::{SplitInput, VaultPurpose, WithdrawalMode};

declare_id!("3UHkafTWffRtaaw9DgYbo21veA2ZC4ooiazBVyFFWVGv");

#[program]
pub mod morrow {
    use super::*;

    /// Creates `UserConfig`; the high-water mark starts at the owner's current Velocity PnL.
    pub fn init_user(ctx: Context<InitUser>) -> Result<()> {
        init_user::init_user_handler(ctx)
    }

    pub fn create_vault(
        ctx: Context<CreateVault>,
        name: String,
        purpose: VaultPurpose,
        mode: WithdrawalMode,
        beneficiary: Option<Pubkey>,
        unlock_ts: i64,
    ) -> Result<()> {
        create_vault::create_vault_handler(ctx, name, purpose, mode, beneficiary, unlock_ts)
    }

    /// remaining_accounts: one Vault per split, in order.
    pub fn set_splits<'info>(
        ctx: Context<'_, '_, 'info, 'info, SetSplits<'info>>,
        splits: Vec<SplitInput>,
    ) -> Result<()> {
        set_splits::set_splits_handler(ctx, splits)
    }

    /// remaining_accounts: [vault, vault_token_account] per active split, in split order.
    pub fn allocate<'info>(
        ctx: Context<'_, '_, 'info, 'info, Allocate<'info>>,
        max_total: u64,
    ) -> Result<()> {
        allocate::allocate_handler(ctx, max_total)
    }

    pub fn deposit(ctx: Context<Deposit>, amount: u64) -> Result<()> {
        deposit::deposit_handler(ctx, amount)
    }

    pub fn withdraw(ctx: Context<Withdraw>, amount: u64) -> Result<()> {
        withdraw::withdraw_handler(ctx, amount)
    }
}
