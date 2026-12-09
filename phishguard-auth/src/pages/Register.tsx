import { useState } from 'react';
import { Mail, Lock, Eye, EyeOff, Shield, User, CheckCircle2, Circle } from 'lucide-react';

interface RegisterProps {
  onSwitchToLogin: () => void;
}

export default function Register({ onSwitchToLogin }: RegisterProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({ full_name: '', email: '', password: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const password = formData.password;
  const hasLength = password.length >= 8;
  const hasNumber = /\d/.test(password);
  const hasSymbol = /[!@#$%^&*(),.?":{}|<>]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const strengthScore = [hasLength, hasNumber, hasSymbol, hasUpper].filter(Boolean).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    // Basic Validation
    if (!formData.full_name || !formData.email || !formData.password) {
      return setError('Please fill all fields');
    }
    if (formData.password !== formData.confirmPassword) {
      return setError('Passwords do not match');
    }
    if (strengthScore < 4) {
      return setError('Please create a stronger password');
    }

    setIsLoading(true);
    try {
      const res = await fetch('http://127.0.0.1:8000/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: formData.full_name,
          email: formData.email,
          password: formData.password
        }),
      });
      
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.detail || 'Registration failed');
      }
      
      setSuccess('Account created successfully! Redirecting to login...');
      setTimeout(() => onSwitchToLogin(), 2000); // 2 seconds baad login par le jaye
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-950 font-sans">
      <div className="w-full md:w-1/2 flex items-center justify-center p-8 bg-slate-900 border-r border-slate-800">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center">
            <div className="flex justify-center items-center gap-2 mb-2">
              <Shield className="h-10 w-10 text-cyan-500" />
              <h1 className="text-3xl font-bold text-white tracking-wider">PhishGuard AI</h1>
            </div>
            <p className="text-slate-400">Create a new account</p>
          </div>

          <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
            {error && <div className="p-3 bg-red-500/10 border border-red-500 text-red-500 rounded-lg text-sm">{error}</div>}
            {success && <div className="p-3 bg-green-500/10 border border-green-500 text-green-500 rounded-lg text-sm">{success}</div>}

            <div>
              <label className="text-sm font-medium text-slate-300">Full Name</label>
              <div className="mt-1 relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <User className="h-5 w-5 text-slate-500" />
                </div>
                <input
                  type="text"
                  value={formData.full_name}
                  onChange={(e) => setFormData({...formData, full_name: e.target.value})}
                  className="block w-full pl-10 pr-3 py-3 border border-slate-700 rounded-lg bg-slate-800 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-all"
                  placeholder="John Doe"
                />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-slate-300">Email address</label>
              <div className="mt-1 relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-slate-500" />
                </div>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({...formData, email: e.target.value})}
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
                  value={formData.password}
                  onChange={(e) => setFormData({...formData, password: e.target.value})}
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

            <div>
              <label className="text-sm font-medium text-slate-300">Confirm Password</label>
              <div className="mt-1 relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-slate-500" />
                </div>
                <input
                  type="password"
                  value={formData.confirmPassword}
                  onChange={(e) => setFormData({...formData, confirmPassword: e.target.value})}
                  className="block w-full pl-10 pr-3 py-3 border border-slate-700 rounded-lg bg-slate-800 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-all"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <div className="space-y-2 mt-2">
              <div className="flex gap-1 h-1.5">
                <div className={`flex-1 rounded-full ${strengthScore >= 1 ? 'bg-red-500' : 'bg-slate-700'}`}></div>
                <div className={`flex-1 rounded-full ${strengthScore >= 2 ? 'bg-yellow-500' : 'bg-slate-700'}`}></div>
                <div className={`flex-1 rounded-full ${strengthScore >= 3 ? 'bg-blue-500' : 'bg-slate-700'}`}></div>
                <div className={`flex-1 rounded-full ${strengthScore >= 4 ? 'bg-green-500' : 'bg-slate-700'}`}></div>
              </div>
              <div className="grid grid-cols-2 gap-1 text-xs text-slate-400">
                <div className="flex items-center gap-1">{hasLength ? <CheckCircle2 className="h-3 w-3 text-green-500" /> : <Circle className="h-3 w-3" />} 8+ characters</div>
                <div className="flex items-center gap-1">{hasUpper ? <CheckCircle2 className="h-3 w-3 text-green-500" /> : <Circle className="h-3 w-3" />} Uppercase letter</div>
                <div className="flex items-center gap-1">{hasNumber ? <CheckCircle2 className="h-3 w-3 text-green-500" /> : <Circle className="h-3 w-3" />} Number</div>
                <div className="flex items-center gap-1">{hasSymbol ? <CheckCircle2 className="h-3 w-3 text-green-500" /> : <Circle className="h-3 w-3" />} Special character</div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex justify-center py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-slate-950 bg-cyan-500 hover:bg-cyan-400 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-cyan-500 focus:ring-offset-slate-900 transition-all font-bold mt-2 disabled:opacity-50"
            >
              {isLoading ? 'Registering...' : 'Register'}
            </button>
            
            <p className="text-center text-sm text-slate-400">
              Already have an account?{' '}
              <button type="button" onClick={onSwitchToLogin} className="font-medium text-cyan-500 hover:text-cyan-400 focus:outline-none">
                Sign in here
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
            Join PhishGuard AI to secure your organization against advanced phishing threats.
          </p>
        </div>
      </div>
    </div>
  );
}