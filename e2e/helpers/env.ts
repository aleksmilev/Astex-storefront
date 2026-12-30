/** Hosts, accounts and URLs of the prod-like stack. Credentials match api E2eSeeder. */
export const BASE =
  process.env["E2E_BASE_URL"] ?? "https://astex.localhost:8443";
export const ADMIN_BASE =
  process.env["E2E_ADMIN_URL"] ?? BASE.replace("//astex.", "//admin.astex.");
export const MAILPIT =
  process.env["E2E_MAILPIT_URL"] ?? "http://127.0.0.1:8026";

export const ADMIN = {
  email: "e2e-admin@astex.local",
  password: "e2e-admin-password-1",
};
export const CUSTOMER = {
  email: "e2e-customer@astex.local",
  password: "e2e-customer-password-1",
  name: "E2E Клиент",
};
