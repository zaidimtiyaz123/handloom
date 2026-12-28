import React, { useState, useEffect } from 'react';
import { User as UserIcon, Shield, X, LogIn, UserPlus, AlertCircle, Lock } from 'lucide-react';
import { User } from '../types';
import { ApiService } from '../services/api';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
  onLogin: (user: User) => void;
  onLogout: () => void;
  notice?: string | null;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onLogin,
  onLogout,
  notice,
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'bootstrap'>('login');
  const [adminExists, setAdminExists] = useState<boolean>(true);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Exclude<User['role'], 'Admin'>>('Customer');
  const [region, setRegion] = useState('');
  const [passcode, setPasscode] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      ApiService.getBootstrapStatus().then((res) => {
        setAdminExists(res.adminExists);
      });
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Please enter both email and password.');
      return;
    }
    setIsSubmitting(true);
    const res = await ApiService.login(email.trim(), password);
    setIsSubmitting(false);
    if (!res.success || !res.user) {
      setError(res.error || 'Invalid email or password.');
      return;
    }
    onLogin(res.user);
    setPassword('');
    onClose();
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !email.trim() || password.length < 8) {
      setError('Enter your name, valid email, and a password of at least 8 characters.');
      return;
    }
    setIsSubmitting(true);
    const res = await ApiService.register({
      name: name.trim(),
      email: email.trim(),
      password,
      role,
      region: region.trim() || undefined,
    });
    setIsSubmitting(false);
    if (!res.success || !res.user) {
      setError(res.error || 'Registration failed.');
      return;
    }
    onLogin(res.user);
    setPassword('');
    onClose();
  };

  const handleBootstrapAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !email.trim() || password.length < 10) {
      setError('Admin setup requires name, email, and a password of at least 10 characters.');
      return;
    }
    setIsSubmitting(true);
    const res = await ApiService.bootstrapAdmin({
      name: name.trim(),
      email: email.trim(),
      password,
      passcode: passcode.trim() || undefined,
    });
    setIsSubmitting(false);
    if (!res.success || !res.user) {
      setError(res.error || 'Administrator setup failed.');
      return;
    }
    setAdminExists(true);
    onLogin(res.user);
    setPassword('');
    setPasscode('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-fadeIn">
      <div className="bg-[#FAF5EE] rounded-2xl max-w-md w-full flex flex-col overflow-hidden border border-[#C9A24B] shadow-2xl max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="px-5 py-4 bg-[#4A1020] text-[#FAF5EE] flex items-center justify-between border-b border-[#C9A24B]/30">
          <div>
            <h3 className="font-serif text-base font-bold text-[#E3C77E] flex items-center space-x-2">
              <Lock className="w-4 h-4 text-[#C9A24B]" />
              <span>Account Sign In</span>
            </h3>
            <p className="text-[11px] text-[#E4D3B0]/80">
              Authenticated access for members and administrators
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#E3C77E] hover:bg-[#380C16] cursor-pointer"
            aria-label="Close sign in dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Optional contextual notice */}
        {notice && (
          <div className="px-5 py-2.5 bg-amber-50 border-b border-amber-200 text-xs text-amber-900 flex items-start gap-2">
            <Shield className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        {/* Current signed-in user */}
        {currentUser && (
          <div className="px-5 py-3 bg-[#F5EBDD] border-b border-[#E4D3B0] flex items-center justify-between gap-3 text-xs">
            <div className="min-w-0">
              <p className="font-semibold text-[#4A1020] truncate">Signed in: {currentUser.name}</p>
              <p className="text-[11px] text-[#7A6656] truncate">
                {currentUser.role} &bull; {currentUser.email}
              </p>
            </div>
            <button
              onClick={async () => {
                await ApiService.logout();
                onLogout();
                onClose();
              }}
              className="px-3 py-1.5 rounded-lg bg-red-100 text-red-800 font-semibold hover:bg-red-200 transition-colors cursor-pointer shrink-0"
            >
              Sign Out
            </button>
          </div>
        )}

        <div className="p-5 space-y-4">
          {/* Tabs */}
          <div className="flex rounded-xl bg-[#F5EBDD] p-1 border border-[#E4D3B0] text-xs font-semibold">
            <button
              type="button"
              onClick={() => { setMode('login'); setError(null); }}
              className={`flex-1 py-2 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition ${
                mode === 'login' ? 'bg-[#4A1020] text-[#E3C77E]' : 'text-[#5B4535] hover:text-[#4A1020]'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setError(null); }}
              className={`flex-1 py-2 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition ${
                mode === 'register' ? 'bg-[#4A1020] text-[#E3C77E]' : 'text-[#5B4535] hover:text-[#4A1020]'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              Create Account
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[#4A1020] mb-1">Email</label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full p-2.5 border border-[#D4C3A3] rounded-xl bg-white text-[#2B1A14] focus:outline-none focus:ring-2 focus:ring-[#4A1020]/30"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#4A1020] mb-1">Password</label>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full p-2.5 border border-[#D4C3A3] rounded-xl bg-white text-[#2B1A14] focus:outline-none focus:ring-2 focus:ring-[#4A1020]/30"
                />
              </div>
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 bg-[#4A1020] text-[#E3C77E] font-bold rounded-xl hover:bg-[#551325] transition cursor-pointer disabled:opacity-60"
              >
                {isSubmitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[#4A1020] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="w-full p-2.5 border border-[#D4C3A3] rounded-xl bg-white text-[#2B1A14]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#4A1020] mb-1">Email</label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full p-2.5 border border-[#D4C3A3] rounded-xl bg-white text-[#2B1A14]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#4A1020] mb-1">Password (min. 8 characters)</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="w-full p-2.5 border border-[#D4C3A3] rounded-xl bg-white text-[#2B1A14]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-[#4A1020] mb-1">Account Role</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as Exclude<User['role'], 'Admin'>)}
                    className="w-full p-2.5 border border-[#D4C3A3] rounded-xl bg-white text-[#2B1A14] font-medium"
                  >
                    <option value="Customer">Customer</option>
                    <option value="Designer">Saree Designer</option>
                    <option value="Weaver">Master Weaver</option>
                    <option value="Cooperative">Handloom Cooperative</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#4A1020] mb-1">Region (Optional)</label>
                  <input
                    type="text"
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    placeholder="e.g. Mysore"
                    className="w-full p-2.5 border border-[#D4C3A3] rounded-xl bg-white text-[#2B1A14]"
                  />
                </div>
              </div>
              <p className="text-[11px] text-[#7A6656]">
                Administrator accounts cannot be created through public registration.
              </p>
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 bg-[#4A1020] text-[#E3C77E] font-bold rounded-xl hover:bg-[#551325] transition cursor-pointer disabled:opacity-60"
              >
                {isSubmitting ? 'Creating account...' : 'Create Account'}
              </button>
            </form>
          )}

          {mode === 'bootstrap' && !adminExists && (
            <form onSubmit={handleBootstrapAdmin} className="space-y-3 text-xs">
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
                No administrator exists yet on this server. Create the initial administrator account.
              </div>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Administrator Name"
                className="w-full p-2.5 border border-[#D4C3A3] rounded-xl bg-white text-[#2B1A14]"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@yourdomain.org"
                className="w-full p-2.5 border border-[#D4C3A3] rounded-xl bg-white text-[#2B1A14]"
              />
              <input
                type="password"
                required
                minLength={10}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min. 10 characters)"
                className="w-full p-2.5 border border-[#D4C3A3] rounded-xl bg-white text-[#2B1A14]"
              />
              <input
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Bootstrap passcode (if configured on server)"
                className="w-full p-2.5 border border-[#D4C3A3] rounded-xl bg-white text-[#2B1A14]"
              />
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 bg-[#4A1020] text-[#E3C77E] font-bold rounded-xl hover:bg-[#551325] transition cursor-pointer disabled:opacity-60"
              >
                {isSubmitting ? 'Setting up...' : 'Initialize Administrator'}
              </button>
            </form>
          )}

          {!adminExists && mode !== 'bootstrap' && (
            <div className="pt-2 border-t border-[#E4D3B0] text-center">
              <button
                type="button"
                onClick={() => { setMode('bootstrap'); setError(null); }}
                className="text-[11px] font-semibold text-[#7A6656] hover:text-[#4A1020] underline cursor-pointer inline-flex items-center gap-1"
              >
                <Shield className="w-3 h-3" />
                First-run administrator setup
              </button>
            </div>
          )}

          <div className="pt-2 border-t border-[#E4D3B0] flex items-center gap-1.5 text-[11px] text-[#7A6656]">
            <UserIcon className="w-3.5 h-3.5 shrink-0" />
            <span>Your saved designs remain stored locally in your browser.</span>
          </div>
        </div>
      </div>
    </div>
  );
};
