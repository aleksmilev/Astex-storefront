<style>
    /* Astex admin theme: tabular numbers in tables, 6px brand radius. */
    .fi-ta-table td, .fi-ta-table th { font-variant-numeric: tabular-nums; }
    .fi-btn, .fi-input-wrp, .fi-section, .fi-ta-ctn, .fi-dropdown-panel, .fi-modal-window { border-radius: 6px; }
    .astex-welcome { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem; }
    .astex-welcome-title { font-size: 1.25rem; font-weight: 700; }
    .astex-welcome-links { display: flex; flex-wrap: wrap; gap: .5rem; }
    .astex-login-back { margin-top: 1rem; text-align: center; font-size: .875rem; }
    .astex-login-back a { color: var(--primary-600, #5038c4); text-decoration: underline; }
    .astex-login-notice { margin-bottom: 1rem; padding: .75rem 1rem; border-radius: 6px; font-size: .875rem; background: #fef3c7; color: #78350f; }
    .astex-audit-changes { display: grid; gap: .5rem; font-size: .875rem; }
    .astex-audit-changes table { width: 100%; border-collapse: collapse; }
    .astex-audit-changes th, .astex-audit-changes td { text-align: left; padding: .375rem .5rem; border-bottom: 1px solid rgba(128,128,128,.25); vertical-align: top; word-break: break-word; }
    .astex-muted { opacity: .7; font-size: .875rem; margin-top: .25rem; }
    .astex-account-logout { margin-top: 1rem; }
    .astex-account-form { display: grid; gap: 1rem; max-width: 32rem; }
    .astex-thumb { width: 4rem; height: 4rem; display: grid; place-items: center; border-radius: 6px; background: rgba(128,128,128,.12); overflow: hidden; font-size: .6875rem; text-align: center; opacity: .9; }
    .astex-thumb img { width: 100%; height: 100%; object-fit: contain; }
    .astex-info-preview { padding: .75rem 1rem; border: 1px solid rgba(128,128,128,.25); border-radius: 6px; font-size: .875rem; overflow-x: auto; }
    .astex-info-preview p, .astex-info-preview ul, .astex-info-preview ol, .astex-info-preview table { margin: 0 0 .5rem; }
    .astex-info-preview ul { list-style: disc; padding-left: 1.25rem; }
    .astex-info-preview ol { list-style: decimal; padding-left: 1.25rem; }
    .astex-info-preview th, .astex-info-preview td { border: 1px solid rgba(128,128,128,.3); padding: .25rem .5rem; text-align: left; }
    .astex-subheading { margin-top: .5rem; font-weight: 600; }
    .astex-home-row { display: flex; align-items: center; gap: .75rem; }
    .astex-price s { opacity: .6; margin-left: .25rem; font-size: .875rem; }
    .astex-price small { opacity: .7; }
    .astex-chips { display: flex; flex-wrap: wrap; gap: .25rem; }
    .astex-price-line { display: flex; flex-wrap: wrap; align-items: baseline; gap: .75rem; }
    .astex-price-line s { opacity: .6; }
    .astex-tiers { border-collapse: collapse; font-size: .875rem; }
    .astex-tiers th, .astex-tiers td { text-align: left; padding: .25rem 1rem .25rem 0; font-variant-numeric: tabular-nums; }
    .astex-link { color: var(--primary-500); text-decoration: underline; }
    .astex-muted { opacity: .7; }
    .astex-items { width: 100%; border-collapse: collapse; font-size: .875rem; }
    .astex-items th, .astex-items td { padding: .5rem 1rem .5rem 0; text-align: left; vertical-align: top; border-bottom: 1px solid rgba(128,128,128,.2); }
    .astex-items th { font-weight: 600; }
    .astex-items .num { text-align: right; white-space: nowrap; padding-right: 0; font-variant-numeric: tabular-nums; }
    .astex-items-total { margin-top: .75rem; font-size: .875rem; font-weight: 600; }
    .astex-history { list-style: none; margin: 0; padding: 0; font-size: .875rem; }
    .astex-history li { padding: .25rem 0; }
    .astex-order-totals { margin: 1rem 0 0 auto; max-width: 22rem; font-size: .875rem; }
    .astex-order-totals > div { display: flex; justify-content: space-between; gap: 1rem; padding: .25rem 0; }
    .astex-order-totals .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
    .astex-order-grand { font-size: 1rem; font-weight: 700; border-top: 1px solid rgba(128,128,128,.2); margin-top: .25rem; padding-top: .5rem !important; }
</style>
