import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { MIN_PASSWORD_LENGTH, validateCredentials, validateEmail, friendlyAuthError } from "../src/auth-validation.js";

const read = p => readFile(new URL("../" + p, import.meta.url), "utf8");

test("empty create-account and sign-in fields are rejected before any request", () => {
  for (const mode of ["signup", "signin"]) {
    const empty = validateCredentials(mode, "", "");
    assert.equal(empty.ok, false);
    assert.equal(empty.field, "email");
    assert.match(empty.message, /Enter your email address/);
    const noPassword = validateCredentials(mode, "seller@example.com", "");
    assert.equal(noPassword.ok, false);
    assert.equal(noPassword.field, "password");
    const whitespace = validateCredentials(mode, "   ", "        ");
    assert.equal(whitespace.ok, false);
  }
});

test("email format is checked", () => {
  for (const bad of ["not-an-email", "a@b", "a b@example.com", "@example.com", "a@.com"]) {
    assert.notEqual(validateEmail(bad), "", bad);
  }
  assert.equal(validateEmail(" seller@example.com "), "");
});

test("sign-up password rule matches the Supabase minimum length", () => {
  assert.equal(MIN_PASSWORD_LENGTH, 6);
  assert.equal(validateCredentials("signup", "seller@example.com", "12345").ok, false);
  assert.equal(validateCredentials("signup", "seller@example.com", "123456").ok, true);
  // Existing accounts may hold any password the server accepted; sign-in only requires a non-empty password.
  assert.equal(validateCredentials("signin", "seller@example.com", "12345").ok, true);
});

test("Supabase auth errors become clear customer messages", () => {
  assert.equal(friendlyAuthError("signup", { message: "Anonymous sign-ins are disabled" }), "Enter your email and password first.");
  assert.equal(friendlyAuthError("signin", { message: "Invalid login credentials", code: "invalid_credentials" }), "That email or password is incorrect.");
  assert.match(friendlyAuthError("signin", { message: "Email not confirmed" }), /Confirm your email/);
  assert.match(friendlyAuthError("signup", { message: "Password should be at least 6 characters." }), /at least 6/);
});

test("login form validates before calling Supabase and blocks double submits", async () => {
  const source = await read("src/main.js");
  assert.match(source, /import \{ validateCredentials, friendlyAuthError, MIN_PASSWORD_LENGTH \} from "\.\/auth-validation\.js";/);
  assert.match(source, /id="signup"/);
  // The create-account button no longer calls signUp directly from its click handler.
  assert.doesNotMatch(source, /#signup"\)\.onclick=async\(\)=>\{const \{data,error\}=await db\.auth\.signUp/);
  assert.match(source, /async function submitAuth\(mode\)/);
  assert.match(source, /if\(authPending\)return;/);
  assert.match(source, /const check=validateCredentials\(mode,emailInput\.value,passwordInput\.value\);\s*if\(!check\.ok\)/);
  const submit = source.slice(source.indexOf("async function submitAuth(mode)"));
  const guard = submit.indexOf("if(!check.ok)");
  const signupCall = submit.indexOf("db.auth.signUp(");
  const signinCall = submit.indexOf("db.auth.signInWithPassword(");
  assert.ok(guard > -1 && signupCall > guard && signinCall > guard, "validation runs before signUp and signInWithPassword");
  assert.match(source, /minlength="\$\{MIN_PASSWORD_LENGTH\}"/);
  assert.match(source, /<form id="auth-form" novalidate>/);
});
