import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { GoogleLogin } from "@react-oauth/google";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2, Mail, MailCheck, Phone, ShieldCheck } from "lucide-react";

import heroEthnic from "@/assets/hero-ethnic.jpg";
import logo from "@/assets/parika-logo.png";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/AuthContext";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { AuthResponse } from "@/types";

const emailSchema = z.string().trim().email("Please enter a valid email").max(255);
const phoneSchema = z
  .string()
  .trim()
  .refine((v) => {
    const digits = v.replace(/\D/g, "");
    return digits.length >= 10 && digits.length <= 15;
  }, "Please enter a valid 10-digit phone number");
const passwordSchema = z.string().min(8, "Password must be at least 8 characters").max(72);

const GOOGLE_ENABLED = !!(import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined);

type SendOtpResponse = {
  ok: boolean;
  isNewUser: boolean;
  isAdminPhone: boolean;
};

export default function AuthPage() {
  useDocumentTitle("Login or Sign up — Parika");
  const [params] = useSearchParams();
  const raw = params.get("mode");
  const mode = raw === "signup" || raw === "forgot" ? raw : "login";
  const navigate = useNavigate();
  const { user, signIn } = useAuth();

  const [authMethod, setAuthMethod] = useState<"phone" | "email">("phone");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  // Phone OTP step state
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [isNewPhoneUser, setIsNewPhoneUser] = useState(false);
  const [isAdminPhone, setIsAdminPhone] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  useEffect(() => {
    if (user) navigate(user.role === "admin" ? "/admin" : "/");
  }, [user, navigate]);

  useEffect(() => {
    setSentTo(null);
    setOtpSent(false);
    setOtp("");
  }, [mode, authMethod]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  async function requestOtp() {
    const check = phoneSchema.safeParse(phone);
    if (!check.success) {
      toast.error(check.error.issues[0]?.message ?? "Please enter a valid phone number");
      return;
    }
    if (mode === "signup" && !fullName.trim()) {
      toast.error("Please enter your full name");
      return;
    }
    if (mode === "signup" && email.trim()) {
      const eCheck = emailSchema.safeParse(email);
      if (!eCheck.success) {
        toast.error(eCheck.error.issues[0]?.message ?? "Please enter a valid email");
        return;
      }
    }

    setBusy(true);
    try {
      const res = await api<SendOtpResponse>("/auth/phone/send-otp", {
        method: "POST",
        body: { phone: check.data },
      });
      setOtpSent(true);
      setIsNewPhoneUser(res.isNewUser);
      setIsAdminPhone(res.isAdminPhone);
      setResendCooldown(30);
      toast.success("OTP sent to your mobile number!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send OTP");
    } finally {
      setBusy(false);
    }
  }

  async function verifyOtp() {
    const check = phoneSchema.safeParse(phone);
    if (!check.success) {
      toast.error(check.error.issues[0]?.message ?? "Please enter a valid phone number");
      return;
    }
    if (!/^\d{6}$/.test(otp.trim())) {
      toast.error("Please enter the 6-digit OTP");
      return;
    }
    if (isNewPhoneUser && !isAdminPhone && !fullName.trim()) {
      toast.error("Please enter your name to create your account");
      return;
    }

    setBusy(true);
    try {
      const res = await api<AuthResponse>("/auth/phone/verify-otp", {
        method: "POST",
        body: {
          phone: check.data,
          otp: otp.trim(),
          ...(fullName.trim() ? { fullName: fullName.trim().slice(0, 100) } : {}),
          ...(email.trim() ? { email: email.trim().toLowerCase() } : {}),
        },
      });
      signIn(res);
      toast.success(res.user.role === "admin" ? "Welcome back, Shop Admin!" : "Welcome to Parika!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "OTP verification failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    if (mode !== "forgot" && authMethod === "phone") {
      if (!otpSent) await requestOtp();
      else await verifyOtp();
      return;
    }

    if (mode === "forgot") {
      const emailCheck = emailSchema.safeParse(email);
      if (!emailCheck.success) {
        toast.error(emailCheck.error.issues[0]?.message ?? "Please check your email");
        return;
      }
      setBusy(true);
      try {
        await api("/auth/forgot-password", { method: "POST", body: { email: emailCheck.data } });
        setSentTo(emailCheck.data);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Something went wrong");
      } finally {
        setBusy(false);
      }
      return;
    }

    const emailCheck = emailSchema.safeParse(email);
    if (!emailCheck.success) {
      toast.error(emailCheck.error.issues[0]?.message ?? "Please enter a valid email");
      return;
    }

    const pw = passwordSchema.safeParse(password);
    if (!pw.success) {
      toast.error(pw.error.issues[0]?.message ?? "Please check your password");
      return;
    }

    setBusy(true);
    try {
      if (mode === "signup") {
        const name = fullName.trim();
        if (!name) {
          toast.error("Please enter your name");
          setBusy(false);
          return;
        }
        const res = await api<AuthResponse>("/auth/signup", {
          method: "POST",
          body: {
            fullName: name.slice(0, 100),
            email: emailCheck.data,
            password: pw.data,
          },
        });
        signIn(res);
        toast.success("Welcome to Parika!");
      } else {
        const res = await api<AuthResponse>("/auth/login", {
          method: "POST",
          body: { email: emailCheck.data, password: pw.data },
        });
        signIn(res);
        toast.success("Welcome back!");
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Something went wrong";
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  async function signInWithGoogle(credential: string) {
    try {
      signIn(await api<AuthResponse>("/auth/google", { method: "POST", body: { credential } }));
      toast.success("Welcome to Parika!");
    } catch (err) {
      console.error("Google sign-in error:", err);
      const message = err instanceof Error ? err.message : "Could not sign in. Please try again.";
      toast.error(message);
    }
  }

  const heading =
    mode === "signup" ? "Create your account" : mode === "forgot" ? "Reset password" : "Welcome back";
  const sub =
    mode === "signup"
      ? "Join Parika using your phone number with OTP or email."
      : mode === "forgot"
        ? "We'll email you a link to set a new password."
        : "Sign in with your phone number & OTP or email.";

  return (
    <section className="grid min-h-[calc(100vh-5rem)] lg:grid-cols-2">
      <div className="relative hidden overflow-hidden lg:block">
        <img
          src={heroEthnic}
          alt=""
          width={1024}
          height={1280}
          className="absolute inset-0 size-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-veil" />
        <div className="absolute inset-x-0 bottom-0 p-12 text-ivory">
          <p className="font-script text-4xl text-gold-soft">Style for Every Celebration</p>
          <p className="mt-2 font-display text-3xl">Jewels & Ethnic Wear</p>
        </div>
      </div>

      <div className="flex items-center justify-center bg-gradient-ivory px-4 py-14">
        <div className="w-full max-w-md animate-rise">
          <div className="text-center">
            <img src={logo} alt="" width={64} height={64} className="mx-auto size-16" />
            <h1 className="mt-4 font-display text-4xl font-semibold text-primary">{heading}</h1>
            <p className="mt-2 text-sm text-muted-foreground">{sub}</p>
          </div>

          {mode !== "forgot" && (
            <div className="mt-8 grid grid-cols-2 rounded-full border border-gold/50 bg-card p-1">
              {(["login", "signup"] as const).map((m) => (
                <Link
                  key={m}
                  to={`/auth?mode=${m}`}
                  className={
                    "rounded-full py-2 text-center text-sm transition-all " +
                    (mode === m
                      ? "bg-primary text-primary-foreground shadow-royal"
                      : "text-muted-foreground hover:text-primary")
                  }
                >
                  {m === "login" ? "Login" : "Sign up"}
                </Link>
              ))}
            </div>
          )}

          <div className="mt-6 rounded-2xl border border-gold/40 bg-card p-6 shadow-card sm:p-8">
            {sentTo ? (
              <div className="py-4 text-center">
                <MailCheck className="mx-auto size-10 text-gold" />
                <p className="mt-4 font-display text-2xl text-primary">Check your email</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  If an account exists for <span className="font-medium text-foreground">{sentTo}</span>, a reset link is on its way.
                  Click it to set a new password.
                </p>
              </div>
            ) : (
              <>
                {mode !== "forgot" && (
                  <div className="mb-5 grid grid-cols-2 gap-2 rounded-xl border border-border bg-background p-1">
                    <button
                      type="button"
                      onClick={() => setAuthMethod("phone")}
                      className={cn(
                        "flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors",
                        authMethod === "phone"
                          ? "bg-gold/20 text-primary shadow-sm"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <Phone className="size-3.5" /> Phone & OTP
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthMethod("email")}
                      className={cn(
                        "flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors",
                        authMethod === "email"
                          ? "bg-gold/20 text-primary shadow-sm"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <Mail className="size-3.5" /> Email
                    </button>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  {mode !== "forgot" && authMethod === "phone" ? (
                    <>
                      {!otpSent ? (
                        <>
                          {mode === "signup" && (
                            <div className="space-y-1.5">
                              <Label htmlFor="name">Full name</Label>
                              <Input
                                id="name"
                                autoComplete="name"
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                placeholder="Your name"
                                className="h-11 bg-background"
                              />
                            </div>
                          )}
                          <div className="space-y-1.5">
                            <Label htmlFor="phone">Phone number</Label>
                            <Input
                              id="phone"
                              type="tel"
                              autoComplete="tel"
                              value={phone}
                              onChange={(e) => setPhone(e.target.value)}
                              placeholder="+91 98765 43210"
                              className="h-11 bg-background"
                            />
                            <p className="text-[11px] text-muted-foreground">
                              Customers &amp; Shop Admin can sign in with their phone number and a 6-digit OTP.
                            </p>
                          </div>
                          {mode === "signup" && (
                            <div className="space-y-1.5">
                              <Label htmlFor="email_opt">
                                Email <span className="text-xs text-muted-foreground">(Optional)</span>
                              </Label>
                              <Input
                                id="email_opt"
                                type="email"
                                autoComplete="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="you@example.com"
                                className="h-11 bg-background"
                              />
                            </div>
                          )}
                          <Button type="submit" variant="royal" size="xl" className="w-full" disabled={busy}>
                            {busy && <Loader2 className="animate-spin" />}
                            Send OTP
                          </Button>
                        </>
                      ) : (
                        <>
                          <div className="flex items-center justify-between rounded-xl border border-gold/40 bg-background/80 px-3.5 py-2.5 text-xs">
                            <div>
                              <p className="text-muted-foreground">OTP sent to</p>
                              <p className="font-medium text-foreground">{phone}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setOtpSent(false);
                                setOtp("");
                              }}
                              className="font-medium text-primary hover:underline"
                            >
                              Change
                            </button>
                          </div>

                          {isAdminPhone && (
                            <div className="flex items-center gap-2 rounded-xl border border-gold/50 bg-gold/10 px-3 py-2 text-xs text-primary">
                              <ShieldCheck className="size-4 shrink-0 text-gold" />
                              <span>Shop Admin phone recognized — admin access will be enabled on verify.</span>
                            </div>
                          )}

                          {isNewPhoneUser && !isAdminPhone && mode === "login" && (
                            <div className="space-y-1.5">
                              <Label htmlFor="name_new">Full name (new account)</Label>
                              <Input
                                id="name_new"
                                autoComplete="name"
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                placeholder="Your name"
                                className="h-11 bg-background"
                              />
                            </div>
                          )}

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <Label htmlFor="otp">Enter 6-digit OTP</Label>
                              <button
                                type="button"
                                disabled={resendCooldown > 0 || busy}
                                onClick={requestOtp}
                                className="text-xs text-primary hover:underline disabled:text-muted-foreground disabled:no-underline"
                              >
                                {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend OTP"}
                              </button>
                            </div>
                            <Input
                              id="otp"
                              inputMode="numeric"
                              autoComplete="one-time-code"
                              maxLength={6}
                              value={otp}
                              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                              placeholder="••••••"
                              className="h-11 bg-background text-center font-mono text-lg tracking-[0.4em]"
                            />
                          </div>

                          <Button type="submit" variant="royal" size="xl" className="w-full" disabled={busy}>
                            {busy && <Loader2 className="animate-spin" />}
                            {isNewPhoneUser ? "Verify & Create Account" : "Verify & Login"}
                          </Button>
                        </>
                      )}
                    </>
                  ) : (
                    <>
                      {mode === "signup" && (
                        <div className="space-y-1.5">
                          <Label htmlFor="name">Full name</Label>
                          <Input
                            id="name"
                            autoComplete="name"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Your name"
                            className="h-11 bg-background"
                          />
                        </div>
                      )}
                      <div className="space-y-1.5">
                        <Label htmlFor="email">Email</Label>
                        <Input
                          id="email"
                          type="email"
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="h-11 bg-background"
                        />
                      </div>
                      {mode !== "forgot" && (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <Label htmlFor="password">Password</Label>
                            {mode === "login" && (
                              <Link
                                to="/auth?mode=forgot"
                                className="text-xs text-primary hover:underline"
                              >
                                Forgot password?
                              </Link>
                            )}
                          </div>
                          <Input
                            id="password"
                            type="password"
                            autoComplete={mode === "signup" ? "new-password" : "current-password"}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder={mode === "signup" ? "At least 8 characters" : "••••••••"}
                            className="h-11 bg-background"
                          />
                        </div>
                      )}
                      <Button type="submit" variant="royal" size="xl" className="w-full" disabled={busy}>
                        {busy && <Loader2 className="animate-spin" />}
                        {mode === "signup"
                          ? "Create account"
                          : mode === "forgot"
                            ? "Send reset link"
                            : "Login"}
                      </Button>
                    </>
                  )}
                </form>

                {mode !== "forgot" && (
                  <>
                    {GOOGLE_ENABLED && (
                      <div className="ornament my-6 text-xs">
                        <span className="eyebrow text-muted-foreground">or</span>
                      </div>
                    )}
                    <div className="space-y-3">
                      {GOOGLE_ENABLED && (
                        <div className="flex justify-center">
                          <GoogleLogin
                            onSuccess={(r) => {
                              if (r.credential) signInWithGoogle(r.credential);
                              else toast.error("Google did not return credentials.");
                            }}
                            onError={() => {
                              console.error("GoogleLogin failed / closed");
                              toast.error("Google sign-in popup failed. Please check browser console.");
                            }}
                            text="continue_with"
                            shape="pill"
                            width="320"
                          />
                        </div>
                      )}
                    </div>
                  </>
                )}
              </>
            )}
          </div>

          {mode === "forgot" && (
            <p className="mt-6 text-center text-sm">
              <Link to="/auth?mode=login" className="text-primary hover:underline">
                Back to login
              </Link>
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
