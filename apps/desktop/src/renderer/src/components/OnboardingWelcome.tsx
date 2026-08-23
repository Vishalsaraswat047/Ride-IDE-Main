import { ArrowLeft, Github, Mail, MousePointerClick, Zap } from "lucide-react";
import { useAuth } from "../lib/hooks";
import rideLogo from "../assets/ride-logo.png";
import { useState, useEffect, useRef } from "react";

function GoogleGlyph() {
  return (
    <svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

interface OnboardingWelcomeProps {
  onComplete: () => void;
  onSkip?: () => void;
}

export function OnboardingWelcome({ onComplete, onSkip }: OnboardingWelcomeProps) {
  const auth = useAuth();
  const [mode, setMode] = useState<"welcome" | "auth" | "signin" | "signup">("welcome");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [oauth, setOauth] = useState<{ providerId: string; verificationUrl: string; userCode: string; interval: number } | null>(null);
  const [clientId, setClientId] = useState("");
  const [oauthError, setOauthError] = useState<string | null>(null);
  const pollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const oauthProviders = auth.providers.filter((p) => p.type === "oauth");

  useEffect(() => {
    if (!oauth) return;
    const tick = async () => {
      const result = await auth.oauthPoll(oauth.providerId);
      if (result.status === "success") {
        setOauth(null);
        setMode("auth");
        onComplete();
        return;
      }
      if (result.status === "pending") {
        pollTimer.current = setTimeout(tick, oauth.interval * 1000);
        return;
      }
      setOauthError(result.error ?? "Authorization failed.");
      setOauth(null);
    };
    pollTimer.current = setTimeout(tick, 2000);
    return () => { if (pollTimer.current) clearTimeout(pollTimer.current); };
  }, [oauth]);

  const cancelOAuth = () => { if (pollTimer.current) clearTimeout(pollTimer.current); setOauth(null); setMode("welcome"); };

  const startOAuth = async (providerId: string) => {
    setError(null); setOauthError(null);
    const flow = await auth.oauthBegin(providerId);
    if (!flow.success) { setOauthError(flow.error ?? "OAuth setup failed."); return; }
    setOauth({ providerId, verificationUrl: flow.verificationUrl ?? "", userCode: flow.userCode ?? "", interval: flow.interval ?? 5 });
  };

  const saveClientId = async (providerId: string) => {
    const trimmed = clientId.trim();
    if (!trimmed) { setError("Enter your OAuth client ID."); return; }
    const provider = await window.ride.auth.configureProvider(providerId, { clientId: trimmed });
    if (!provider) { setError("Could not save the client ID."); return; }
    setClientId(""); setOauthError(null);
  };

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true); setError(null);
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };

  const authMode = mode === "signup" ? "signup" : "signin";

  if (mode === "auth" || mode === "signin" || mode === "signup") {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto bg-canvas p-8">
        <div className="w-full max-w-sm">
          <div className="mb-6 text-center">
            <img src={rideLogo} alt="RIDE" className="mx-auto h-12 w-12 rounded-lg ring-1 ring-hairline shadow-level-3" />
            <h1 className="mt-3 font-mono text-lg font-bold text-ink">RIDE</h1>
            <p className="mt-1 text-[11px] text-mute">Sign in to sync & personalize</p>
          </div>
          <div className="rounded-lg border border-hairline bg-canvas-soft/60 p-5 shadow-level-3">
            <div className="mb-4 flex rounded-md border border-hairline bg-canvas p-0.5 text-center text-[11px]">
              {(["signin", "signup"] as const).map((m) => (
                <button key={m} onClick={() => { setMode(m); setError(null); }} className={`h-7 flex-1 rounded-sm transition-colors ${authMode === m ? "bg-canvas-soft-2 font-medium text-ink" : "text-mute hover:text-body"}`}>
                  {m === "signin" ? "Sign in" : "Create account"}
                </button>
              ))}
            </div>
            <div className="space-y-2.5">
              <input type="email" placeholder="you@example.com" className="h-9 w-full rounded-md border border-hairline bg-canvas px-3 text-xs text-ink outline-none placeholder:text-mute ride-focus-ring" />
              <input type="password" placeholder="Password" className="h-9 w-full rounded-md border border-hairline bg-canvas px-3 text-xs text-ink outline-none placeholder:text-mute ride-focus-ring" />
            </div>
            <button className="mt-4 flex h-9 w-full items-center justify-center gap-2 rounded-md bg-primary text-xs font-medium text-on-primary transition-opacity hover:opacity-85 disabled:opacity-40 ride-focus-ring">
              {authMode === "signup" ? "Create account" : "Sign in"}
            </button>
            <button type="button" onClick={() => { setMode("welcome"); setError(null); }} className="mt-3 flex h-7 w-full items-center justify-center gap-1 text-[11px] text-mute hover:text-body ride-focus-ring">
              <ArrowLeft className="h-3 w-3" /> Back
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto bg-canvas p-8">
      <div className="w-full max-w-xl">
        <div className="mb-8 text-center">
          <img src={rideLogo} alt="RIDE" className="mx-auto h-14 w-14 rounded-lg ring-1 ring-hairline shadow-level-3" />
          <h1 className="mt-4 font-mono text-xl font-bold text-ink">Welcome to RIDE</h1>
          <p className="mt-2 text-base text-mute max-w-md mx-auto leading-relaxed">
            AI-native development environment for building software faster.
          </p>
        </div>

        <div className="space-y-3">
          <button
            onClick={() => startOAuth("google")}
            disabled={busy}
            className="flex h-10 w-full items-center justify-center gap-3 rounded-md border border-hairline bg-canvas text-sm font-medium text-ink transition-colors hover:bg-canvas-soft disabled:opacity-40 ride-focus-ring"
          >
            <GoogleGlyph />
            <span className="font-medium">Continue with Google</span>
          </button>
          <button
            onClick={() => startOAuth("github")}
            disabled={busy}
            className="flex h-10 w-full items-center justify-center gap-3 rounded-md border border-hairline bg-canvas text-sm font-medium text-ink transition-colors hover:bg-canvas-soft disabled:opacity-40 ride-focus-ring"
          >
            <Github className="h-4 w-4" />
            <span className="font-medium">Continue with GitHub</span>
          </button>
          <button
            onClick={() => { setMode("auth"); }}
            disabled={busy}
            className="flex h-10 w-full items-center justify-center gap-3 rounded-md border border-hairline bg-canvas text-sm font-medium text-ink transition-colors hover:bg-canvas-soft disabled:opacity-40 ride-focus-ring"
          >
            <Mail className="h-4 w-4" />
            <span className="font-medium">Continue with Email</span>
          </button>
        </div>

        {oauthError && (
          <div className="mt-4 space-y-2 rounded-sm border border-error/30 bg-error/10 px-3 py-2 text-[11px] text-error">
            <div>{oauthError}</div>
            {oauthError.toLowerCase().includes("not configured") && (
              <>
                <input type="text" value={clientId} onChange={(e) => setClientId(e.target.value)} placeholder="Paste your Google OAuth client ID" className="h-8 w-full rounded-md border border-hairline bg-canvas px-2.5 text-[11px] text-ink outline-none placeholder:text-mute ride-focus-ring" />
                <button onClick={() => void saveClientId("google")} className="h-7 rounded-md border border-hairline bg-canvas-soft px-3 text-[11px] font-medium text-ink transition-colors hover:bg-canvas-soft-2 ride-focus-ring">Save client ID</button>
              </>
            )}
          </div>
        )}

        {oauth && (
          <div className="mt-4 rounded-sm border border-hairline bg-canvas px-3 py-3 text-center">
            <p className="text-[11px] text-mute">Authorize RIDE in your browser</p>
            {oauth.verificationUrl && (
              <a href="#" onClick={(e) => { e.preventDefault(); void window.ride.app.openExternal(oauth.verificationUrl); }} className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-link hover:underline">
                Open verification URL <Zap className="h-3 w-3" />
              </a>
            )}
            <p className="mt-2 text-[10px] uppercase tracking-wide text-mute">and enter this code</p>
            <p className="mt-1 font-mono text-lg font-bold tracking-[0.2em] text-ink">{oauth.userCode}</p>
            <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-mute"><span className="h-3 w-3 animate-spin border-2 border-primary border-t-transparent rounded-full" /> Waiting for authorization…</p>
            <button onClick={cancelOAuth} className="mt-2 flex h-6 items-center gap-1 text-[10px] text-mute hover:text-body ride-focus-ring"><ArrowLeft className="h-3 w-3" /> Cancel</button>
          </div>
        )}

        <p className="mt-6 text-center text-[10px] leading-4 text-mute">
          Your session is stored locally in the RIDE credential vault (OS keychain when available).
        </p>
        <button
          type="button"
          onClick={() => (onSkip ?? onComplete)()}
          className="mt-4 w-full text-center text-xs text-mute underline hover:text-ink ride-focus-ring"
        >
          Continue without signing in
        </button>
      </div>
    </div>
  );
}

export function OnboardingAuthComplete({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(() => onDone(), 600);
    return () => clearTimeout(t);
  }, [onDone]);

  return (
    <div className="flex min-h-0 flex-1 items-center justify-center bg-canvas p-8">
      <div className="w-full max-w-sm text-center">
        <div className="rounded-full bg-success/10 p-3 mb-4 inline-flex"><span className="h-8 w-8 text-success">✓</span></div>
        <h1 className="text-lg font-bold text-ink">Welcome back!</h1>
        <p className="mt-2 text-mute text-sm">You're signed in. Loading your workspace…</p>
      </div>
    </div>
  );
}