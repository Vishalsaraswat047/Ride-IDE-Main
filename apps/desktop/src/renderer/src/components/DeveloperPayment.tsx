import { ArrowLeft, Crown, Lock, Shield, Sparkles, Zap, CreditCard, CheckCircle, AlertCircle, ArrowRight } from "lucide-react";
import { useState, useEffect } from "react";
import { formatPrice, getPeriodLabel, getUserRegion, getPlanPrice } from "@ride/pricing";
import { useAuth } from "../lib/hooks";

interface DeveloperPaymentProps {
  onComplete: () => void;
  onBack: () => void;
}

interface PaymentMethod {
  id: string;
  name: string;
  icon: React.ReactNode;
  description: string;
}

const paymentMethods: PaymentMethod[] = [
  { id: "card", name: "Credit/Debit Card", icon: <CreditCard className="h-5 w-5" />, description: "Visa, Mastercard, RuPay, Amex" },
  { id: "upi", name: "UPI", icon: <CreditCard className="h-5 w-5" />, description: "PhonePe, Google Pay, Paytm, BHIM" },
  { id: "netbanking", name: "Net Banking", icon: <CreditCard className="h-5 w-5" />, description: "All major Indian banks" },
  { id: "wallet", name: "Wallet", icon: <CreditCard className="h-5 w-5" />, description: "Paytm, Amazon Pay, Mobikwik" },
];

export function DeveloperPayment({ onComplete, onBack }: DeveloperPaymentProps) {
  const [step, setStep] = useState<"plan" | "payment" | "processing" | "success">("plan");
  const [selectedMethod, setSelectedMethod] = useState<string>("card");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const auth = useAuth();
  const region = getUserRegion(auth.user);
  const developerPlan = getPlanPrice("developer", region);
  const priceStr = formatPrice(developerPlan);
  const periodStr = getPeriodLabel(developerPlan);

  const amount = developerPlan.price;
  const details = {
    warning: `One-time charge of ${priceStr} ${periodStr}. Cancel anytime.`,
  };

  const processPayment = async () => {
    setError(null);
    setBusy(true);
    setStep("processing");
    try {
      // In production, integrate with Razorpay/Stripe
      await new Promise(r => setTimeout(r, 2000));
      setStep("success");
      setTimeout(() => { onComplete(); }, 2000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Payment failed");
      setStep("payment");
    } finally {
      setBusy(false);
    }
  };

  const formatAmount = (paise: number) => {
    const symbol = developerPlan.currency === "INR" ? "₹" : "$";
    return `${symbol}${(paise / 100).toFixed(2)}`;
  };

  return (
    <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto bg-canvas p-6">
      <div className="w-full max-w-md mx-auto">
        <button onClick={onBack} className="mb-4 flex h-7 items-center gap-1.5 text-[11px] text-mute hover:text-body ride-focus-ring">
          <ArrowLeft className="h-3 w-3" /> Back to plans
        </button>
 
        <div className="rounded-xl border border-hairline bg-canvas-soft/50 p-6 shadow-level-1">
          {step === "plan" && (
            <div className="text-center">
              <div className="mx-auto h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mb-3">
                <Crown className="h-6 w-6 text-primary" />
              </div>
              <h1 className="font-mono text-lg font-bold text-ink">Developer Plan</h1>
              <p className="mt-1 text-sm text-mute">Full RIDE + full RYZEN for professional development</p>
              <div className="mt-4 text-center">
                <span className="text-3xl font-bold text-ink">{priceStr}</span>
                <span className="text-mute text-sm">{periodStr}</span>
              </div>
              <div className="mt-4 rounded-lg border border-primary/30 bg-primary/5 p-3">
                <p className="text-sm font-medium text-primary">Everything included:</p>
                <ul className="mt-2 space-y-1 text-sm text-body text-left">
                  <li>Full FRODGE (unlimited)</li>
                  <li>Full RYZEN (Browser + Computer Agent)</li>
                  <li>Advanced browser automation</li>
                  <li>Computer-use capabilities</li>
                  <li>Developer verification & Golden badge</li>
                  <li>70/30 template revenue share</li>
                </ul>
              </div>

              {details.warning && (
                <div className="mt-4 rounded-lg border border-warning/30 bg-warning/10 p-3 flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 text-warning flex-shrink-0 mt-0.5" />
                  <span className="text-sm text-warning">{details.warning}</span>
                </div>
              )}

              <div className="mt-6">
                <label className="flex items-start gap-2.5 cursor-pointer mb-3">
                  <input
                    type="checkbox"
                    checked={true}
                    readOnly
                    className="mt-0.5 h-4 w-4 rounded border-hairline text-primary focus:ring-primary/20"
                  />
                  <span className="text-sm text-body">
                    I understand this is a charge of {priceStr} {periodStr}. Cancel anytime.
                  </span>
                </label>
                <button
                  onClick={() => setStep("payment")}
                  className="w-full h-10 rounded-md bg-primary text-on-primary font-medium text-sm transition-opacity hover:opacity-90 ride-focus-ring"
                >
                  Continue to Payment
                  <ArrowRight className="h-3.5 w-3.5 ml-1" />
                </button>
              </div>
            </div>
          )}
 
          {step === "payment" && (
            <div>
              <h2 className="text-lg font-bold text-ink mb-2">Choose payment method</h2>
              <p className="text-sm text-mute mb-4">Secure payment. {priceStr} {periodStr}.</p>
              <div className="space-y-2 mb-4">
                {paymentMethods.map((method) => (
                  <button
                    key={method.id}
                    onClick={() => setSelectedMethod(method.id)}
                    className={`w-full flex items-center gap-3 p-3 rounded-lg border-2 transition-all ride-focus-ring ${
                      selectedMethod === method.id
                        ? "border-primary bg-primary/5"
                        : "border-hairline bg-canvas hover:border-primary/50"
                    }`}
                  >
                    <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      {method.icon}
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-sm text-ink">{method.name}</p>
                      <p className="text-[10px] text-mute">{method.description}</p>
                    </div>
                    <input type="radio" checked={selectedMethod === method.id} onChange={() => setSelectedMethod(method.id)} className="h-4 w-4 text-primary" />
                  </button>
                ))}
              </div>
              <div className="rounded-lg border border-hairline bg-canvas-soft/50 p-3 mb-4">
                <div className="flex justify-between text-sm">
                  <span className="text-mute">Total amount</span>
                  <span className="font-bold text-ink">{formatAmount(amount)}</span>
                </div>
                <div className="mt-1 flex justify-between text-sm">
                  <span className="text-mute">Taxes included</span>
                  <span className="text-success">{developerPlan.currency === "INR" ? "₹0.00" : "$0.00"}</span>
                </div>
              </div>
              <button
                onClick={processPayment}
                disabled={busy}
                className="w-full h-10 rounded-md bg-primary text-on-primary font-medium text-sm transition-opacity hover:opacity-90 disabled:opacity-40 ride-focus-ring"
              >
                {busy ? "Processing…" : `Pay ${formatAmount(amount)}`}
              </button>
            </div>
          )}

          {step === "processing" && (
            <div className="text-center py-8">
              <div className="mx-auto h-10 w-10 animate-spin border-3 border-primary border-t-transparent rounded-full mb-4" />
              <h3 className="text-lg font-medium text-ink">Processing payment…</h3>
              <p className="mt-2 text-mute text-sm">Please don't close this window</p>
            </div>
          )}

          {step === "success" && (
            <div className="text-center py-8">
              <div className="mx-auto h-14 w-14 rounded-full bg-success/10 flex items-center justify-center mb-4">
                <CheckCircle className="h-7 w-7 text-success" />
              </div>
              <h2 className="text-lg font-bold text-ink">Payment Successful!</h2>
              <p className="mt-1 text-mute">Welcome to RIDE Developer. Redirecting…</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}