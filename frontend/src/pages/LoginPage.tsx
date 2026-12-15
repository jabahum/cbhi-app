import { FormEvent, useEffect, useState } from "react";
import { Button, Checkbox, InlineNotification, Link, Modal, PasswordInput, TextInput } from "@carbon/react";
import { ArrowRight, HealthCross, Help, Login, Security, UserMultiple } from "@carbon/icons-react";
import { login } from "../api/auth";
import type { ActiveSession, AuthUser } from "../api/auth";
import { ApiError, SIGNED_OUT_REASON } from "../api/client";
import cbhiIllustration from "../assets/cbhi_illustration.png";
import ministryLogo from "../assets/logo.png";

type LoginPageProps = {
  onLogin: (user: AuthUser) => void;
};

export function LoginPage({ onLogin }: LoginPageProps) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [signedOutReason, setSignedOutReason] = useState(() => sessionStorage.getItem(SIGNED_OUT_REASON) ?? "");
  // The account's open session elsewhere, while asking whether to sign it out.
  const [otherSession, setOtherSession] = useState<ActiveSession | null>(null);

  useEffect(() => { sessionStorage.removeItem(SIGNED_OUT_REASON); }, []);

  async function signIn(replaceSession: boolean) {
    setError("");
    setSubmitting(true);
    try {
      const result = await login(identifier, password, replaceSession);
      const storage = rememberMe ? localStorage : sessionStorage;
      storage.setItem("cbhi_access_token", result.access_token);
      storage.setItem("cbhi_token_expires_at", String(Date.now() + result.expires_in * 1000));
      storage.setItem("cbhi_user", JSON.stringify(result.user));
      setOtherSession(null);
      onLogin(result.user);
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 409 && cause.body?.code === "SESSION_ACTIVE") {
        setOtherSession((cause.body.session as ActiveSession | undefined) ?? { device: "", signed_in_at: "", last_active_at: "" });
        return;
      }
      setOtherSession(null);
      setError(cause instanceof Error ? cause.message : "Unable to sign in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSignedOutReason("");
    void signIn(false);
  }

  const when = (value: string) => {
    const date = new Date(value);
    return value && !Number.isNaN(date.getTime()) ? date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "";
  };

  return (
    <main className="login-page">
      <section className="login-intro" aria-label="Community Based Health Financing">
        <div className="login-brand">
          <img className="login-brand-logo" src={ministryLogo} alt="Ministry of Health Uganda" />
          <div>
            <strong>CBHF</strong>
            <span>Community Based Health Financing</span>
          </div>
        </div>

        <div className="intro-copy">
          <p className="intro-kicker">COMMUNITY POWERED HEALTHCARE</p>
          <h1>Health services<br />closer to you.</h1>
          <p>
            A secure platform for community health financing and better access to care.
          </p>
          <ul className="login-benefits" aria-label="Platform benefits">
            <li><span><Security size={18} /></span>Secure &amp; reliable</li>
            <li><span><UserMultiple size={18} /></span>Member focused</li>
            <li><span><HealthCross size={18} /></span>Better health outcomes</li>
          </ul>
        </div>
        <img className="login-illustration" src={cbhiIllustration} alt="A family walking toward a community health centre" />
      </section>

      <section className="login-panel">
        <div className="login-card">
          <div className="mobile-brand">
            <img className="login-brand-logo" src={ministryLogo} alt="Ministry of Health Uganda" />
            <div>
              <strong>CBHF</strong>
              <span>Community Based Health Financing</span>
            </div>
          </div>
          <p className="login-eyebrow">Welcome back</p>
          <h2>Sign in to your account</h2>
          <p className="login-subtitle">Enter your details to continue to the CBHF portal.</p>

          {signedOutReason && (
            <InlineNotification
              className="login-notification"
              kind="info"
              lowContrast
              title="Signed out"
              subtitle={signedOutReason}
              onClose={() => setSignedOutReason("")}
            />
          )}

          {error && (
            <InlineNotification
              className="login-notification"
              kind="error"
              lowContrast
              title="Unable to sign in"
              subtitle={error}
              onClose={() => setError("")}
            />
          )}

          <form className="login-form" onSubmit={handleSubmit}>
            <TextInput
              id="identifier"
              autoComplete="username"
              autoFocus
              labelText="Username"
              name="identifier"
              placeholder="Enter your username"
              required
              size="lg"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
            />

            <PasswordInput
              id="password"
              autoComplete="current-password"
              hidePasswordLabel="Hide password"
              labelText="Password"
              name="password"
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              required
              showPasswordLabel="Show password"
              size="lg"
              value={password}
            />

            <div className="login-options">
              <Checkbox id="remember-me" labelText="Remember me" checked={rememberMe} onChange={(_, data) => setRememberMe(data.checked)} />
              <Link href="mailto:support@health.go.ug">Forgot password?</Link>
            </div>

            <Button className="login-submit" type="submit" disabled={submitting} renderIcon={ArrowRight} size="lg">
              {submitting ? "Signing in…" : "Sign in"}
            </Button>
          </form>

          <div className="login-help"><Help size={16} /><span>Need help? <Link href="mailto:support@health.go.ug">Contact system support</Link></span></div>
        </div>

        {otherSession && (
          <Modal open size="sm" className="confirm-dialog" modalHeading="Already signed in on another device"
            primaryButtonText={submitting ? "Signing in…" : "Sign out other device"} secondaryButtonText="Cancel"
            primaryButtonDisabled={submitting} preventCloseOnClickOutside
            onRequestSubmit={() => void signIn(true)} onRequestClose={() => { if (!submitting) setOtherSession(null); }}>
            <div className="confirm-dialog-body">
              <p>Your account is signed in{otherSession.device ? <> on <strong>{otherSession.device}</strong></> : " elsewhere"}.
                {when(otherSession.signed_in_at) && <> Signed in {when(otherSession.signed_in_at)}, last active {when(otherSession.last_active_at)}.</>}</p>
              <p>Continuing here will sign that device out. If this wasn't you, change your password after signing in.</p>
            </div>
          </Modal>
        )}

        <footer className="login-footer">© 2026 Ministry of Health, Uganda <span>•</span> CBHF Management System</footer>
      </section>
    </main>
  );
}
