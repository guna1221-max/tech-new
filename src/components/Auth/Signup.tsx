import { useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import {
  UserPlus,
  GraduationCap,
  Briefcase,
  Shield,
} from "lucide-react";

import ThreeBackground from "../ThreeBackground";

interface SignupProps {
  onToggleMode: () => void;
}

export default function Signup({ onToggleMode }: SignupProps) {
  const { signUp } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<"student" | "alumni" | "admin">("student");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await signUp(email, password, fullName, role);
      setSuccess(true);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Signup failed. Try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  /* SUCCESS SCREEN */

  if (success) {
    return (
      <div className="relative min-h-screen flex items-center justify-center px-4">
        <ThreeBackground />

        <div
          className="max-w-sm w-full bg-dark-card border border-white/10 rounded-lg shadow-xl p-4 sm:p-5 text-center z-10 text-base"
          style={{
            backgroundImage: "url('/assets/bg-pattern.png')",
            backgroundSize: 'cover',
            backgroundRepeat: 'no-repeat',
            backgroundPosition: 'center',
            opacity: 0.97
          }}
        >
          <div className="inline-block p-3 bg-primary-500 rounded-full mb-4">
            <UserPlus className="w-8 h-8" style={{ color: 'var(--text)' }} />
          </div>

          <h2 className="text-2xl font-bold mb-4" style={{ color: 'var(--text)' }}>
            Account Created!
          </h2>

          <p className="mb-6" style={{ color: 'var(--text-muted)' }}>
            Your account has been successfully created.
          </p>

          <button
            onClick={onToggleMode}
            className="w-full bg-primary-500 text-white py-3 rounded-lg font-semibold hover:bg-primary-600 hover:shadow-accent hover:scale-[1.01] transition"
          >
            Go to Sign In
          </button>
        </div>
      </div>
    );
  }

  /* SIGNUP FORM */

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-10">
      <ThreeBackground />

      <div
        className="max-w-sm w-full bg-dark-card backdrop-blur-lg rounded-lg shadow-xl p-4 sm:p-5 border border-white/10 z-10 text-base"
        style={{
          backgroundImage: "url('/assets/bg-pattern.png')",
          backgroundSize: 'cover',
          backgroundRepeat: 'no-repeat',
          backgroundPosition: 'center',
          opacity: 0.97
        }}
      >

        {/* Header */}

        <div className="text-center mb-8">
          <div className="inline-block p-3 bg-primary-500 rounded-full mb-4 shadow-lg">
            <UserPlus className="w-8 h-8" style={{ color: 'var(--text)' }} />
          </div>

          <h2 className="text-3xl font-bold" style={{ color: 'var(--text)' }}>
            Join EduConnect
          </h2>

          <p className="mt-2" style={{ color: 'var(--text-muted)' }}>
            Create your account
          </p>
        </div>

        {/* FORM */}

        <form onSubmit={handleSubmit} className="space-y-6">

          {error && (
            <div className="bg-red-500/20 border border-red-500/50 text-red-200 px-4 py-3 rounded-lg">
              {error}
            </div>
          )}

          {/* ROLE */}

          <div>
            <label className="block text-sm font-medium mb-3" style={{ color: 'var(--text)' }}>
              I am a
            </label>

            <div className="grid grid-cols-3 gap-3">

              {/* STUDENT */}

              <button
                type="button"
                onClick={() => setRole("student")}
                className={`p-4 border rounded-lg flex flex-col items-center gap-2 transition ${
                  role === "student"
                    ? "border-primary-500 bg-primary-500/20"
                    : "border-white/20 hover:border-white/40"
                }`}
              >
                <GraduationCap className="w-7 h-7" style={{ color: 'var(--text)' }} />
                <span className="text-sm font-semibold" style={{ color: 'var(--text)' }}>Student</span>
              </button>

              {/* ALUMNI */}

              <button
                type="button"
                onClick={() => setRole("alumni")}
                className={`p-4 border rounded-lg flex flex-col items-center gap-2 transition ${
                  role === "alumni"
                    ? "border-primary-500 bg-primary-500/20"
                    : "border-white/20 hover:border-white/40"
                }`}
              >
                <Briefcase className="w-7 h-7" style={{ color: 'var(--text)' }} />
                <span className="text-sm font-semibold" style={{ color: 'var(--text)' }}>Alumni</span>
              </button>

              {/* ADMIN */}

              <button
                type="button"
                onClick={() => setRole("admin")}
                className={`p-4 border rounded-lg flex flex-col items-center gap-2 transition ${
                  role === "admin"
                    ? "border-primary-500 bg-primary-500/20"
                    : "border-white/20 hover:border-white/40"
                }`}
              >
                <Shield className="w-7 h-7" style={{ color: 'var(--text)' }} />
                <span className="text-sm font-semibold" style={{ color: 'var(--text)' }}>Admin</span>
              </button>

            </div>
          </div>

          {/* NAME */}

          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: 'var(--text)' }}>
              Full Name
            </label>

            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="John Doe"
              className="w-full px-4 py-3 border border-white/20 rounded-lg focus:ring-2 focus:ring-primary-500 bg-dark-light"
              style={{ color: 'var(--text)', background: 'var(--bg-dark-light)' }}
              placeholder="John Doe"
            />
          </div>

          {/* EMAIL */}

          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: 'var(--text)' }}>
              Email
            </label>

            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@email.com"
              className="w-full px-4 py-3 border border-white/20 rounded-lg focus:ring-2 focus:ring-primary-500 bg-dark-light"
              style={{ color: 'var(--text)', background: 'var(--bg-dark-light)' }}
              placeholder="you@email.com"
            />
          </div>

          {/* PASSWORD */}

          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: 'var(--text)' }}>
              Password
            </label>

            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="******"
              className="w-full px-4 py-3 border border-white/20 rounded-lg focus:ring-2 focus:ring-primary-500 bg-dark-light"
              style={{ color: 'var(--text)', background: 'var(--bg-dark-light)' }}
              placeholder="******"
            />

            <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
              Minimum 6 characters
            </p>
          </div>

          {/* BUTTON */}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-primary-500 text-white py-3 rounded-lg font-semibold hover:bg-primary-600 hover:shadow-accent hover:scale-[1.01] transition disabled:opacity-50 disabled:hover:scale-100"
          >
            {loading ? "Creating Account..." : "Create Account"}
          </button>

        </form>

        {/* LOGIN LINK */}

        <div className="mt-6 text-center">
          <p style={{ color: 'var(--text-muted)' }}>
            Already have an account?
            <button
              onClick={onToggleMode}
              className="text-primary-500 font-semibold ml-2 hover:text-primary-400 hover:underline"
            >
              Sign In
            </button>
          </p>
        </div>

      </div>
    </div>
  );
}