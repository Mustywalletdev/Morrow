use anchor_lang::prelude::*;

use crate::errors::MorrowError;
use crate::state::{Vault, VAULT_SEED};

/// Loads a `Vault` passed in `remaining_accounts` and proves it is `owner`'s vault `vault_id`:
/// owned by this program with the Vault discriminator (`Account::try_from`), matching owner and
/// id fields, and sitting at the canonical PDA `["vault", owner, vault_id]`.
pub fn load_owned_vault<'info>(
    info: &'info AccountInfo<'info>,
    owner: &Pubkey,
    vault_id: u16,
    err: MorrowError,
) -> Result<Account<'info, Vault>> {
    let vault = Account::<Vault>::try_from(info).map_err(|_| Error::from(err))?;
    if vault.owner != *owner || vault.vault_id != vault_id {
        return Err(err.into());
    }
    let expected = Pubkey::create_program_address(
        &[VAULT_SEED, owner.as_ref(), &vault_id.to_le_bytes(), &[vault.bump]],
        &crate::ID,
    )
    .map_err(|_| Error::from(err))?;
    if expected != info.key() {
        return Err(err.into());
    }
    Ok(vault)
}
