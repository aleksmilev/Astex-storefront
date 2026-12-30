/** Styles of the profile content panels shared by the overview, details and orders tabs (demo `.profile-*`). */
export const PROFILE_CONTENT_STYLES = `
  :host {
    display: grid;
    gap: 20px;
    min-width: 0;
  }
  .profile-content h2 {
    margin: 0 0 12px;
    font-size: 28px;
  }
  .profile-content h3 {
    margin: 25px 0 14px;
    font-size: 20px;
  }
  .muted {
    color: var(--muted);
  }
  .form-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
  }
  .form-grid .full {
    grid-column: 1 / -1;
  }
  .profile-form-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 14px;
    margin-top: 22px;
  }
  .form-error {
    margin: 14px 0 0;
    font-weight: 600;
    color: var(--danger);
  }
  @media (max-width: 650px) {
    .form-grid {
      grid-template-columns: 1fr;
    }
  }
`;
