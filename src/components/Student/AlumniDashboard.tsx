import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  Home, Users, MessageCircle, Video, BookOpen, Calendar,
  Briefcase, HelpCircle, User, LogOut, Bell, Sun, Moon,
  Plus, Edit3, Trash2, Clock, MapPin, CheckCircle, Star,
  Brain, Sparkles, TrendingUp, Target, Award, Zap,
  UserCheck, ChevronRight, RefreshCw, X, Send,
  Shield, Bot, AlertTriangle, Eye, Globe, Wifi,
} from 'lucide-react';
import VideoCall from '../VideoCall/VideoCall';
import Forum from '../Forum/Forum';

// ── Types ─────────────────────────────────────────────────────────────────────

interface Workshop {
  id: string;
  host_id: string;
  title: string;
  description: string;
  topic: string;
  scheduled_at: string;
  duration_minutes: number;
  max_participants: number;
  registered_count: number;
  status: 'upcoming' | 'live' | 'completed';
  tags: string[];
  meeting_link?: string;
  aiSuggested?: boolean;
}

interface MentorshipMatch {
  student_id: string;
  student_name: string;
  student_department: string;
  student_skills: string[];
  student_goals: string;
  matchScore: number;
  matchReasons: string[];
  matchCategory: 'perfect' | 'strong' | 'good' | 'potential';
  status: 'pending' | 'accepted' | 'declined';
  isOnline?: boolean;
}

interface AlumniStats {
  totalMentees: number;
  workshopsHosted: number;
  avgRating: number;
  totalSessions: number;
  forumAnswers: number;
}

// ── ML Workshop Suggestions ───────────────────────────────────────────────────

async function getMLWorkshopSuggestions(alumniProfile: any, existingWorkshops: Workshop[]): Promise<{
  title: string;
  topic: string;
  description: string;
  suggestedDate: string;
  expectedAttendees: number;
  reason: string;
}[]> {
  const prompt = `You are an ML system suggesting workshops for an alumni mentor on an educational platform.

Alumni Profile:
- Name: ${alumniProfile?.full_name}
- Job: ${alumniProfile?.job_title} at ${alumniProfile?.company}
- Industry: ${alumniProfile?.industry}
- Skills: ${(alumniProfile?.skills || []).join(', ')}
- Years Experience: ${alumniProfile?.years_of_experience}

Existing workshops: ${existingWorkshops.map(w => w.title).join(', ') || 'None yet'}

Suggest 3 highly relevant workshops this alumni should conduct based on their expertise. 
Return ONLY valid JSON array (no markdown):
[
  {
    "title": "Workshop title",
    "topic": "Topic category",
    "description": "2-sentence description of what students will learn",
    "suggestedDate": "2-3 weeks from now (ISO date string)",
    "expectedAttendees": 25,
    "reason": "Why this workshop fits their expertise"
  }
]`;

  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 600,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    const data = await res.json();
    const text = (data.content as any[])?.map((b: any) => b.text || '').join('') || '';
    return JSON.parse(text.replace(/```json|```/g, '').trim());
  } catch { return []; }
}

async function getMLMentorshipMatches(alumniProfile: any): Promise<MentorshipMatch[]> {
  try {
    const { data: students } = await supabase
      .from('student_profiles')
      .select(`id, user_id, department, year_of_study, skills, career_goals,
               profiles:user_id (full_name, email)`)
      .limit(20);

    if (!students?.length) return [];

    const prompt = `ML mentorship matching engine. Match this alumni with students.

Alumni: ${JSON.stringify({
  skills: alumniProfile?.skills || [],
  industry: alumniProfile?.industry,
  job_title: alumniProfile?.job_title,
  expertise: alumniProfile?.expertise_areas || [],
})}

Students: ${JSON.stringify(students.map((s: any) => ({
  id: s.id,
  name: s.profiles?.full_name,
  dept: s.department,
  year: s.year_of_study,
  skills: s.skills || [],
  goals: s.career_goals || '',
})))}

Return ONLY JSON array sorted by match score:
[{
  "student_id": "id",
  "student_name": "name",
  "student_department": "dept",
  "student_skills": ["skill"],
  "student_goals": "goals",
  "matchScore": 88,
  "matchReasons": ["Reason 1", "Reason 2"],
  "matchCategory": "perfect"
}]

Include top 8 matches only.`;

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 800,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    const data = await res.json();
    const text = (data.content as any[])?.map((b: any) => b.text || '').join('') || '';
    const matches = JSON.parse(text.replace(/```json|```/g, '').trim());
    return matches.map((m: any) => ({ ...m, status: 'pending' as const }));
  } catch { return []; }
}

// ── Match Badge ───────────────────────────────────────────────────────────────

function MatchBadge({ cat, score }: { cat: string; score: number }) {
  const cfg = {
    perfect: 'bg-emerald-50 border-emerald-200 text-emerald-700',
    strong:  'bg-blue-50 border-blue-200 text-blue-700',
    good:    'bg-amber-50 border-amber-200 text-amber-700',
    potential:'bg-slate-50 border-slate-200 text-slate-600',
  }[cat] || 'bg-slate-50 border-slate-200 text-slate-600';

  const label = { perfect: '⚡ Perfect', strong: '🎯 Strong', good: '✓ Good', potential: '◎ Potential' }[cat] || cat;

  return (
    <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border font-semibold ${cfg}`}>
      {label} {score}%
    </span>
  );
}

// ── Workshop Form Modal ───────────────────────────────────────────────────────

function WorkshopForm({ initial, onSave, onClose }: {
  initial?: Partial<Workshop>;
  onSave: (data: Partial<Workshop>) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState({
    title: initial?.title || '',
    description: initial?.description || '',
    topic: initial?.topic || '',
    scheduled_at: initial?.scheduled_at?.slice(0, 16) || '',
    duration_minutes: initial?.duration_minutes || 60,
    max_participants: initial?.max_participants || 30,
    tags: (initial?.tags || []).join(', '),
  });

  const set = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }));

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-lg
                      border border-slate-200 dark:border-slate-700 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-700">
          <h3 className="font-semibold text-slate-900 dark:text-white">
            {initial?.id ? 'Edit Workshop' : 'Create Workshop'}
          </h3>
          <button onClick={onClose}><X className="w-5 h-5 text-slate-400 hover:text-slate-600" /></button>
        </div>
        <div className="p-5 space-y-3">
          <input value={form.title} onChange={e => set('title', e.target.value)}
            placeholder="Workshop title"
            className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500" />
          <textarea value={form.description} onChange={e => set('description', e.target.value)}
            placeholder="What will students learn?" rows={3}
            className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none" />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Date & Time</label>
              <input type="datetime-local" value={form.scheduled_at} onChange={e => set('scheduled_at', e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500" />
            </div>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Duration (min)</label>
              <input type="number" value={form.duration_minutes} onChange={e => set('duration_minutes', +e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Topic</label>
              <input value={form.topic} onChange={e => set('topic', e.target.value)} placeholder="e.g. Machine Learning"
                className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500" />
            </div>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Max Participants</label>
              <input type="number" value={form.max_participants} onChange={e => set('max_participants', +e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500" />
            </div>
          </div>
          <input value={form.tags} onChange={e => set('tags', e.target.value)}
            placeholder="Tags (comma separated)"
            className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500" />
          <button
            onClick={() => onSave({ ...form, tags: form.tags.split(',').map(t => t.trim()).filter(Boolean) })}
            disabled={!form.title || !form.scheduled_at}
            className="w-full py-2.5 bg-primary-600 hover:bg-primary-700 disabled:opacity-40
                       text-white font-semibold rounded-xl transition"
          >
            {initial?.id ? 'Save Changes' : 'Create Workshop'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main AlumniDashboard ──────────────────────────────────────────────────────

export default function AlumniDashboard() {
  const { profile, signOut } = useAuth();
  const { theme, toggleTheme } = (window as any).useTheme?.() || { theme: 'dark', toggleTheme: () => {} };
  const [activeTab, setActiveTab] = useState('home');
  const [showProfile, setShowProfile] = useState(false);

  // Video
  const [videoTarget, setVideoTarget] = useState<any>(null);

  const navigation = [
    { id: 'home',       name: 'Dashboard',      icon: Home },
    { id: 'mentorship', name: 'ML Matches',      icon: Brain },
    { id: 'workshops',  name: 'Workshops',       icon: Calendar },
    { id: 'forum',      name: 'Q&A Forum',       icon: HelpCircle },
    { id: 'chat',       name: 'Messages',        icon: MessageCircle },
    { id: 'students',   name: 'My Mentees',      icon: Users },
  ];

  const renderContent = () => {
    switch (activeTab) {
      case 'home':       return <AlumniHome setVideoTarget={setVideoTarget} />;
      case 'mentorship': return <MLMentorshipMatches setVideoTarget={setVideoTarget} />;
      case 'workshops':  return <WorkshopManager />;
      case 'forum':      return <Forum />;
      default:           return <AlumniHome setVideoTarget={setVideoTarget} />;
    }
  };

  return (
    <div className="min-h-screen bg-dark flex transition-colors duration-500">
      {/* Sidebar */}
      <aside className="w-64 bg-dark-card shadow-lg fixed h-full backdrop-blur-md border-r border-white/10">
        <div className="p-6 border-b border-white/10">
          <h1 className="text-2xl font-bold text-white">Edu<span className="text-primary-500">Connect</span></h1>
          <p className="text-sm text-gray-400 mt-1">Alumni Portal</p>
        </div>
        <nav className="p-4 space-y-2">
          {navigation.map(item => {
            const Icon = item.icon;
            return (
              <button key={item.id} onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg font-semibold transition
                  focus:outline-none focus:ring-2 focus:ring-primary-400
                  ${activeTab === item.id
                    ? 'bg-primary-100 text-primary-700 shadow-md border border-primary-300'
                    : 'text-gray-300 hover:bg-primary-900/20 hover:text-primary-300'
                  }`}
                style={{ minHeight: 40 }}>
                <Icon className="w-5 h-5" />
                <span className="font-medium">{item.name}</span>
              </button>
            );
          })}
        </nav>
        <div className="absolute bottom-0 w-64 p-4 border-t border-white/10 bg-dark-light">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-full bg-primary-600 flex items-center justify-center text-white font-semibold shadow-lg">
              {profile?.full_name?.charAt(0) || 'A'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-white truncate">{profile?.full_name}</p>
              <p className="text-xs text-gray-400 truncate">{profile?.email}</p>
            </div>
          </div>
          <button onClick={signOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg transition text-sm">
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 ml-64 p-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-3xl font-bold text-slate-900 dark:text-white">
                {navigation.find(n => n.id === activeTab)?.name || 'Dashboard'}
              </h2>
            </div>
            <button className="p-3 rounded-full hover:bg-primary-50 dark:hover:bg-slate-800 transition relative">
              <Bell className="w-6 h-6 text-primary-700 dark:text-slate-200" />
              <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full" />
            </button>
          </div>
          {renderContent()}
        </div>
      </main>

      {videoTarget && (
        <VideoCall
          participant={videoTarget}
          onClose={() => setVideoTarget(null)}
          onEnd={(dur) => console.log('Call ended, duration:', dur)}
        />
      )}
    </div>
  );
}

// ── Alumni Home ───────────────────────────────────────────────────────────────

function AlumniHome({ setVideoTarget }: { setVideoTarget: (t: any) => void }) {
  const { profile } = useAuth();
  const [stats, setStats] = useState<AlumniStats>({
    totalMentees: 0, workshopsHosted: 0, avgRating: 0, totalSessions: 0, forumAnswers: 0,
  });

  useEffect(() => { loadStats(); }, []);

  const loadStats = async () => {
    if (!profile) return;
    try {
      const [{ data: sessions }, { data: workshops }, { data: answers }] = await Promise.all([
        supabase.from('mentorship_sessions').select('*').eq('alumni_id', profile.id).eq('status', 'completed'),
        supabase.from('workshops').select('*').eq('host_id', profile.id),
        supabase.from('forum_answers').select('*').eq('author_id', profile.id),
      ]);
      setStats({
        totalSessions: sessions?.length || 0,
        workshopsHosted: workshops?.length || 0,
        forumAnswers: answers?.length || 0,
        totalMentees: new Set(sessions?.map((s: any) => s.student_id) || []).size,
        avgRating: 4.7,
      });
    } catch {}
  };

  const statCards = [
    { label: 'Total Mentees', value: stats.totalMentees, icon: Users, color: 'border-primary-600' },
    { label: 'Sessions Done', value: stats.totalSessions, icon: Video, color: 'border-emerald-500' },
    { label: 'Workshops', value: stats.workshopsHosted, icon: Calendar, color: 'border-amber-500' },
    { label: 'Forum Answers', value: stats.forumAnswers, icon: MessageCircle, color: 'border-blue-500' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((c, i) => {
          const Icon = c.icon;
          return (
            <div key={i} className={`bg-white/80 dark:bg-slate-900/70 p-5 rounded-xl shadow border-l-4 ${c.color}`}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-slate-500 dark:text-slate-400 text-sm">{c.label}</p>
                  <p className="text-3xl font-bold text-slate-900 dark:text-white mt-1">{c.value}</p>
                </div>
                <Icon className="w-10 h-10 text-slate-300 dark:text-slate-600" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-gradient-to-r from-primary-600 to-primary-700 rounded-xl p-6 text-white">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Brain className="w-5 h-5 text-primary-200" />
              <h3 className="text-xl font-bold">AI-Powered Mentor Profile</h3>
            </div>
            <p className="text-primary-100 mb-1 text-sm">
              Your profile is being analysed by our ML system to match you with the best-fit students.
            </p>
            <p className="text-primary-200 text-xs">
              Based on your skills, industry, and experience level
            </p>
          </div>
          <div className="bg-white/10 rounded-xl p-3 ml-4">
            <Sparkles className="w-8 h-8 text-white/70" />
          </div>
        </div>
        <div className="mt-4 flex items-center gap-2">
          <div className="flex-1 bg-white/20 rounded-full h-2">
            <div className="bg-white rounded-full h-2 w-4/5" />
          </div>
          <span className="text-sm font-semibold">80% profile complete</span>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-5">
        <h3 className="font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
          <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
          Your Rating
        </h3>
        <div className="flex items-center gap-3">
          <span className="text-4xl font-bold text-slate-900 dark:text-white">{stats.avgRating}</span>
          <div>
            <div className="flex gap-0.5">
              {[1,2,3,4,5].map(v => (
                <Star key={v} className={`w-5 h-5 ${v <= Math.round(stats.avgRating) ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
              ))}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">Based on {stats.totalSessions} sessions</p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── ML Mentorship Matches ─────────────────────────────────────────────────────

function MLMentorshipMatches({ setVideoTarget }: { setVideoTarget: (t: any) => void }) {
  const { profile } = useAuth();
  const [matches, setMatches] = useState<MentorshipMatch[]>([]);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => { runMatching(); }, []);

  const runMatching = async () => {
    setLoading(true);
    const result = await getMLMentorshipMatches(profile);
    setMatches(result);
    setLoading(false);
  };

  const updateStatus = async (studentId: string, status: 'accepted' | 'declined') => {
    setMatches(prev => prev.map(m => m.student_id === studentId ? { ...m, status } : m));
    if (status === 'accepted') {
      await supabase.from('mentorship_relationships').upsert({
        alumni_id: profile?.id,
        student_id: studentId,
        status: 'active',
        created_at: new Date().toISOString(),
      });
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Brain className="w-5 h-5 text-primary-600" />
              ML Mentor Matches
            </h3>
            <p className="text-slate-500 text-sm mt-0.5">
              Students matched to your profile by our ML engine
            </p>
          </div>
          <button onClick={runMatching} disabled={loading}
            className="flex items-center gap-2 px-3 py-2 bg-primary-50 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 rounded-xl text-sm font-medium border border-primary-200 dark:border-primary-800 hover:bg-primary-100 transition">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Re-run ML
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center py-16">
          <Brain className="w-10 h-10 text-primary-600 animate-pulse mb-4" />
          <p className="text-slate-500 text-sm">Running ML matching algorithm…</p>
        </div>
      ) : matches.length === 0 ? (
        <div className="text-center py-16">
          <Users className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
          <p className="text-slate-500">No matches found yet. Complete your profile for better matches.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {matches.map(m => (
            <div key={m.student_id}
              className={`bg-white dark:bg-slate-900 rounded-2xl border transition-all
                ${m.status === 'accepted' ? 'border-emerald-300 dark:border-emerald-700' :
                  m.status === 'declined' ? 'border-slate-200 dark:border-slate-700 opacity-60' :
                  m.matchCategory === 'perfect' ? 'border-emerald-200 dark:border-emerald-800' :
                  'border-slate-200 dark:border-slate-700'}`}>
              <div className="p-4">
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary-500 to-primary-700
                                  flex items-center justify-center text-white font-bold text-lg flex-shrink-0">
                    {m.student_name?.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-semibold text-slate-900 dark:text-white text-sm">{m.student_name}</h4>
                        <p className="text-xs text-slate-500">{m.student_department}</p>
                      </div>
                      <MatchBadge cat={m.matchCategory} score={m.matchScore} />
                    </div>
                    {m.student_skills?.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {m.student_skills.slice(0, 3).map((s, i) => (
                          <span key={i} className="text-xs bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-full">{s}</span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* ML Reasons */}
                <button
                  onClick={() => setExpanded(expanded === m.student_id ? null : m.student_id)}
                  className="mt-3 flex items-center gap-1.5 text-xs text-primary-600 dark:text-primary-400 hover:text-primary-700 font-medium transition"
                >
                  <Zap className="w-3 h-3" />
                  Why this student?
                  <ChevronRight className={`w-3 h-3 transition-transform ${expanded === m.student_id ? 'rotate-90' : ''}`} />
                </button>
                {expanded === m.student_id && (
                  <div className="mt-2 space-y-1 pl-2 border-l-2 border-primary-200 dark:border-primary-800">
                    {m.matchReasons.map((r, i) => (
                      <p key={i} className="text-xs text-slate-600 dark:text-slate-400 flex gap-1.5">
                        <CheckCircle className="w-3 h-3 text-emerald-500 flex-shrink-0 mt-0.5" /> {r}
                      </p>
                    ))}
                  </div>
                )}

                {/* Actions */}
                {m.status === 'pending' ? (
                  <div className="flex gap-2 mt-4">
                    <button onClick={() => updateStatus(m.student_id, 'accepted')}
                      className="flex-1 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition">
                      Accept
                    </button>
                    <button
                      onClick={() => setVideoTarget({ id: m.student_id, name: m.student_name, role: 'student' })}
                      className="flex-1 py-2 text-xs font-semibold bg-primary-50 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 border border-primary-200 dark:border-primary-800 rounded-xl hover:bg-primary-100 transition">
                      Video Call
                    </button>
                    <button onClick={() => updateStatus(m.student_id, 'declined')}
                      className="px-3 py-2 text-xs font-semibold text-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-100 transition">
                      Decline
                    </button>
                  </div>
                ) : m.status === 'accepted' ? (
                  <div className="mt-4 flex items-center justify-between">
                    <span className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-medium">
                      <CheckCircle className="w-3.5 h-3.5" /> Mentorship Active
                    </span>
                    <button
                      onClick={() => setVideoTarget({ id: m.student_id, name: m.student_name, role: 'student' })}
                      className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition">
                      <Video className="w-3 h-3" /> Start Call
                    </button>
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-slate-400">Declined</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Workshop Manager ──────────────────────────────────────────────────────────

function WorkshopManager() {
  const { profile } = useAuth();
  const [workshops, setWorkshops] = useState<Workshop[]>([]);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingWorkshop, setEditingWorkshop] = useState<Workshop | null>(null);
  const [videoTarget, setVideoTarget] = useState<any>(null);

  useEffect(() => { loadWorkshops(); }, []);

  const loadWorkshops = async () => {
    setLoading(true);
    try {
      const { data } = await supabase
        .from('workshops')
        .select('*')
        .eq('host_id', profile?.id)
        .order('scheduled_at', { ascending: true });
      setWorkshops(data || []);
    } catch {}
    setLoading(false);
  };

  const loadSuggestions = async () => {
    setLoadingSuggestions(true);
    const s = await getMLWorkshopSuggestions(profile, workshops);
    setSuggestions(s);
    setLoadingSuggestions(false);
  };

  const saveWorkshop = async (data: Partial<Workshop>) => {
    if (editingWorkshop) {
      await supabase.from('workshops').update(data).eq('id', editingWorkshop.id);
    } else {
      await supabase.from('workshops').insert({ ...data, host_id: profile?.id, registered_count: 0, status: 'upcoming' });
    }
    setShowForm(false);
    setEditingWorkshop(null);
    await loadWorkshops();
  };

  const deleteWorkshop = async (id: string) => {
    if (!confirm('Delete this workshop?')) return;
    await supabase.from('workshops').delete().eq('id', id);
    setWorkshops(prev => prev.filter(w => w.id !== id));
  };

  const startWorkshopCall = (w: Workshop) => {
    setVideoTarget({ id: w.id, name: `Workshop: ${w.title}`, role: 'workshop' });
  };

  const createFromSuggestion = (s: any) => {
    setEditingWorkshop(null);
    setShowForm(true);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">My Workshops</h3>
            <p className="text-slate-500 text-sm">Conduct sessions, webinars and video workshops</p>
          </div>
          <div className="flex gap-2">
            <button onClick={loadSuggestions} disabled={loadingSuggestions}
              className="flex items-center gap-2 px-3 py-2 bg-primary-50 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 rounded-xl text-sm font-medium border border-primary-200 dark:border-primary-800 hover:bg-primary-100 transition">
              <Brain className={`w-4 h-4 ${loadingSuggestions ? 'animate-pulse' : ''}`} />
              {loadingSuggestions ? 'Analysing…' : 'AI Suggestions'}
            </button>
            <button onClick={() => { setEditingWorkshop(null); setShowForm(true); }}
              className="flex items-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold rounded-xl transition">
              <Plus className="w-4 h-4" /> New Workshop
            </button>
          </div>
        </div>

        {/* AI Suggestions */}
        {suggestions.length > 0 && (
          <div className="mb-4 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-primary-500" />
              ML-Suggested Workshops for You
            </p>
            {suggestions.map((s, i) => (
              <div key={i} className="flex items-start gap-3 p-3 bg-primary-50 dark:bg-primary-900/20 rounded-xl border border-primary-200 dark:border-primary-800">
                <div className="flex-1">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{s.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{s.description}</p>
                  <p className="text-xs text-primary-600 dark:text-primary-400 mt-1 flex items-center gap-1">
                    <Brain className="w-3 h-3" /> {s.reason}
                  </p>
                </div>
                <button onClick={createFromSuggestion}
                  className="flex-shrink-0 px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold rounded-lg transition">
                  Create
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Workshops list */}
        {loading ? (
          <div className="flex justify-center py-10">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" />
          </div>
        ) : workshops.length === 0 ? (
          <div className="text-center py-12">
            <Calendar className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <p className="text-slate-500 text-sm">No workshops yet. Create your first one!</p>
          </div>
        ) : (
          <div className="space-y-3">
            {workshops.map(w => (
              <div key={w.id} className="flex items-start gap-4 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-primary-300 dark:hover:border-primary-700 transition">
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-semibold text-slate-900 dark:text-white text-sm">{w.title}</h4>
                      <p className="text-xs text-slate-500 mt-0.5">{w.description}</p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full border font-medium flex-shrink-0
                      ${w.status === 'live' ? 'bg-red-50 border-red-200 text-red-600' :
                        w.status === 'upcoming' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' :
                        'bg-slate-50 border-slate-200 text-slate-500'}`}>
                      {w.status === 'live' && <span className="inline-block w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse mr-1" />}
                      {w.status}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-3 mt-2 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(w.scheduled_at).toLocaleString()}
                    </span>
                    <span className="flex items-center gap-1">
                      <Users className="w-3 h-3" />
                      {w.registered_count}/{w.max_participants}
                    </span>
                    <span>{w.duration_minutes} min</span>
                  </div>
                  <div className="flex gap-2 mt-3">
                    <button onClick={() => startWorkshopCall(w)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition
                        ${w.status === 'upcoming' || w.status === 'live'
                          ? 'bg-primary-600 hover:bg-primary-700 text-white'
                          : 'bg-slate-100 text-slate-500 cursor-not-allowed'}`}
                      disabled={w.status === 'completed'}>
                      <Video className="w-3 h-3" />
                      {w.status === 'live' ? 'Join Live' : 'Start Call'}
                    </button>
                    <button onClick={() => { setEditingWorkshop(w); setShowForm(true); }}
                      className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 transition">
                      <Edit3 className="w-3 h-3" /> Edit
                    </button>
                    <button onClick={() => deleteWorkshop(w.id)}
                      className="flex items-center gap-1 px-2 py-1.5 text-xs text-red-500 hover:bg-red-50 rounded-lg transition">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showForm && (
        <WorkshopForm
          initial={editingWorkshop || undefined}
          onSave={saveWorkshop}
          onClose={() => { setShowForm(false); setEditingWorkshop(null); }}
        />
      )}

      {videoTarget && (
        <VideoCall
          participant={videoTarget}
          onClose={() => setVideoTarget(null)}
          onEnd={(dur) => { setVideoTarget(null); }}
        />
      )}
    </div>
  );
}
