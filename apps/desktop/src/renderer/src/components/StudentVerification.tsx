import { ArrowLeft, CheckCircle, FileText, Mail, Shield, UserRound, X } from "lucide-react";
import { useState } from "react";

type VerificationStep = "method" | "email" | "id" | "manual" | "success";

interface StudentVerificationProps {
  onComplete: () => void;
  onBack: () => void;
}

export function StudentVerification({ onComplete, onBack }: StudentVerificationProps) {
  const [step, setStep] = useState<VerificationStep>("method");
  const [email, setEmail] = useState("");
  const [university, setUniversity] = useState("");
  const [studentId, setStudentId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [verificationCode, setVerificationCode] = useState("");

  const isValidEduEmail = (e: string) => /\.(edu|ac\.in|edu\.in|edu\.au|ac\.uk|edu\.[a-z]{2})$/i.test(e);

  const verifyEmail = async () => {
    setError(null); setNotice(null); setBusy(true);
    try {
      const r = await window.ride.auth.studentLookup(email.trim());
      if (r.institution) {
        setNotice(`Found institution: ${r.institution.name}. Sending verification code...`);
        const codeResult = await window.ride.auth.studentSendCode(email.trim());
        if (codeResult.ok) {
          setNotice(`Verification code sent to ${email}. Check your inbox.`);
          setStep("email");
        } else {
          setError(codeResult.error ?? "Failed to send code");
        }
      } else {
        setError("This email domain is not recognized as an educational institution. Try manual verification.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Verification failed");
    } finally { setBusy(false); }
  };

  const verifyCode = async () => {
    setError(null); setBusy(true);
    try {
      const r = await window.ride.auth.studentVerifyCode(email.trim(), verificationCode.trim());
      if (r.ok) {
        setNotice("Student verification successful!");
        setTimeout(() => { onComplete(); }, 1500);
      } else {
        setError(r.error ?? "Invalid or expired code");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Verification failed");
    } finally { setBusy(false); }
  };

  const verifyManual = async () => {
    setError(null); setBusy(true);
    try {
      const r = await window.ride.auth.studentVerifyCode(email.trim() || "manual-verification", "MANUAL-" + studentId.trim());
      if (r.ok) {
        setNotice("Student verification successful!");
        setTimeout(() => { onComplete(); }, 1500);
      } else {
        setError(r.error ?? "Verification failed");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Verification failed");
    } finally { setBusy(false); }
  };

  const renderMethodStep = () => (
    <div className="space-y-3">
      <p className="text-sm text-mute text-center">Choose how you'd like to verify your student status</p>
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => { setStep("email"); setError(null); }}
          className="h-20 flex flex-col items-center justify-center gap-2 rounded-lg border border-hairline bg-canvas text-sm text-body hover:bg-canvas-soft hover:border-primary/50 transition-colors ride-focus-ring"
        >
          <Mail className="h-6 w-6 text-primary" />
          <span className="font-medium">University Email</span>
          <span className="text-[10px] text-mute">.edu, .ac.in, etc.</span>
        </button>
        <button
          onClick={() => setStep("id")}
          className="h-20 flex flex-col items-center justify-center gap-2 rounded-lg border border-hairline bg-canvas text-sm text-body hover:bg-canvas-soft hover:border-primary/50 transition-colors ride-focus-ring"
        >
          <FileText className="h-6 w-6 text-primary" />
          <span className="font-medium">Student ID</span>
          <span className="text-[10px] text-mute">Upload photo/scan</span>
        </button>
      </div>
      <div className="mt-4 rounded-sm border border-hairline bg-canvas px-3 py-2 text-center">
        <p className="text-[11px] text-mute">Need another way?</p>
        <button onClick={() => setStep("manual")} className="mt-1 text-link hover:underline text-sm">Manual verification (admin review)</button>
      </div>
    </div>
  );

  const renderEmailStep = () => (
    <div className="space-y-4">
      <div className="rounded-sm border border-hairline bg-canvas px-3 py-2 text-center text-sm text-mute">
        Enter your university email address (.edu, .ac.in, .edu.in, .edu.au, .ac.uk, etc.)
      </div>
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@university.edu"
        autoFocus
        className="h-9 w-full rounded-md border border-hairline bg-canvas px-3 text-sm text-ink outline-none placeholder:text-mute ride-focus-ring"
      />
      <button
        onClick={verifyEmail}
        disabled={busy || !email.trim()}
        className="w-full h-10 rounded-md bg-primary text-on-primary font-medium text-sm transition-opacity hover:opacity-90 disabled:opacity-40 ride-focus-ring"
      >
        {busy ? "Sending code..." : "Send Verification Code"}
      </button>
    </div>
  );

  const renderIdStep = () => (
    <div className="space-y-4">
      <div className="rounded-sm border border-hairline bg-canvas px-3 py-2 text-center text-sm text-mute">
        Upload a photo or scan of your student ID card
      </div>
      <input
        type="file"
        accept="image/*,.pdf"
        className="h-9 w-full rounded-md border border-hairline bg-canvas px-3 text-sm text-ink outline-none ride-focus-ring"
      />
      <button
        onClick={() => setStep("manual")}
        disabled={busy}
        className="w-full h-10 rounded-md bg-primary text-on-primary font-medium text-sm transition-opacity hover:opacity-90 disabled:opacity-40 ride-focus-ring"
      >
        Submit for Review
      </button>
    </div>
  );

  const renderManualStep = () => (
    <div className="space-y-4">
      <div className="rounded-sm border border-hairline bg-canvas px-3 py-2 text-center text-sm text-mute">
        Manual verification requires admin review. Enter your student ID number and we'll review within 24-48 hours.
      </div>
      <input
        type="text"
        value={studentId}
        onChange={(e) => setStudentId(e.target.value)}
        placeholder="Student ID number"
        autoFocus
        className="h-9 w-full rounded-md border border-hairline bg-canvas px-3 text-sm text-ink outline-none placeholder:text-mute ride-focus-ring"
      />
      <input
        type="text"
        value={university}
        onChange={(e) => setUniversity(e.target.value)}
        placeholder="University/College name"
        className="h-9 w-full rounded-md border border-hairline bg-canvas px-3 text-sm text-ink outline-none placeholder:text-mute ride-focus-ring"
      />
      <button
        onClick={verifyManual}
        disabled={busy || !studentId.trim() || !university.trim()}
        className="w-full h-10 rounded-md bg-primary text-on-primary font-medium text-sm transition-opacity hover:opacity-90 disabled:opacity-40 ride-focus-ring"
      >
        {busy ? "Submitting..." : "Submit for Review"}
      </button>
      <p className="text-center text-[10px] text-mute">Review typically takes 24-48 hours. You'll receive an email when complete.</p>
    </div>
  );

  const renderSuccessStep = () => (
    <div className="text-center py-4">
      <div className="mx-auto h-12 w-12 rounded-full bg-success/10 flex items-center justify-center mb-3">
        <CheckCircle className="h-6 w-6 text-success" />
      </div>
      <h2 className="text-lg font-bold text-ink">Verified!</h2>
      <p className="mt-1 text-mute">Your student status is verified. Redirecting…</p>
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto bg-canvas p-6">
      <div className="w-full max-w-md mx-auto">
        <button onClick={onBack} className="mb-4 flex h-7 items-center gap-1.5 text-[11px] text-mute hover:text-body ride-focus-ring">
          <ArrowLeft className="h-3 w-3" /> Back to plans
        </button>

        <div className="rounded-xl border border-hairline bg-canvas-soft/50 p-6 shadow-level-1">
          <div className="mb-6 text-center">
            <div className="mx-auto h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mb-3">
              <Shield className="h-6 w-6 text-primary" />
            </div>
            <h1 className="font-mono text-lg font-bold text-ink">Student Verification</h1>
            <p className="mt-1 text-sm text-mute">Verify your student status to unlock the Student plan</p>
          </div>

          {error && <div className="mb-4 rounded-sm border border-error/30 bg-error/10 px-3 py-2 text-[11px] text-error">{error}</div>}
          {notice && <div className="mb-4 rounded-sm border border-success/30 bg-success/10 px-3 py-2 text-[11px] text-success">{notice}</div>}

          {step === "method" && renderMethodStep()}
          {step === "email" && renderEmailStep()}
          {step === "id" && renderIdStep()}
          {step === "manual" && renderManualStep()}
          {step === "success" && renderSuccessStep()}
        </div>
      </div>
    </div>
  );
}