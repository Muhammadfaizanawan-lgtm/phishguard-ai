import { useState } from 'react';
import { Mail, Lock, Eye, EyeOff, Shield } from 'lucide-react';

interface LoginProps {
  onSwitchToRegister: () => void;
  onLoginInitiated: (email: string) => void;
}

export default function Login({ onSwitchToRegister, onLoginInitiated }: LoginProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email || !password) {
      return setError('Please enter email and password');
    }

    setIsLoading(true);
    try {
      const res = await fetch('http://127.0.0.1:8000/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.detail || 'Login failed');
      }
      
      // 2FA Flow: Abhi JWT nahi milega, balke OTP screen par jayenge
      if (data.status === "pending_mfa") {
        onLoginInitiated(data.email);
      } else {
        // Fallback (agar backend purana ho)
        localStorage.setItem('phishguard_token', data.access_token);
        localStorage.setItem('phishguard_user', data.full_name);
      }
    } catch (err: any) {
      if (err.message === 'Invalid email or password') {
        setError('Invalid email or password');
      } else {
        setError(err.message || 'Something went wrong');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-950 font-sans">
      <div className="w-full md:w-1/2 flex items-center justify-center p-8 bg-slate-900 border-r border-slate-800">
        <div className="w-full max-w-md space-y-8">
          <div className="text-center">
            <div className="flex justify-center items-center gap-2 mb-2">
              <Shield className="h-10 w-10 text-cyan-500" />
              <h1 className="text-3xl font-bold text-white tracking-wider">PhishGuard AI</h1>
            </div>
            <p className="text-slate-400">Sign in to your account</p>
          </div>

          <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
            {error && <div className="p-3 bg-red-500/10 border border-red-500 text-red-500 rounded-lg text-sm">{error}</div>}

            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-slate-300">Email address</label>
                <div className="mt-1 relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Mail className="h-5 w-5 text-slate-500" />
                  </div>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="block w-full pl-10 pr-3 py-3 border border-slate-700 rounded-lg bg-slate-800 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-all"
                    placeholder="name@company.com"
                  />
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-slate-300">Password</label>
                <div className="mt-1 relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-slate-500" />
                  </div>
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="block w-full pl-10 pr-10 py-3 border border-slate-700 rounded-lg bg-slate-800 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-all"
                    placeholder="••••••••"
                  />
                  <div 
                    className="absolute inset-y-0 right-0 pr-3 flex items-center cursor-pointer"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff className="h-5 w-5 text-slate-500 hover:text-slate-300" /> : <Eye className="h-5 w-5 text-slate-500 hover:text-slate-300" />}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <input type="checkbox" className="h-4 w-4 text-cyan-500 focus:ring-cyan-500 border-slate-700 rounded bg-slate-800" />
                <label className="ml-2 block text-sm text-slate-300">Remember me</label>
              </div>
              <div className="text-sm">
                <a href="#" className="font-medium text-cyan-500 hover:text-cyan-400">Forgot password?</a>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex justify-center py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-slate-950 bg-cyan-500 hover:bg-cyan-400 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-cyan-500 focus:ring-offset-slate-900 transition-all font-bold disabled:opacity-50"
            >
              {isLoading ? 'Signing in...' : 'Sign in'}
            </button>
            
            <p className="text-center text-sm text-slate-400">
              Don't have an account?{' '}
              <button type="button" onClick={onSwitchToRegister} className="font-medium text-cyan-500 hover:text-cyan-400 focus:outline-none">
                Register here
              </button>
            </p>
          </form>
        </div>
      </div>

      <div className="hidden md:flex w-1/2 bg-slate-950 items-center justify-center p-12 relative overflow-hidden">
        <div className="absolute top-0 right-0 -mr-20 -mt-20 w-96 h-96 rounded-full bg-cyan-500/10 blur-3xl"></div>
        <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-96 h-96 rounded-full bg-blue-500/10 blur-3xl"></div>
        <div className="relative z-10 text-center space-y-6">
          <Shield className="h-24 w-24 text-cyan-500 mx-auto opacity-80" />
          <h2 className="text-4xl font-bold text-white">Detect. Investigate. Protect.</h2>
          <p className="text-lg text-slate-400 max-w-md mx-auto">
            Advanced AI-powered phishing detection and investigation system. Secure your organization's email infrastructure.
          </p>
        </div>
      </div>
    </div>
  );
}