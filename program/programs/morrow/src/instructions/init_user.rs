use anchor_lang::prelude::*;
use anchor_spl::token::Mint;

use crate::events::UserInitialized;
use crate::state::*;
use crate::velocity::read_settled_perp_pnl;

#[derive(Accounts)]
pub struct InitUser<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,

    #[account(
        init,
        payer = owner,
        space = 8 + UserConfig::INIT_SPACE,
        seeds = [USER_SEED, owner.key().as_ref()],
        bump,
    )]
    pub user_config: Account<'info, UserConfig>,

    /// Savings mint (dUSDT). Fixed for the life of the config.
    pub mint: Account<'info, Mint>,

    /// CHECK: the owner's Velocity `User` account (sub-account 0). Validated in
    /// `read_settled_perp_pnl`: owner program, PDA, size, discriminator, authority, sub-account id.
    pub velocity_user: UncheckedAccount<'info>,

    pub system_program: Program<'info, System>,
}

/// Mode A: the starting high-water mark is read from Velocity, so profit made before joining
/// MORROW is never counted.
pub fn init_user_handler(ctx: Context<InitUser>) -> Result<()> {
    let owner = ctx.accounts.owner.key();
    let pnl = read_settled_perp_pnl(&ctx.accounts.velocity_user.to_account_info(), &owner)?;

    let cfg = &mut ctx.accounts.user_config;
    cfg.owner = owner;
    cfg.mint = ctx.accounts.mint.key();
    cfg.high_water_mark = pnl;
    cfg.total_allocated = 0;
    cfg.vault_count = 0;
    cfg.splits = [Split::default(); MAX_SPLITS];
    cfg.bump = ctx.bumps.user_config;

    emit!(UserInitialized {
        owner,
        mint: cfg.mint,
        high_water_mark: pnl,
        ts: Clock::get()?.unix_timestamp,
    });
    Ok(())
}
