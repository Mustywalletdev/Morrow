//! Mode A: read realized net PnL straight from the owner's Velocity `User` account.
//!
//! Velocity (a Drift v2 fork) stores `User` as a zero-copy `#[repr(C)]` account of 4,496 bytes
//! (incl. the 8-byte discriminator). `settled_perp_pnl: i64` (QUOTE_PRECISION = dUSDT base units)
//! sits at byte 4416. Offsets were derived from `@velocity-exchange/sdk@0.27.0` (`decode/user.js`,
//! `memcmp.js`) and verified against live devnet accounts; see docs/VELOCITY_SDK_NOTES.md.
//! Any layout change makes the size or discriminator check fail, so the read fails closed.

use anchor_lang::prelude::*;

use crate::errors::MorrowError;

pub mod velocity_program {
    use anchor_lang::prelude::*;
    // Same program ID on devnet and mainnet-beta. A plain constant, not `declare_id!`: the IDL
    // builder takes its `address` from the last `declare_id!` it sees.
    pub const ID: Pubkey = pubkey!("vELoC1audYbSYVRXn1vPaV8Axoa9oU6BYmNGZZBDZ1P");
}

pub const USER_ACCOUNT_LEN: usize = 4496;
pub const USER_DISCRIMINATOR: [u8; 8] = [159, 117, 95, 227, 239, 151, 58, 236];
pub const AUTHORITY_OFFSET: usize = 8;
pub const SETTLED_PERP_PNL_OFFSET: usize = 4416;
pub const SUB_ACCOUNT_ID_OFFSET: usize = 4466;
/// MORROW only reads the owner's main Velocity sub-account.
pub const SUB_ACCOUNT_ID: u16 = 0;

/// Validates that `account` is `owner`'s Velocity sub-account 0 and returns its `settled_perp_pnl`.
pub fn read_settled_perp_pnl(account: &AccountInfo, owner: &Pubkey) -> Result<i64> {
    require_keys_eq!(
        *account.owner,
        velocity_program::ID,
        MorrowError::InvalidVelocityAccount
    );
    let (expected, _) = Pubkey::find_program_address(
        &[b"user", owner.as_ref(), &SUB_ACCOUNT_ID.to_le_bytes()],
        &velocity_program::ID,
    );
    require_keys_eq!(*account.key, expected, MorrowError::InvalidVelocityAccount);

    let data = account.try_borrow_data()?;
    require!(
        data.len() == USER_ACCOUNT_LEN && data[..8] == USER_DISCRIMINATOR,
        MorrowError::InvalidVelocityAccount
    );
    let authority = Pubkey::new_from_array(
        data[AUTHORITY_OFFSET..AUTHORITY_OFFSET + 32]
            .try_into()
            .map_err(|_| MorrowError::InvalidVelocityAccount)?,
    );
    require_keys_eq!(authority, *owner, MorrowError::InvalidVelocityAccount);
    let sub_account_id = u16::from_le_bytes([
        data[SUB_ACCOUNT_ID_OFFSET],
        data[SUB_ACCOUNT_ID_OFFSET + 1],
    ]);
    require!(
        sub_account_id == SUB_ACCOUNT_ID,
        MorrowError::InvalidVelocityAccount
    );
    let pnl = i64::from_le_bytes(
        data[SETTLED_PERP_PNL_OFFSET..SETTLED_PERP_PNL_OFFSET + 8]
            .try_into()
            .map_err(|_| MorrowError::InvalidVelocityAccount)?,
    );
    Ok(pnl)
}
