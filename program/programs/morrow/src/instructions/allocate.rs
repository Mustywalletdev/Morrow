use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, TransferChecked};

use super::common::load_owned_vault;
use crate::errors::MorrowError;
use crate::events::{Allocated, AllocationSummary};
use crate::math::plan_allocation;
use crate::state::*;
use crate::velocity::read_settled_perp_pnl;

#[derive(Accounts)]
pub struct Allocate<'info> {
    pub owner: Signer<'info>,

    #[account(
        mut,
        seeds = [USER_SEED, owner.key().as_ref()],
        bump = user_config.bump,
        has_one = owner @ MorrowError::Unauthorized,
        has_one = mint @ MorrowError::MintMismatch,
    )]
    pub user_config: Account<'info, UserConfig>,

    pub mint: Account<'info, Mint>,

    /// Funds come from the owner's own token account. In the same transaction, Velocity's
    /// settle + withdraw instructions run first and put the funds here.
    #[account(
        mut,
        token::mint = mint,
        token::authority = owner,
    )]
    pub owner_token_account: Account<'info, TokenAccount>,

    /// CHECK: the owner's Velocity `User` account (sub-account 0). Validated in
    /// `read_settled_perp_pnl`: owner program, PDA, size, discriminator, authority, sub-account id.
    pub velocity_user: UncheckedAccount<'info>,

    pub token_program: Program<'info, Token>,
    // remaining_accounts: for each active split, in split order: [vault (mut), vault token account (mut)].
}

pub fn allocate_handler<'info>(
    ctx: Context<'_, '_, 'info, 'info, Allocate<'info>>,
    max_total: u64,
) -> Result<()> {
    let owner = ctx.accounts.owner.key();
    let pnl = read_settled_perp_pnl(&ctx.accounts.velocity_user.to_account_info(), &owner)?;
    let now = Clock::get()?.unix_timestamp;

    let active: Vec<Split> = ctx.accounts.user_config.active_splits().copied().collect();
    let bps: Vec<u16> = active.iter().map(|s| s.bps).collect();
    let plan = plan_allocation(pnl, ctx.accounts.user_config.high_water_mark, &bps, max_total)?;
    require!(
        plan.eligible > 0 && plan.total > 0,
        MorrowError::NothingToAllocate
    );
    require!(
        ctx.remaining_accounts.len() == active.len() * 2,
        MorrowError::VaultAccountMismatch
    );

    let mint_key = ctx.accounts.mint.key();
    let decimals = ctx.accounts.mint.decimals;

    for (i, split) in active.iter().enumerate() {
        let vault_info = &ctx.remaining_accounts[2 * i];
        let vault_token_info = &ctx.remaining_accounts[2 * i + 1];
        let mut vault = load_owned_vault(
            vault_info,
            &owner,
            split.vault_id,
            MorrowError::VaultAccountMismatch,
        )?;
        require_keys_eq!(vault.mint, mint_key, MorrowError::MintMismatch);
        require_keys_eq!(
            vault.token_account,
            vault_token_info.key(),
            MorrowError::VaultAccountMismatch
        );

        let amount = plan.amounts[i];
        if amount == 0 {
            continue;
        }

        token::transfer_checked(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                TransferChecked {
                    from: ctx.accounts.owner_token_account.to_account_info(),
                    mint: ctx.accounts.mint.to_account_info(),
                    to: vault_token_info.clone(),
                    authority: ctx.accounts.owner.to_account_info(),
                },
            ),
            amount,
            decimals,
        )?;

        vault.total_from_trading = vault
            .total_from_trading
            .checked_add(amount)
            .ok_or(MorrowError::MathOverflow)?;
        vault.contribution_count = vault
            .contribution_count
            .checked_add(1)
            .ok_or(MorrowError::MathOverflow)?;
        vault.exit(&crate::ID)?;

        emit!(Allocated {
            owner,
            vault: vault_info.key(),
            amount,
            cumulative_pnl: pnl,
            new_hwm: pnl,
            ts: now,
        });
    }

    // Documented choice: if the cap cut the allocation, the uncaptured part is not carried forward.
    let cfg = &mut ctx.accounts.user_config;
    cfg.high_water_mark = pnl;
    cfg.total_allocated = cfg
        .total_allocated
        .checked_add(plan.total)
        .ok_or(MorrowError::MathOverflow)?;

    emit!(AllocationSummary {
        owner,
        eligible: plan.eligible,
        total: plan.total,
        capped: plan.capped,
        ts: now,
    });
    Ok(())
}
