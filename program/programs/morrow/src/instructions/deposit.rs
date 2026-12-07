use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, TransferChecked};

use crate::errors::MorrowError;
use crate::events::Deposited;
use crate::state::*;

/// Anyone can deposit into any vault (e.g. a grandparent gifting to Maya's vault).
#[derive(Accounts)]
pub struct Deposit<'info> {
    pub depositor: Signer<'info>,

    #[account(
        mut,
        seeds = [VAULT_SEED, vault.owner.as_ref(), &vault.vault_id.to_le_bytes()],
        bump = vault.bump,
        has_one = mint @ MorrowError::MintMismatch,
    )]
    pub vault: Account<'info, Vault>,

    #[account(
        mut,
        address = vault.token_account @ MorrowError::VaultAccountMismatch,
    )]
    pub vault_token_account: Account<'info, TokenAccount>,

    pub mint: Account<'info, Mint>,

    #[account(
        mut,
        token::mint = mint,
        token::authority = depositor,
    )]
    pub depositor_token_account: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
}

pub fn deposit_handler(ctx: Context<Deposit>, amount: u64) -> Result<()> {
    require!(amount > 0, MorrowError::ZeroAmount);

    token::transfer_checked(
        CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            TransferChecked {
                from: ctx.accounts.depositor_token_account.to_account_info(),
                mint: ctx.accounts.mint.to_account_info(),
                to: ctx.accounts.vault_token_account.to_account_info(),
                authority: ctx.accounts.depositor.to_account_info(),
            },
        ),
        amount,
        ctx.accounts.mint.decimals,
    )?;

    let vault = &mut ctx.accounts.vault;
    vault.total_deposited = vault
        .total_deposited
        .checked_add(amount)
        .ok_or(MorrowError::MathOverflow)?;
    vault.contribution_count = vault
        .contribution_count
        .checked_add(1)
        .ok_or(MorrowError::MathOverflow)?;

    emit!(Deposited {
        vault: vault.key(),
        depositor: ctx.accounts.depositor.key(),
        amount,
        ts: Clock::get()?.unix_timestamp,
    });
    Ok(())
}
