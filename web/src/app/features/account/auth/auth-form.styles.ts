/** Styles shared by the four auth pages: the field grid, the forgot link, the full-width submit and the status lines. */
export const AUTH_FORM_STYLES = `
  .form-grid {
    display: grid;
    gap: 16px;
  }
  .auth-forgot {
    display: block;
    margin-top: 10px;
    font-size: 14px;
    font-weight: 600;
    text-align: right;
    color: var(--accent);
  }
  button[astexBtn] {
    width: 100%;
    min-height: 46px;
    margin-top: 18px;
  }
  .form-error {
    margin: 14px 0 0;
    font-weight: 600;
    color: var(--danger);
  }
  .note {
    margin: 12px 0 0;
    font-size: 13px;
    color: var(--muted);
    text-align: center;
  }
  .note a {
    color: var(--accent);
    font-weight: 600;
  }
  .help {
    margin: 8px 0 0;
    font-size: 14px;
    font-weight: 400;
    color: var(--muted);
  }
  .help a {
    font-weight: 700;
    color: var(--accent);
  }
  .notice {
    margin: 16px 0 0;
    padding: 16px;
    background: var(--notice-bg);
    border-left: 4px solid var(--accent);
    border-radius: 4px;
  }
`;
