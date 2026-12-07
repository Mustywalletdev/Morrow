use anchor_lang::prelude::*;
use anchor_spl::token::{Mint, Token, TokenAccount};

use crate::errors::MorrowError;
use crate::events::VaultCreated;
use crate::state::*;

#[derive(Accounts)]
pub struct CreateVault<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,

    #[account(
        mut,
        seeds = [USER_SEED, owner.key().as_ref()],
        bump = user_config.bump,
        has_one = owner @ MorrowError::Unauthorized,
        has_one = mint @ MorrowError::MintMismatch,
    )]
    pub user_config: Account<'info, UserConfig>,

    #[account(
        init,
        payer = owner,
        space = 8 + Vault::INIT_SPACE,
        seeds = [VAULT_SEED, owner.key().as_ref(), &user_config.vault_count.to_le_bytes()],
        bump,
    )]
    pub vault: Account<'info, Vault>,

    #[account(
        init,
        payer = owner,
        seeds = [VAULT_TOKEN_SEED, vault.key().as_ref()],
        bump,
        token::mint = mint,
        token::authority = vault,
    )]
    pub vault_token_account: Account<'info, TokenAccount>,

    pub mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

pub fn validate_vault_config(
    name: &str,
    mode: WithdrawalMode,
    beneficiary: &Option<Pubkey>,
    unlock_ts: i64,
    now: i64,
) -> Result<()> {
    require!(
        !name.is_empty() && name.len() <= MAX_NAME_LEN,
        MorrowError::NameTooLong
    );
    match mode {
        WithdrawalMode::Flexible => {
            require!(beneficiary.is_none(), MorrowError::InvalidBeneficiaryConfig);
            require!(unlock_ts == 0, MorrowError::InvalidLockConfig);
        }
        WithdrawalMode::TimeLocked => {
            require!(beneficiary.is_none(), MorrowError::InvalidBeneficiaryConfig);
            require!(unlock_ts > now, MorrowError::UnlockInPast);
        }
        WithdrawalMode::Beneficiary => {
            match beneficiary {
                Some(b) => require!(*b != Pubkey::default(), MorrowError::InvalidBeneficiaryConfig),
                None => return err!(MorrowError::InvalidBeneficiaryConfig),
            }
            require!(unlock_ts > now, MorrowError::UnlockInPast);
        }
    }
    Ok(())
}

pub fn create_vault_handler(
    ctx: Context<CreateVault>,
    name: String,
    purpose: VaultPurpose,
    mode: WithdrawalMode,
    beneficiary: Option<Pubkey>,
    unlock_ts: i64,
) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    validate_vault_config(&name, mode, &beneficiary, unlock_ts, now)?;

    let cfg = &mut ctx.accounts.user_config;
    let vault_id = cfg.vault_count;
    cfg.vault_count = vault_id.checked_add(1).ok_or(MorrowError::MathOverflow)?;

    let vault = &mut ctx.accounts.vault;
    vault.owner = cfg.owner;
    vault.vault_id = vault_id;
    vault.name = name;
    vault.purpose = purpose;
    vault.mode = mode;
    vault.beneficiary = beneficiary;
    vault.unlock_ts = unlock_ts;
    vault.mint = cfg.mint;
    vault.token_account = ctx.accounts.vault_token_account.key();
    vault.total_from_trading = 0;
    vault.total_deposited = 0;
    vault.total_withdrawn = 0;
    vault.contribution_count = 0;
    vault.created_ts = now;
    vault.bump = ctx.bumps.vault;

    emit!(VaultCreated {
        owner: vault.owner,
        vault: vault.key(),
        vault_id,
        name: vault.name.clone(),
        purpose,
        mode,
        beneficiary,
        unlock_ts,
        ts: now,
    });
    Ok(())
}
