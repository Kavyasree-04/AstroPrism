"use client";

import Link from "next/link";
import { useActionState, useId, useState } from "react";
import { loginAccount, registerAccount, type AuthActionState } from "@/app/actions/auth";

type AuthMode = "login" | "register";

function PasswordField({
  id,
  name,
  label,
  autoComplete,
}: {
  id: string;
  name: string;
  label: string;
  autoComplete: "current-password" | "new-password";
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <div className="auth-password-control">
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          minLength={12}
          maxLength={72}
          aria-describedby={id + "-hint"}
          required
        />
        <button
          className="password-visibility"
          type="button"
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          aria-controls={id}
          onClick={() => setVisible((current) => !current)}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
            {visible ? (
              <>
                <path d="M3 3l18 18M10.6 10.7a2 2 0 002.7 2.7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                <path d="M9.9 5.3A10.8 10.8 0 0112 5c5.2 0 8.5 5 9 7-.2.8-1 2-2.2 3.1M6.2 6.2C3.9 7.6 2.5 10.3 3 12c.5 1.7 3.8 7 9 7 1 0 2-.2 2.9-.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </>
            ) : (
              <>
                <path d="M3 12s3.2-7 9-7 9 7 9 7-3.2 7-9 7-9-7-9-7Z" stroke="currentColor" strokeWidth="1.6" />
                <circle cx="12" cy="12" r="2.6" stroke="currentColor" strokeWidth="1.6" />
              </>
            )}
          </svg>
        </button>
      </div>
      <span className="auth-field-hint" id={id + "-hint"}>At least 12 characters. Passwords must fit within 72 UTF-8 bytes.</span>
    </div>
  );
}

export default function AuthExperience({ mode }: { mode: AuthMode }) {
  const idPrefix = useId().replace(/:/g, "");
  const isRegister = mode === "register";
  const [state, formAction, pending] = useActionState(
    isRegister ? registerAccount : loginAccount,
    { status: "idle", message: "" } satisfies AuthActionState,
  );
  const nameId = `${idPrefix}-name`;
  const emailId = `${idPrefix}-email`;
  const passwordId = `${idPrefix}-password`;

  return (
    <main className="site-page auth-page" id="auth-top">
      <section className="auth-hero cosmic-surface" aria-labelledby="auth-title">
        <div className="cosmic-surface-stars" aria-hidden="true" />
        <div className="auth-layout">
          <div className="auth-introduction">
            <p className="eyebrow eyebrow-light"><span /> Your AstroPrism space</p>
            <h1 id="auth-title">{isRegister ? <>Begin with<br /><em>a little wonder.</em></> : <>Welcome<br /><em>back to the sky.</em></>}</h1>
            <p>{isRegister
              ? "Create a profile to prepare for a more personal AstroPrism experience."
              : "Return to your AstroPrism space and manage your consultations."}</p>
            <div className="auth-private-note">
              <span aria-hidden="true">&#10022;</span>
              <p><strong>Secure account access</strong><br />AstroPrism verifies your credentials through its Express API. Passwords are securely hashed, and your session is held in an HTTP-only cookie.</p>
            </div>
            <div className="auth-orbit" aria-hidden="true"><span>&#10022;</span><i>&#9790;</i><b>&#9808;</b></div>
          </div>

          <div className="auth-card">
            <div className="auth-card-heading">
              <p className="eyebrow"><span /> {isRegister ? "Create an account" : "Member access"}</p>
              <h2>{isRegister ? "Sign up" : "Login"}</h2>
              <p>{isRegister ? "A few details to begin." : "Enter your account details."}</p>
            </div>
            <form className="auth-form" action={formAction}>
              {isRegister && (
                <div className="auth-field">
                  <label htmlFor={nameId}>Name</label>
                  <input id={nameId} name="name" type="text" autoComplete="name" minLength={2} maxLength={80} required />
                </div>
              )}
              <div className="auth-field">
                <label htmlFor={emailId}>Email address</label>
                <input id={emailId} name="email" type="email" autoComplete="email" maxLength={254} required />
              </div>
              <PasswordField id={passwordId} name="password" label="Password" autoComplete={isRegister ? "new-password" : "current-password"} />
              {(pending || state.message) && (
                <p
                  className={`auth-status ${pending ? "auth-status-loading" : `auth-status-${state.status}`}`}
                  role={pending ? "status" : state.status === "error" ? "alert" : "status"}
                  aria-live="polite"
                  aria-atomic="true"
                >
                  {pending && <span className="auth-spinner" aria-hidden="true" />}
                  {pending ? (isRegister ? "Creating account..." : "Signing in...") : state.message}
                </p>
              )}

              <button className="button button-dark auth-submit" type="submit" disabled={pending}>
                {pending ? (isRegister ? "Creating account" : "Signing in") : isRegister ? "Create Account" : "Login"}
                {!pending && <span aria-hidden="true">&#8599;</span>}
              </button>
            </form>
            <p className="auth-switch">
              {isRegister ? "Already have an account? " : "New to AstroPrism? "}
              <Link href={isRegister ? "/login" : "/register"}>{isRegister ? "Login" : "Sign up"}</Link>
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
