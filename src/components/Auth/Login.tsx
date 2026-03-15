import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { LogIn } from 'lucide-react';
import ThreeBackground from '../ThreeBackground';


interface LoginProps {
  onToggleMode: () => void;
}

export default function Login({ onToggleMode }: LoginProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { signIn } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await signIn(email, password);
    } catch (err) {
      setError('Invalid credentials. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4">
      <ThreeBackground />
      <div
        className="max-w-sm w-full bg-dark-card shadow-xl rounded-lg p-4 sm:p-5 border border-white/10 z-10 relative text-base"
        style={{
          backgroundImage: "url('/assets/bg-pattern.png')",
          backgroundSize: 'cover',
          backgroundRepeat: 'no-repeat',
          backgroundPosition: 'center',
          opacity: 0.97
        }}
      >
        <div className="text-center mb-8">
          <div className="inline-block p-3 bg-primary-500 rounded-full mb-4 shadow-lg">
            <LogIn className="w-8 h-8" style={{ color: 'var(--text)' }} />
          </div>
          <h2 className="text-3xl font-bold" style={{ color: 'var(--text)' }}>Welcome Back</h2>
          <p className="mt-2" style={{ color: 'var(--text-muted)' }}>Sign in to EduConnect</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="bg-red-500/20 border border-red-500/50 text-red-200 px-4 py-3 rounded-lg">
              {error}
            </div>
          )}
          <div>
            <label htmlFor="email" className="block text-sm font-medium mb-2" style={{ color: 'var(--text)' }}>
              Email Address
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 border border-white/20 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent transition bg-dark-light"
              style={{ color: 'var(--text)', background: 'var(--bg-dark-light)' }}

            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium mb-2" style={{ color: 'var(--text)' }}>
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 border border-white/20 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent transition bg-dark-light"
              style={{ color: 'var(--text)', background: 'var(--bg-dark-light)' }}
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-primary-500 text-white py-2 rounded-lg font-semibold text-sm hover:bg-primary-600 hover:shadow-accent hover:scale-[1.01] focus:outline-none focus:ring-2 focus:ring-primary-400 focus:ring-offset-2 focus:ring-offset-[#1A1A2E] transition disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-6 text-center">
          <p style={{ color: 'var(--text-muted)' }}>
            Don't have an account?{' '}
            <button
              onClick={onToggleMode}
              className="text-primary-500 font-semibold hover:text-primary-400 hover:underline text-sm px-2 py-1"
            >
              Sign Up
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
