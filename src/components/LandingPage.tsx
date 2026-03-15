import {
  GraduationCap,
  Users,
  BookOpen,
  Video,
  TrendingUp,
  Award,
  MessageCircle,
  Calendar,
  Sun,
  Moon
} from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

interface LandingPageProps {
  onLogin: () => void;
  onSignup: () => void;
}

export default function LandingPage({ onLogin, onSignup }: LandingPageProps) {
  const { theme, toggleTheme } = useTheme();

  // You can define these in your global CSS or theme provider
  // Example tailwind / css variables:
  /*
  :root {
    --text: #f9fafb;          // light text in dark mode
    --text-muted: #9ca3af;    // muted in dark
    --text-light: #111827;    // dark text in light mode
    --bg-dark: #0f172a;
    --bg-dark-light: #1e293b;
    --bg-dark-card: #1e293b;
  }

  [data-theme="light"] {
    --text: #111827;
    --text-muted: #4b5563;
    --text-light: #111827;
    --bg-dark: #ffffff;
    --bg-dark-light: #f3f4f6;
    --bg-dark-card: #ffffff;
  }
  */

  const isDark = theme === 'dark';

  return (
    <div className={`min-h-screen transition-colors duration-500 ${isDark ? 'bg-dark' : 'bg-gray-50'}`}>

      {/* Compact Nav */}
      <nav className={`${isDark ? 'bg-dark/95 border-white/10' : 'bg-white/95 border-gray-200'} backdrop-blur-sm sticky top-0 z-50 border-b`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 bg-primary-500 rounded-lg flex items-center justify-center shadow-md">
                <GraduationCap className="w-5 h-5 text-white" />
              </div>
              <h1 className="text-xl font-bold" style={{ color: 'var(--text)' }}>
                Edu<span className="text-primary-500">Connect</span>
              </h1>
            </div>

            <div className="flex items-center gap-2 sm:gap-4">
              <a
                href="#features"
                className={`hidden md:inline px-3 py-1.5 text-sm ${isDark ? 'text-gray-300 hover:text-white' : 'text-gray-700 hover:text-gray-900'} transition font-medium`}
              >
                Features
              </a>
              <a
                href="#how"
                className={`hidden md:inline px-3 py-1.5 text-sm ${isDark ? 'text-gray-300 hover:text-white' : 'text-gray-700 hover:text-gray-900'} transition font-medium`}
              >
                How It Works
              </a>
              <a
                href="#impact"
                className={`hidden md:inline px-3 py-1.5 text-sm ${isDark ? 'text-gray-300 hover:text-white' : 'text-gray-700 hover:text-gray-900'} transition font-medium`}
              >
                Impact
              </a>

              <button
                onClick={toggleTheme}
                className={`p-2 rounded-md ${isDark ? 'text-gray-400 hover:text-white hover:bg-white/10' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'} transition`}
                aria-label="Toggle theme"
              >
                {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>

              <button
                onClick={onLogin}
                className={`px-4 py-1.5 text-sm ${isDark ? 'text-gray-300 hover:text-white' : 'text-gray-700 hover:text-gray-900'} font-medium transition`}
              >
                Sign In
              </button>

              <button
                onClick={onSignup}
                className="px-5 py-2 bg-primary-500 text-white text-sm font-semibold rounded-lg shadow-md hover:bg-primary-600 transition"
              >
                Join Now
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-24 lg:pt-28 lg:pb-32">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <div className="inline-block px-4 py-1.5 rounded bg-tag/80 text-white text-xs font-semibold tracking-wider mb-6">
              REIMAGINING ALUMNI ENGAGEMENT
            </div>

            <h2
              className="text-4xl sm:text-5xl lg:text-6xl font-bold mb-6 leading-tight"
              style={{ color: 'var(--text)' }}
            >
              Where Alumni <span className="text-primary-500">Connections</span> Come Alive
            </h2>

            <p
              className="text-lg sm:text-xl max-w-xl mb-8"
              style={{ color: 'var(--text-muted)' }}
            >
              AI-powered platform connecting students with alumni mentors. Get career guidance, join workshops, and build your professional network.
            </p>

            <div className="flex flex-wrap gap-4">
              <button
                onClick={onSignup}
                className="px-5 py-2 bg-primary-500 text-white rounded-lg font-semibold shadow-md hover:bg-primary-600 hover:shadow-lg transition text-sm"
              >
                Get Early Access
              </button>
              <button
                onClick={() => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })}
                className={`px-5 py-2 border ${isDark ? 'border-white/60 hover:bg-white/10' : 'border-gray-400 hover:bg-gray-100'} rounded-lg font-semibold transition text-sm`}
              >
                Explore Features
              </button>
            </div>
          </div>

          <div className="hidden lg:flex justify-center items-center">
            <div className={`relative w-72 h-72 rounded-full border ${isDark ? 'border-primary-500/30 bg-primary-500/5' : 'border-primary-400/30 bg-primary-100/20'} flex items-center justify-center shadow-xl`}>
              <div className="absolute inset-0 rounded-full bg-primary-500/10 animate-pulse" />
              <GraduationCap className={`w-28 h-28 ${isDark ? 'text-primary-500/70' : 'text-primary-600/70'}`} />
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-10 mt-20 pt-16 border-t border-white/10">
          <div className="text-center">
            <p className="text-4xl font-bold text-primary-500">50K+</p>
            <p className={`${isDark ? 'text-gray-400' : 'text-gray-600'} mt-2`}>Alumni Connected</p>
          </div>
          <div className="text-center">
            <p className="text-4xl font-bold text-primary-500">98%</p>
            <p className={`${isDark ? 'text-gray-400' : 'text-gray-600'} mt-2`}>Engagement Rate</p>
          </div>
          <div className="text-center">
            <p className="text-4xl font-bold text-primary-500">12K+</p>
            <p className={`${isDark ? 'text-gray-400' : 'text-gray-600'} mt-2`}>Mentorships</p>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className={`${isDark ? 'bg-dark-light' : 'bg-gray-100'} py-20`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h3 className="text-3xl font-bold mb-4" style={{ color: 'var(--text)' }}>
              Powered by AI
            </h3>
            <p className={`text-xl max-w-2xl mx-auto ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
              Intelligent features that enhance your mentorship experience
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              { icon: Video, title: 'Video Mentorship', desc: 'Connect with mentors through live video sessions' },
              { icon: MessageCircle, title: 'Real-time Chat', desc: 'Instant messaging with your mentors and peers' },
              { icon: BookOpen, title: 'Knowledge Library', desc: 'Access curated resources and career guides' },
              { icon: Calendar, title: 'Workshops & Events', desc: 'Join exclusive alumni-led workshops' },
              { icon: TrendingUp, title: 'Career Tracking', desc: 'Monitor progress and unlock new opportunities' },
              { icon: Award, title: 'Recognition & Badges', desc: 'Earn achievements and build your reputation' },
            ].map((feature, i) => {
              const Icon = feature.icon;
              return (
                <div
                  key={i}
                  className={`${isDark ? 'bg-dark-card border-white/5 hover:border-primary-500/40' : 'bg-white border-gray-200 hover:border-primary-400'} rounded-xl p-6 border hover:shadow-md transition-all duration-300`}
                >
                  <div className="w-12 h-12 bg-primary-500/20 rounded-lg flex items-center justify-center mb-4">
                    <Icon className="w-6 h-6 text-primary-500" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2" style={{ color: 'var(--text)' }}>
                    {feature.title}
                  </h3>
                  <p className={`${isDark ? 'text-gray-400' : 'text-gray-600'} text-sm leading-relaxed`}>
                    {feature.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* AI section */}
      <section id="how" className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            {/* AI Career Guidance */}
            <div className={`${isDark ? 'bg-dark-card border-white/5 hover:border-primary-500/30' : 'bg-white border-gray-200 hover:border-primary-400'} rounded-xl p-7 border hover:shadow transition`}>
              <div className="w-12 h-12 bg-primary-500/20 rounded-lg flex items-center justify-center mb-4">
                <TrendingUp className="w-6 h-6 text-primary-500" />
              </div>
              <h4 className="text-xl font-semibold mb-3" style={{ color: 'var(--text)' }}>AI Career Guidance</h4>
              <p className={`${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Get personalized career recommendations based on your skills, interests, and goals.</p>
            </div>
            {/* AI Mentor Matching */}
            <div className={`${isDark ? 'bg-dark-card border-white/5 hover:border-primary-500/30' : 'bg-white border-gray-200 hover:border-primary-400'} rounded-xl p-7 border hover:shadow transition`}>
              <div className="w-12 h-12 bg-primary-500/20 rounded-lg flex items-center justify-center mb-4">
                <Award className="w-6 h-6 text-primary-500" />
              </div>
              <h4 className="text-xl font-semibold mb-3" style={{ color: 'var(--text)' }}>AI Mentor Matching</h4>
              <p className={`${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Smart matching algorithms connect you with the most relevant mentors for your career path.</p>
            </div>
            {/* AI Meeting Summaries */}
            <div className={`${isDark ? 'bg-dark-card border-white/5 hover:border-primary-500/30' : 'bg-white border-gray-200 hover:border-primary-400'} rounded-xl p-7 border hover:shadow transition`}>
              <div className="w-12 h-12 bg-primary-500/20 rounded-lg flex items-center justify-center mb-4">
                <MessageCircle className="w-6 h-6 text-primary-500" />
              </div>
              <h4 className="text-xl font-semibold mb-3" style={{ color: 'var(--text)' }}>AI Meeting Summaries</h4>
              <p className={`${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Automatic session summaries capture key insights and action items from mentorship calls.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Ecosystem, CTA, Footer - applying the same pattern */}
      <section id="impact" className={`${isDark ? 'bg-dark-light' : 'bg-gray-100'} py-20`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h3 className="text-3xl font-bold mb-4" style={{ color: 'var(--text)' }}>
              Complete Ecosystem
            </h3>
            <p className={`text-xl ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
              Everything you need for successful mentorship
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* 1 Alumni Search */}
            <div className={`${isDark ? 'bg-dark-card border-white/5 hover:border-primary-500/20' : 'bg-white border-gray-200 hover:border-primary-400'} flex gap-4 p-6 rounded-xl border hover:shadow transition`}>
              <div className="w-8 h-8 bg-primary-500 rounded-full flex items-center justify-center text-white font-bold flex-shrink-0">1</div>
              <div>
                <h4 className="text-lg font-semibold mb-1" style={{ color: 'var(--text)' }}>Alumni Search</h4>
                <p className={`${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Find mentors by skills, company, industry, and location</p>
              </div>
            </div>
            {/* 2 Q&A Forum */}
            <div className={`${isDark ? 'bg-dark-card border-white/5 hover:border-primary-500/20' : 'bg-white border-gray-200 hover:border-primary-400'} flex gap-4 p-6 rounded-xl border hover:shadow transition`}>
              <div className="w-8 h-8 bg-primary-500 rounded-full flex items-center justify-center text-white font-bold flex-shrink-0">2</div>
              <div>
                <h4 className="text-lg font-semibold mb-1" style={{ color: 'var(--text)' }}>Q&A Forum</h4>
                <p className={`${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Ask questions and get answers from experienced alumni</p>
              </div>
            </div>
            {/* 3 Knowledge Library */}
            <div className={`${isDark ? 'bg-dark-card border-white/5 hover:border-primary-500/20' : 'bg-white border-gray-200 hover:border-primary-400'} flex gap-4 p-6 rounded-xl border hover:shadow transition`}>
              <div className="w-8 h-8 bg-primary-500 rounded-full flex items-center justify-center text-white font-bold flex-shrink-0">3</div>
              <div>
                <h4 className="text-lg font-semibold mb-1" style={{ color: 'var(--text)' }}>Knowledge Library</h4>
                <p className={`${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Access career guides, resources, and learning materials</p>
              </div>
            </div>
            {/* 4 Events & Workshops */}
            <div className={`${isDark ? 'bg-dark-card border-white/5 hover:border-primary-500/20' : 'bg-white border-gray-200 hover:border-primary-400'} flex gap-4 p-6 rounded-xl border hover:shadow transition`}>
              <div className="w-8 h-8 bg-primary-500 rounded-full flex items-center justify-center text-white font-bold flex-shrink-0">4</div>
              <div>
                <h4 className="text-lg font-semibold mb-1" style={{ color: 'var(--text)' }}>Events & Workshops</h4>
                <p className={`${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Join live workshops and webinars hosted by alumni</p>
              </div>
            </div>
            {/* 5 Job Portal */}
            <div className={`${isDark ? 'bg-dark-card border-white/5 hover:border-primary-500/20' : 'bg-white border-gray-200 hover:border-primary-400'} flex gap-4 p-6 rounded-xl border hover:shadow transition`}>
              <div className="w-8 h-8 bg-primary-500 rounded-full flex items-center justify-center text-white font-bold flex-shrink-0">5</div>
              <div>
                <h4 className="text-lg font-semibold mb-1" style={{ color: 'var(--text)' }}>Job Portal</h4>
                <p className={`${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Discover internships and job opportunities</p>
              </div>
            </div>
            {/* 6 Rating System */}
            <div className={`${isDark ? 'bg-dark-card border-white/5 hover:border-primary-500/20' : 'bg-white border-gray-200 hover:border-primary-400'} flex gap-4 p-6 rounded-xl border hover:shadow transition`}>
              <div className="w-8 h-8 bg-primary-500 rounded-full flex items-center justify-center text-white font-bold flex-shrink-0">6</div>
              <div>
                <h4 className="text-lg font-semibold mb-1" style={{ color: 'var(--text)' }}>Rating System</h4>
                <p className={`${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Rate mentors and build reputation scores</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h3 className="text-4xl font-bold mb-6" style={{ color: 'var(--text)' }}>
            Ready to Get Started?
          </h3>
          <p className={`text-xl mb-8 ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>Join thousands of students and alumni building meaningful mentorship connections</p>
          <div className="flex flex-wrap gap-4 justify-center">
            <button
              onClick={onSignup}
              className="px-5 py-2 bg-primary-500 text-white rounded-lg font-semibold shadow-md hover:bg-primary-600 transition text-sm"
            >
              Create Account
            </button>
            <button
              onClick={onLogin}
              className={`px-5 py-2 border ${isDark ? 'border-white/60 text-white hover:bg-white/10' : 'border-gray-400 text-gray-700 hover:bg-gray-100'} rounded-lg font-semibold transition text-sm`}
            >
              Sign In
            </button>
          </div>
        </div>
      </section>

      {/* Footer Section */}
      <footer className={`${isDark ? 'bg-dark-card border-white/10' : 'bg-gray-100 border-gray-200'} border-t py-12`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <GraduationCap className="w-8 h-8 text-primary-500" />
                <span className="text-xl font-bold" style={{ color: 'var(--text)' }}>EduConnect</span>
              </div>
              <p className={`${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Building bridges between students and alumni for lifelong learning and career growth.</p>
            </div>
            <div>
              <h4 className="font-bold mb-4" style={{ color: 'var(--text)' }}>Platform</h4>
              <ul className={`space-y-2 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                <li>Find Mentors</li>
                <li>Knowledge Library</li>
                <li>Events</li>
                <li>Opportunities</li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold mb-4" style={{ color: 'var(--text)' }}>Community</h4>
              <ul className={`space-y-2 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                <li>Q&amp;A Forum</li>
                <li>Chat</li>
                <li>Workshops</li>
                <li>Success Stories</li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold mb-4" style={{ color: 'var(--text)' }}>Company</h4>
              <ul className={`space-y-2 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                <li>About Us</li>
                <li>Contact</li>
                <li>Privacy Policy</li>
                <li>Terms of Service</li>
              </ul>
            </div>
          </div>
          <div className={`border-t mt-10 pt-8 text-center ${isDark ? 'border-white/10 text-gray-400' : 'border-gray-200 text-gray-600'}`}>
            <p>&copy; 2024 EduConnect. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}