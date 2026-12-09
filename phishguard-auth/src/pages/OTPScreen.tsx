import { useState, useRef, useEffect } from 'react';
import { Shield, ArrowLeft, CheckCircle2 } from 'lucide-react';

interface OTPScreenProps {
  email: string;
  onVerifySuccess: (name: string, token: string) => void;
  onBack: () => void;
}

export default function OTPScreen({ email, onVerifySuccess, onBack }: OTPScreenProps) {
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [countdown, setCountdown] = useState(60);
  const [canResend, setCanResend] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    } else {
      setCanResend(true);
    }
  }, [countdown]);

  const handleChange = (index: number, value: string) => {
    if (isNaN(Number(value))) return;
    const newOtp = [...otp];
    newOtp[index] = value.substring(value.length - 1);
    setOtp(newOtp);
    
    // Auto focus next
    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasteData = e.clipboardData.getData('text').slice(0, 6);
    if (!/^\d+$/.test(pasteData)) return;
    const newOtp = pasteData.split('');
    while (newOtp.length < 6) newOtp.push('');
    setOtp(newOtp);
    inputRefs.current[5]?.focus();
  };

  const handleVerify = async () => {
    const otpCode = otp.join('');
    if (otpCode.length !== 6) {
      return setError('Please enter all 6 digits');
    }
    
    setIsLoading(true);
    setError('');

    try {
      const res = await fetch('http://127.0.0.1:8000/api/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp_code: otpCode })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Verification failed');

      localStorage.setItem('phishguard_token', data.access_token);
      localStorage.setItem('phishguard_user', data.full_name);
      onVerifySuccess(data.full_name, data.access_token);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = () => {
    setCountdown(60);
    setCanResend(false);
    setOtp(['', '', '', '', '', '']);
    setError('');
    alert("In a real app, the OTP would be resent now.");
  };

  return (
    <div className="min-h-screen flex bg-slate-950 font-sans">
      <div className="w-full md:w-1/2 flex items-center justify-center p-8 bg-slate-900 border-r border-slate-800">
        <div className="w-full max-w-md space-y-8">
          <button onClick={onBack} className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors text-sm">
            <ArrowLeft className="h-4 w-4" /> Back to Login
          </button>

          <div className="text-center">
            <div className="flex justify-center items-center gap-2 mb-2">
              <Shield className="h-10 w-10 text-cyan-500" />
              <h1 className="text-3xl font-bold text-white tracking-wider">Verify OTP</h1>
            </div>
            <p className="text-slate-400">We've sent a 6-digit code to <br/><strong className="text-cyan-500">{email}</strong></p>
          </div>

          <div className="space-y-6">
            {error && <div className="p-3 bg-red-500/10 border border-red-500 text-red-500 rounded-lg text-sm text-center">{error}</div>}

            <div className="flex justify-between gap-2" onPaste={handlePaste}>
              {otp.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => { inputRefs.current[index] = el; }}
                  type="text"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleChange(index, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                  className="w-12 h-14 text-center text-2xl font-bold bg-slate-800 border border-slate-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-all"
                />
              ))}
            </div>

            <button
              onClick={handleVerify}
              disabled={isLoading}
              className="w-full py-3 px-4 rounded-lg shadow-sm text-sm font-bold text-slate-950 bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 transition-all flex justify-center items-center gap-2"
            >
              {isLoading ? (
                <><span className="animate-spin h-4 w-4 border-2 border-slate-950 border-t-transparent rounded-full"></span> Verifying...</>
              ) : (
                <><CheckCircle2 className="h-5 w-5" /> Verify & Login</>
              )}
            </button>

            <div className="text-center text-sm">
              {!canResend ? (
                <p className="text-slate-400">Resend code in <span className="text-cyan-500 font-bold">{countdown}s</span></p>
              ) : (
                <button onClick={handleResend} className="text-cyan-500 hover:text-cyan-400 font-medium">Resend Code</button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="hidden md:flex w-1/2 bg-slate-950 items-center justify-center p-12 relative overflow-hidden">
        <div className="absolute top-0 right-0 -mr-20 -mt-20 w-96 h-96 rounded-full bg-cyan-500/10 blur-3xl"></div>
        <div className="relative z-10 text-center space-y-6">
          <Shield className="h-24 w-24 text-cyan-500 mx-auto opacity-80" />
          <h2 className="text-4xl font-bold text-white">Two-Factor Security</h2>
          <p className="text-lg text-slate-400 max-w-md mx-auto">Protecting your account with an extra layer of security.</p>
        </div>
      </div>
    </div>
  );
}