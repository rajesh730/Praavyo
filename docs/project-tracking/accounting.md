# Project costs and renewals

Created 2026-12-21. This ledger covers Praavyo's operating costs. No invoices, provider billing accounts, current prices, revenue, or approved budgets were supplied or inspected. Unknown amounts remain unknown; do not treat them as zero.

## Cost register

These categories come from the [environment guide](../setup/environment.md) and repository deployment notes. Their presence in code does not prove an active paid subscription.

| Cost area | Recorded service/category | Amount / currency / period | Renewal / payer | Evidence status |
| --- | --- | --- | --- | --- |
| Application hosting | Vercel | Unknown | Unknown | Repository configuration only |
| Database and backups | MongoDB hosting/backup plan | Unknown | Unknown | Billing and backup settings unverified |
| Domain | Public brand domain `praavyo.com` | Unknown | Unknown | Registrar and renewal unverified |
| Media | R2-compatible storage | Unknown | Unknown | Optional configuration; usage/billing unverified |
| Email | SMTP or Resend transport | Unknown | Unknown | Active provider and billing unverified |
| Realtime / rate limiting | Upstash Redis configuration | Unknown | Unknown | Optional configuration; plan unverified |
| Translation | Anthropic API configuration | Unknown | Unknown | Optional configuration; usage unverified |
| Other | Future tooling, support, or recovery costs | Unknown | Unknown | Add only with actual evidence |

## Record an actual cost

Record the service, business purpose, fixed/usage basis, amount, currency, billing period, tax if relevant, payer/owner, renewal/cancellation date, and invoice reference. Store private invoices and payment details under ignored `docs/private/`; keep only a non-sensitive summary here.

Compare totals only after currencies, periods, and included costs are known. Keep one-time setup costs separate from recurring costs. Record measured usage and any spending limit; do not invent current provider pricing or school revenue.

Pricing, school subscription terms, and business targets require an owner decision and source evidence. This document does not add a fee-management or accounting feature to the application. Engineering findings and verification belong in [audit-log.md](audit-log.md).

Relate each actual service cost to the [integration register](integrations.md) and S-06 in [project status](project-status.md). Business unknowns remain G-06 in [backlog](risks-and-backlog.md) until evidenced; do not treat a configured adapter as an active paid account.
