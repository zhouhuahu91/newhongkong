# 1. Report paid orders on the day the money came in

Date: 2026-12-03

## Status

Accepted

## Context

Customers sometimes order in the store for a later day and pay right away, usually with PIN (for example, paid on 03-12 for an order on 05-12). Staff move the order to 05-12 on the dashboard, which changes its `date`. Every report grouped orders by `date`, so the payment disappeared from 03-12 and that day's PIN total no longer matched the PIN terminal.

## Decision

- Orders get a `paidDate` field: the payment day. It is set when an order is marked paid (cash/pin buttons, in-store checkout, Stripe webhook) and cleared when it is marked unpaid. Staff can correct it in the order modal ("Betaald op"). Moving an order never touches it.
- A paid cash, card or online order counts **entirely** (revenue, VAT and payment) on its payment day (`reportDay` in the Ledger). In the Netherlands VAT on a prepayment is due when the payment is received, and each day's revenue stays equal to its cash + pin + online, so the kasboek stays balanced and matches the terminal.
- Op rekening orders keep their order day: marking an order op rekening does not mean money came in.
- Orders without `paidDate` (from before this change) fall back to `date`, so past reports don't change.
- Reports load orders both by `date` and by `paidDate`, merge them (`ordersOnDays`) and keep the ones whose report day is in the period.

## Consequences

- A prepaid order shows in the kitchen queue on its order day but doesn't count in that day's report.
- Refunds or cancellations of a prepaid order on a later day are not modeled: canceling removes the order from its payment day. Fix such cases by hand.
