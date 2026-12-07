use anchor_lang::prelude::*;

#[error_code]
pub enum MorrowError {
    #[msg("Vault name is empty or longer than 32 bytes")]
    NameTooLong,
    #[msg("Beneficiary must be set if and only if the vault mode is Beneficiary")]
    InvalidBeneficiaryConfig,
    #[msg("Unlock time must be in the future")]
    UnlockInPast,
    #[msg("Splits add up to more than 100%")]
    SplitsExceed100Percent,
    #[msg("Too many splits")]
    TooManySplits,
    #[msg("The same vault appears twice in the splits")]
    DuplicateSplit,
    #[msg("Vault does not exist for this owner")]
    UnknownVault,
    #[msg("Token mint does not match the savings mint")]
    MintMismatch,
    #[msg("No realized profit above the high-water mark to allocate")]
    NothingToAllocate,
    #[msg("Vault is locked")]
    VaultLocked,
    #[msg("Signer is not allowed to do this")]
    Unauthorized,
    #[msg("Destination token account must belong to the signer")]
    InvalidDestination,
    #[msg("Vault balance is too low")]
    InsufficientVaultBalance,
    #[msg("Arithmetic overflow")]
    MathOverflow,
    #[msg("Vault account does not match the expected PDA, owner or mint")]
    VaultAccountMismatch,
    #[msg("Flexible vaults must have unlock_ts = 0")]
    InvalidLockConfig,
    #[msg("Amount must be greater than zero")]
    ZeroAmount,
    #[msg("Velocity user account is not valid for this owner")]
    InvalidVelocityAccount,
}
