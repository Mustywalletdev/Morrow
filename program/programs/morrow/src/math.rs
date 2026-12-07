//! Pure allocation maths. Mirrored exactly by `app/src/lib/allocation` and checked against the
//! same fixtures (`program/tests/fixtures/allocation.json`).

use crate::errors::MorrowError;
use crate::state::BPS_DENOMINATOR;

#[derive(Debug, PartialEq, Eq)]
pub struct AllocationPlan {
    pub eligible: u64,
    /// One amount per active split, in split order.
    pub amounts: Vec<u64>,
    pub total: u64,
    pub capped: bool,
}

/// `eligible = max(0, pnl - hwm)`; `amount_i = floor(eligible * bps_i / 10_000)`;
/// if `sum > max_total`, every amount becomes `floor(amount_i * max_total / sum)`.
pub fn plan_allocation(
    cumulative_pnl: i64,
    high_water_mark: i64,
    bps: &[u16],
    max_total: u64,
) -> Result<AllocationPlan, MorrowError> {
    let diff = (cumulative_pnl as i128)
        .checked_sub(high_water_mark as i128)
        .ok_or(MorrowError::MathOverflow)?;
    let eligible: u128 = if diff > 0 { diff as u128 } else { 0 };

    let mut amounts: Vec<u128> = Vec::with_capacity(bps.len());
    let mut sum: u128 = 0;
    for b in bps {
        let a = eligible
            .checked_mul(*b as u128)
            .ok_or(MorrowError::MathOverflow)?
            / BPS_DENOMINATOR as u128;
        sum = sum.checked_add(a).ok_or(MorrowError::MathOverflow)?;
        amounts.push(a);
    }

    let max_total = max_total as u128;
    let capped = sum > max_total;
    if capped {
        let mut scaled_sum: u128 = 0;
        for a in amounts.iter_mut() {
            *a = a.checked_mul(max_total).ok_or(MorrowError::MathOverflow)? / sum;
            scaled_sum = scaled_sum.checked_add(*a).ok_or(MorrowError::MathOverflow)?;
        }
        sum = scaled_sum;
    }

    let to_u64 = |v: u128| u64::try_from(v).map_err(|_| MorrowError::MathOverflow);
    Ok(AllocationPlan {
        eligible: to_u64(eligible)?,
        amounts: amounts.into_iter().map(to_u64).collect::<Result<_, _>>()?,
        total: to_u64(sum)?,
        capped,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn win_splits_10_10_5() {
        let p = plan_allocation(1_000_000_000, 0, &[1000, 1000, 500], u64::MAX).unwrap();
        assert_eq!(p.amounts, vec![100_000_000, 100_000_000, 50_000_000]);
        assert_eq!(p.total, 250_000_000);
        assert!(!p.capped);
    }

    #[test]
    fn below_hwm_is_zero() {
        let p = plan_allocation(-5, 10, &[1000], u64::MAX).unwrap();
        assert_eq!(p.eligible, 0);
        assert_eq!(p.total, 0);
    }

    #[test]
    fn cap_scales_down() {
        let p = plan_allocation(1000, 0, &[1000, 1000, 500], 100).unwrap();
        assert_eq!(p.amounts, vec![40, 40, 20]);
        assert_eq!(p.total, 100);
        assert!(p.capped);
    }

    #[test]
    fn rounding_never_creates_value() {
        let p = plan_allocation(9, 0, &[1000, 1000, 500], u64::MAX).unwrap();
        assert_eq!(p.amounts, vec![0, 0, 0]);
        let p = plan_allocation(19, 0, &[1000, 1000, 500], 1).unwrap();
        assert_eq!(p.amounts, vec![0, 0, 0]);
        assert_eq!(p.total, 0);
    }

    #[test]
    fn extremes_do_not_overflow() {
        // i64::MAX - i64::MIN == u64::MAX: the widest possible gap still fits.
        let p = plan_allocation(i64::MAX, i64::MIN, &[10_000, 10_000], u64::MAX).unwrap();
        assert_eq!(p.eligible, u64::MAX);
        assert_eq!(p.total, u64::MAX - 1); // 2 * floor(u64::MAX / 2), capped to max_total
        assert!(p.capped);
        let p = plan_allocation(i64::MAX, 0, &[10_000], u64::MAX).unwrap();
        assert_eq!(p.total, i64::MAX as u64);
    }
}
