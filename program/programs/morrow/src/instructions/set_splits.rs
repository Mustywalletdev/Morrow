use anchor_lang::prelude::*;

use super::common::load_owned_vault;
use crate::errors::MorrowError;
use crate::events::SplitsUpdated;
use crate::state::*;

#[derive(Accounts)]
pub struct SetSplits<'info> {
    pub owner: Signer<'info>,

    #[account(
        mut,
        seeds = [USER_SEED, owner.key().as_ref()],
        bump = user_config.bump,
        has_one = owner @ MorrowError::Unauthorized,
    )]
    pub user_config: Account<'info, UserConfig>,
    // remaining_accounts: one Vault per split, in the same order as `splits`.
}

pub fn set_splits_handler<'info>(
    ctx: Context<'_, '_, 'info, 'info, SetSplits<'info>>,
    splits: Vec<SplitInput>,
) -> Result<()> {
    require!(splits.len() <= MAX_SPLITS, MorrowError::TooManySplits);
    require!(
        ctx.remaining_accounts.len() == splits.len(),
        MorrowError::UnknownVault
    );

    let owner = ctx.accounts.owner.key();
    let mut total_bps: u64 = 0;
    let mut new_splits = [Split::default(); MAX_SPLITS];

    for (i, s) in splits.iter().enumerate() {
        require!(
            !splits[..i].iter().any(|p| p.vault_id == s.vault_id),
            MorrowError::DuplicateSplit
        );
        require!(
            s.vault_id < ctx.accounts.user_config.vault_count,
            MorrowError::UnknownVault
        );
        load_owned_vault(
            &ctx.remaining_accounts[i],
            &owner,
            s.vault_id,
            MorrowError::UnknownVault,
        )?;
        total_bps = total_bps
            .checked_add(s.bps as u64)
            .ok_or(MorrowError::MathOverflow)?;
        new_splits[i] = Split {
            vault_id: s.vault_id,
            bps: s.bps,
            active: true,
        };
    }
    require!(
        total_bps <= BPS_DENOMINATOR,
        MorrowError::SplitsExceed100Percent
    );

    ctx.accounts.user_config.splits = new_splits;

    emit!(SplitsUpdated {
        owner,
        splits,
        total_bps: total_bps as u16,
        ts: Clock::get()?.unix_timestamp,
    });
    Ok(())
}
