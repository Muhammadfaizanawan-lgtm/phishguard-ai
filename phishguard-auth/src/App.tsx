import { useState } from 'react';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import OTPScreen from './pages/OTPScreen';

function App() {
  const [view, setView] = useState<'login' | 'register' | 'otp' | 'dashboard'>('login');
  const [userName, setUserName] = useState('');
  const [pendingEmail, setPendingEmail] = useState('');

  const handleLoginInitiated = (email: string) => {
    setPendingEmail(email);
    setView('otp');
  };

  const handleOTPSuccess = (name: string) => {
    setUserName(name);
    setView('dashboard');
  };

  const handleLogout = () => {
    localStorage.removeItem('phishguard_token');
    localStorage.removeItem('phishguard_user');
    setView('login');
  };

  return (
    <>
      {view === 'login' && (
        <Login 
          onSwitchToRegister={() => setView('register')} 
          onLoginInitiated={handleLoginInitiated} 
        />
      )}
      {view === 'register' && (
        <Register onSwitchToLogin={() => setView('login')} />
      )}
      {view === 'otp' && (
        <OTPScreen 
          email={pendingEmail} 
          onVerifySuccess={handleOTPSuccess} 
          onBack={() => setView('login')} 
        />
      )}
      {view === 'dashboard' && (
        <Dashboard userName={userName} onLogout={handleLogout} />
      )}
    </>
  );
}

export default App;