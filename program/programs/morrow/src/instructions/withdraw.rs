use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, TransferChecked};

use crate::errors::MorrowError;
use crate::events::Withdrawn;
use crate::state::*;

/// The only route out of a vault. No admin path, no upgrade-authority path.
#[derive(Accounts)]
pub struct Withdraw<'info> {
    pub signer: Signer<'info>,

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

    /// Must be a token account of the vault's mint owned by the authorised signer.
    #[account(
        mut,
        constraint = destination.owner == signer.key() @ MorrowError::InvalidDestination,
        constraint = destination.mint == mint.key() @ MorrowError::MintMismatch,
    )]
    pub destination: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
}

/// | Mode        | Who              | When              |
/// |-------------|------------------|-------------------|
/// | Flexible    | owner            | any time          |
/// | TimeLocked  | owner            | now >= unlock_ts  |
/// | Beneficiary | beneficiary only | now >= unlock_ts  |
pub fn check_withdraw_allowed(vault: &Vault, signer: &Pubkey, now: i64) -> Result<()> {
    match vault.mode {
        WithdrawalMode::Flexible => {
            require_keys_eq!(*signer, vault.owner, MorrowError::Unauthorized);
        }
        WithdrawalMode::TimeLocked => {
            require_keys_eq!(*signer, vault.owner, MorrowError::Unauthorized);
            require!(now >= vault.unlock_ts, MorrowError::VaultLocked);
        }
        WithdrawalMode::Beneficiary => {
            let beneficiary = vault
                .beneficiary
                .ok_or(MorrowError::InvalidBeneficiaryConfig)?;
            require_keys_eq!(*signer, beneficiary, MorrowError::Unauthorized);
            require!(now >= vault.unlock_ts, MorrowError::VaultLocked);
        }
    }
    Ok(())
}

pub fn withdraw_handler(ctx: Context<Withdraw>, amount: u64) -> Result<()> {
    require!(amount > 0, MorrowError::ZeroAmount);
    let now = Clock::get()?.unix_timestamp;
    check_withdraw_allowed(&ctx.accounts.vault, &ctx.accounts.signer.key(), now)?;
    require!(
        ctx.accounts.vault_token_account.amount >= amount,
        MorrowError::InsufficientVaultBalance
    );

    let vault = &ctx.accounts.vault;
    let vault_id_bytes = vault.vault_id.to_le_bytes();
    let seeds: &[&[u8]] = &[
        VAULT_SEED,
        vault.owner.as_ref(),
        &vault_id_bytes,
        &[vault.bump],
    ];

    token::transfer_checked(
        CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            TransferChecked {
                from: ctx.accounts.vault_token_account.to_account_info(),
                mint: ctx.accounts.mint.to_account_info(),
                to: ctx.accounts.destination.to_account_info(),
                authority: ctx.accounts.vault.to_account_info(),
            },
            &[seeds],
        ),
        amount,
        ctx.accounts.mint.decimals,
    )?;

    let vault = &mut ctx.accounts.vault;
    vault.total_withdrawn = vault
        .total_withdrawn
        .checked_add(amount)
        .ok_or(MorrowError::MathOverflow)?;

    emit!(Withdrawn {
        vault: vault.key(),
        signer: ctx.accounts.signer.key(),
        destination: ctx.accounts.destination.key(),
        amount,
        ts: now,
    });
    Ok(())
}
