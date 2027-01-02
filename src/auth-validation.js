// Client-side checks for the sign-in and create-account forms.
// Supabase Auth is configured with password_min_length = 6 and no required character classes,
// so the forms must not reject anything the server would accept, and must never send empty credentials.

export const MIN_PASSWORD_LENGTH = 6;
const MAX_EMAIL_LENGTH = 254;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email) {
  const value = String(email ?? "").trim();
  if (!value) return "Enter your email address.";
  if (value.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(value)) return "Enter a valid email address, like name@example.com.";
  return "";
}

// Shared by sign-in, account creation and password reset.
export function validatePassword(mode, password) {
  const value = String(password ?? "");
  if (!value) return mode === "signup" ? "Choose a password." : "Enter your password.";
  if (mode === "signup" && value.length < MIN_PASSWORD_LENGTH) {
    return "Choose a password with at least " + MIN_PASSWORD_LENGTH + " characters.";
  }
  return "";
}

// mode is "signin" or "signup". Returns { ok, email, password, message, field }.
export function validateCredentials(mode, email, password) {
  const cleanEmail = String(email ?? "").trim();
  const rawPassword = String(password ?? "");
  const emailError = validateEmail(cleanEmail);
  if (emailError) return { ok: false, field: "email", message: emailError, email: cleanEmail, password: rawPassword };
  const passwordError = validatePassword(mode, rawPassword);
  if (passwordError) return { ok: false, field: "password", message: passwordError, email: cleanEmail, password: rawPassword };
  return { ok: true, field: "", message: "", email: cleanEmail, password: rawPassword };
}

// Turns Supabase Auth errors into plain messages without exposing internals.
export function friendlyAuthError(mode, error) {
  const raw = String(error?.message ?? error ?? "");
  const code = String(error?.code ?? "");
  if (/anonymous sign-ins are disabled/i.test(raw)) return "Enter your email and password first.";
  if (code === "invalid_credentials" || /invalid login credentials/i.test(raw)) return "That email or password is incorrect.";
  if (code === "email_not_confirmed" || /email not confirmed/i.test(raw)) return "Confirm your email first. Check your inbox for the confirmation link.";
  if (code === "user_already_exists" || /already registered/i.test(raw)) return "An account with this email already exists. Sign in instead.";
  if (code === "weak_password" || /password should be at least/i.test(raw)) return `Choose a stronger password with at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (code === "over_request_rate_limit" || code === "over_email_send_rate_limit" || /rate limit/i.test(raw)) return "Too many attempts. Please wait a few minutes and try again.";
  if (/failed to fetch|network/i.test(raw)) return "Could not reach SoldMargin. Check your connection and try again.";
  if (code === "signup_disabled" || /signups not allowed/i.test(raw)) return "New accounts are temporarily unavailable.";
  if (/email address .* is invalid|unable to validate email/i.test(raw)) return "Enter a valid email address, like name@example.com.";
  return mode === "signup" ? "Could not create your account. Please try again." : "Could not sign in. Please try again.";
}

// Password reset uses the same rules as creating an account.
export function validateNewPassword(password, confirmation) {
  const error = validatePassword("signup", password);
  if (error) return { ok: false, field: "new-password", message: error };
  if (String(password) !== String(confirmation ?? "")) {
    return { ok: false, field: "confirm-password", message: "The passwords do not match." };
  }
  return { ok: true, field: "", message: "", password: String(password) };
}
