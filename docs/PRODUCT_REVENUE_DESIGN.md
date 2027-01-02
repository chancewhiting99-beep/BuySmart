# BUY SMART product and revenue design

> **Superseded document — do not use this file to define the current product.**
>
> This document describes an earlier reseller sourcing, buy-decision and inventory product, including a proposed Stripe pricing model. That direction is obsolete. BUY SMART is now an **ecommerce marketing operations workspace for independent ecommerce and digital-product businesses**. The old product description and Stripe references below are retained only in Git history; they are not current product requirements, feature claims, pricing or billing instructions.

## Current source of truth

Use the repository [README](../README.md) for the current product definition, implemented capabilities, limitations, architecture and release status.

The intended workflow is:

**Offer → campaign assets → customer follow-up → measurement → contribution review → next campaign.**

Current documented capabilities include:

- Campaign Studio for offer planning, readiness checks and server-generated campaign-kit drafts.
- Margin-Safe Promotion Planner using owner-entered costs and contribution targets.
- Private campaign library.
- Growth Scorecard with manually entered campaign metrics; it is not live store attribution.
- CRM & Leads with private contacts, follow-up dates and an owner-only inquiry inbox.
- Buyer market insights with explicit evidence-basis labels and unknowns.

Email/SMS drafts are not sent. Social posts are not published. Commerce-store synchronization, behavior-triggered journeys and live attribution are not active unless separately implemented, authorized and verified. Generated materials require owner review and do not guarantee sales, revenue or profit.

## Revenue model and pricing status

The current commercial hypothesis is a paid subscription for a repeatable ecommerce campaign-planning and contribution-review workflow. The README documents **Pro at $19 USD/month as proposed and subject to final owner approval**.

A separate three-tier billing proposal has been developed in an open draft pull request. Starter, Pro and Advanced prices, quotas, feature entitlements and related inventory/research functionality must not be treated as approved or live. Confirm the actual product scope and feature boundaries before accepting any tier or price.

**Paddle is the selected payment provider.** A code implementation, passing CI run, database migration staged in Git, or checkout UI does not prove that Paddle Live products/prices, credentials, domain approval, webhook delivery, production deployment or customer checkout are configured. Do not advertise checkout as open or claim a customer payment until the provider confirms it and the corresponding entitlement is reconciled.

## Release and financial integrity

- Keep live checkout disabled until the owner has approved the exact offer, price, legal terms and release.
- Review migrations and production schema dependencies before applying any migration.
- Keep provider secrets in backend secret storage; never commit them or put them in frontend variables.
- Verify signed provider webhooks and server-side entitlements; the UI is not an authorization boundary.
- Test checkout and subscription lifecycle behavior in a controlled non-live environment before a live release.
- Do not initiate paid advertising, paid AI usage or new recurring vendor costs without a separate explicit budget approval.
- Count revenue only after a real successful customer payment is confirmed by Paddle. Reconcile refunds, processing fees and attributable operating costs before describing profit.

## Historical note

The reseller/inventory product design and its proposed Stripe pricing are historical context only. They must not be copied into current BUY SMART pages, onboarding, product navigation, billing configuration or sales materials. For the current feature roadmap and first-customer validation plan, consult the active growth and first-dollar documents on their current feature branches and review their status before treating them as merged or released.
