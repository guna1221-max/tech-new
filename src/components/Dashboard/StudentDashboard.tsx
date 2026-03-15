// ╔══════════════════════════════════════════════════════════════╗
// ║  StudentDashboard.tsx — COMPLETE SINGLE FILE                 ║
// ║  • Sidebar navigation + all student tabs                     ║
// ║  • AlumniSearch with GPT-4o ML mentor matching               ║
// ║  • Forum Q&A: GPT-4o moderation, AI answers, edit/delete     ║
// ║  • AI Career Roadmap: GPT-4o generates step-by-step plan     ║
// ║  • Home: stats, recent activity, AI guidance card            ║
// ║  AI: OpenAI GPT-4o primary · Claude Sonnet fallback          ║
// ╚══════════════════════════════════════════════════════════════╝

import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { supabase } from '../../lib/supabase';
import {
  Home, Search, MessageCircle, Video, BookOpen, Calendar,
  Briefcase, HelpCircle, User, LogOut, Award, Bell, Sun, Moon,
  X, ChevronDown, ChevronUp, ArrowLeft, Loader2, Sparkles,
  Code2, Brain, Zap, ChevronRight, RefreshCw, Globe, ThumbsUp,
  Plus, Trash2, Edit3, Shield, Bot, AlertTriangle, CheckCircle,
  Eye, Flag, MapPin, Star, Clock, Send, Wifi, WifiOff,
  GraduationCap, Users,
} from 'lucide-react';
import StudentDirectory from '../Student/StudentDirectory';
import KnowledgeLibrary from '../Knowledge/KnowledgeLibrary';
import Events from '../Events/Events';
import Opportunities from '../Opportunities/Opportunities';
import MentorshipRequests from '../Mentorship/MentorshipRequests';
import ProfileSetup from '../Profile/ProfileSetup';

// ─────────────────────────────────────────────────────────────
// ENV keys (add to your .env):
//   VITE_OPENAI_API_KEY=sk-...
//   VITE_ANTHROPIC_API_KEY=sk-ant-...
// ─────────────────────────────────────────────────────────────
const OPENAI_KEY    = import.meta.env.VITE_OPENAI_API_KEY    || '';
const ANTHROPIC_KEY = import.meta.env.VITE_ANTHROPIC_API_KEY || '';

// ══════════════════════════════════════════════════════════════
// TYPES
// ══════════════════════════════════════════════════════════════

interface AlumniProfile {
  id: string;
  user_id: string;
  company: string;
  job_title: string;
  industry: string;
  years_of_experience: number;
  skills: string[];
  expertise_areas: string[];
  available_for_mentorship: boolean;
  profiles: { full_name: string; email: string; location?: string; bio?: string };
  isOnline?: boolean;
  mlScore?: number;
  mlReasons?: string[];
  matchCategory?: 'perfect' | 'strong' | 'good' | 'potential';
}

interface ForumAnswer {
  id: string;
  question_id: string;
  author_id: string;
  content: string;
  created_at: string;
  updated_at: string;
  upvotes: number;
  is_accepted: boolean;
  author_name?: string;
  author_role?: string;
  aiProvider?: 'openai' | 'claude';
}

interface ForumQuestion {
  id: string;
  author_id: string;
  title: string;
  content: string;
  tags: string[];
  created_at: string;
  updated_at: string;
  views: number;
  upvotes: number;
  answer_count: number;
  is_resolved: boolean;
  author_name?: string;
  answers?: ForumAnswer[];
  expanded?: boolean;
}

interface RoadmapStep {
  num: number; title: string; time: string;
  description: string; resources: string[]; code: string;
}
interface RoadmapPhase { phase: string; steps: RoadmapStep[]; }
interface Roadmap { duration: string; phases: RoadmapPhase[]; }
type Language = { name: string; icon: string; use: string };

// ══════════════════════════════════════════════════════════════
// AI ENGINE — GPT-4o primary, Claude Sonnet fallback
// ══════════════════════════════════════════════════════════════

/** GPT-4o with JSON mode for reliable structured output */
async function gpt4o(
  systemPrompt: string,
  userPrompt: string,
  maxTokens = 400,
  jsonMode = true
): Promise<{ text: string; provider: 'openai' | 'claude' }> {
  if (!OPENAI_KEY) throw new Error('no key');

  const body: any = {
    model: 'gpt-4o',
    max_tokens: maxTokens,
    temperature: 0.3,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user',   content: userPrompt   },
    ],
  };
  if (jsonMode) body.response_format = { type: 'json_object' };

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${OPENAI_KEY}` },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}`);
  const data = await res.json();
  return { text: data.choices?.[0]?.message?.content || '', provider: 'openai' };
}

/** Claude Sonnet fallback */
async function claudeFallback(
  prompt: string,
  maxTokens = 400
): Promise<{ text: string; provider: 'openai' | 'claude' }> {
  if (!ANTHROPIC_KEY) throw new Error('no key');
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': ANTHROPIC_KEY,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: maxTokens,
      messages: [{ role: 'user', content: prompt }],
    }),
  });
  if (!res.ok) throw new Error(`Claude ${res.status}`);
  const data = await res.json();
  return {
    text: (data.content as any[])?.map((b: any) => b.text || '').join('') || '',
    provider: 'claude',
  };
}

/** Unified AI call — tries GPT-4o, falls back to Claude */
async function aiCall(
  systemPrompt: string,
  userPrompt: string,
  maxTokens = 400,
  jsonMode = true
): Promise<{ text: string; provider: 'openai' | 'claude' }> {
  try {
    return await gpt4o(systemPrompt, userPrompt, maxTokens, jsonMode);
  } catch {
    try {
      const fallbackPrompt = jsonMode
        ? `${systemPrompt}\n\nIMPORTANT: Return ONLY valid JSON, no markdown.\n\n${userPrompt}`
        : `${systemPrompt}\n\n${userPrompt}`;
      const result = await claudeFallback(fallbackPrompt, maxTokens);
      return result;
    } catch {
      return { text: '', provider: 'claude' };
    }
  }
}

// ── Specific AI Tasks ──────────────────────────────────────

async function moderateForumPost(content: string, type: 'question' | 'answer'): Promise<{
  approved: boolean; category?: string; summary?: string; flag?: string; suggestedTags?: string[];
  provider: 'openai' | 'claude';
}> {
  const sys = `You are a content moderator for an educational mentorship platform forum.
Respond with JSON exactly matching this schema:
{"approved": true, "category": "Programming|Career|Academics|General", "summary": "one sentence", "suggestedTags": ["tag"], "flag": null}
Set approved=false and flag only for truly harmful content.`;

  const { text, provider } = await aiCall(sys, `Moderate this ${type}: "${content.slice(0, 500)}"`, 200, true);
  try {
    return { ...JSON.parse(text.replace(/```json|```/g, '').trim()), provider };
  } catch {
    return { approved: true, category: 'General', summary: content.slice(0, 80), provider };
  }
}

async function generateAIAnswer(question: string, context: string): Promise<{
  answer: string; provider: 'openai' | 'claude';
}> {
  const sys = `You are an expert educational AI assistant on a student-mentor platform.
Provide a clear, accurate, and encouraging answer in 2-4 paragraphs.
Use practical examples where helpful. Do not use markdown formatting.`;

  const { text, provider } = await aiCall(
    sys,
    `Question: ${question}\n\nContext: ${context}`,
    500,
    false  // plain text, not JSON
  );
  return { answer: text || 'Unable to generate answer at this time.', provider };
}

async function runMLMentorMatch(studentProfile: any, alumniList: AlumniProfile[]): Promise<any[]> {
  if (!alumniList.length) return [];

  const sys = `You are an ML-powered mentor matching engine for an educational platform.
Score each alumni against the student profile using:
- Skills overlap (35%)
- Career/industry alignment (30%)  
- Experience level fit (20%)
- Expertise relevance (15%)

Respond with JSON: {"matches": [{"alumni_id": "id", "score": 88, "reasons": ["reason1", "reason2", "reason3"], "category": "perfect"}]}
Categories: perfect=85-100, strong=70-84, good=55-69, potential=40-54.
Include ALL alumni, sorted by score descending.`;

  const userPrompt = `Student: ${JSON.stringify({
    department: studentProfile?.department,
    year: studentProfile?.year_of_study,
    skills: (studentProfile?.skills || []).slice(0, 10),
    interests: studentProfile?.interests || [],
    goals: studentProfile?.career_goals || '',
  })}

Alumni pool: ${JSON.stringify(alumniList.map(a => ({
    id: a.id,
    title: a.job_title,
    company: a.company,
    industry: a.industry,
    skills: (a.skills || []).slice(0, 8),
    expertise: (a.expertise_areas || []).slice(0, 5),
    exp_years: a.years_of_experience,
  })))}`;

  const { text, provider } = await aiCall(sys, userPrompt, 1500, true);
  try {
    const parsed = JSON.parse(text.replace(/```json|```/g, '').trim());
    const matches = parsed.matches || parsed;
    return Array.isArray(matches) ? matches : [];
  } catch {
    return alumniList.map(a => ({
      alumni_id: a.id, score: 60, reasons: ['Available for mentorship'], category: 'good',
    }));
  }
}

async function generateRoadmap(langName: string, langUse: string): Promise<{
  roadmap: Roadmap; provider: 'openai' | 'claude';
}> {
  const sys = `You are a senior software engineer and educator creating detailed learning roadmaps.
Respond with JSON exactly matching this schema:
{
  "duration": "string",
  "phases": [
    {
      "phase": "Phase N: Name",
      "steps": [
        {
          "num": 1,
          "title": "string",
          "time": "N weeks",
          "description": "2-3 sentences explaining what to learn and why",
          "resources": ["resource1", "resource2", "resource3"],
          "code": "// working code example 8-12 lines"
        }
      ]
    }
  ]
}
Create exactly 3 phases (Foundations, Intermediate, Advanced) with exactly 3 steps each.
Every step must include a real, runnable code snippet.`;

  const { text, provider } = await aiCall(
    sys,
    `Create a complete learning roadmap for ${langName} — used for ${langUse}. Include real code examples.`,
    1400,
    true
  );

  try {
    const roadmap = JSON.parse(text.replace(/```json|```/g, '').trim());
    return { roadmap, provider };
  } catch {
    // Structured fallback
    return {
      provider,
      roadmap: {
        duration: '6-9 months',
        phases: [
          {
            phase: 'Phase 1: Foundations',
            steps: [
              { num: 1, title: 'Setup & Basic Syntax', time: '2 weeks', description: `Install ${langName} and configure your dev environment. Learn variables, data types, and basic control flow. Write your first programs.`, resources: ['Official Documentation', 'freeCodeCamp', 'YouTube — Traversy Media'], code: `// Hello, ${langName}!\nconst message = "Hello, World!";\nconsole.log(message);\n\n// Variables\nlet count = 0;\nconst name = "Student";\ncount += 1;\nconsole.log(\`\${name}: step \${count}\`);` },
              { num: 2, title: 'Functions & Control Flow', time: '2 weeks', description: 'Master defining and calling functions, loops, and conditionals. These building blocks appear in every program you will ever write.', resources: ['Exercism.io', 'LeetCode Easy', 'Official Tutorial'], code: `function greet(name, formal = false) {\n  if (formal) return \`Good day, \${name}.\`;\n  return \`Hey \${name}!\`;\n}\n\nfor (let i = 1; i <= 3; i++) {\n  console.log(greet("Student " + i, i === 1));\n}` },
              { num: 3, title: 'Data Structures', time: '3 weeks', description: 'Learn arrays, objects/maps, sets, and stacks. Understanding when to use each structure is a core engineering skill.', resources: ['CS50 on edX', 'Visualgo.net', 'Official Docs'], code: `const stack = [];\nstack.push(1); stack.push(2); stack.push(3);\nconsole.log(stack.pop()); // 3\n\nconst map = new Map();\nmap.set("key", "value");\nconsole.log(map.get("key")); // value\n\nconst set = new Set([1, 2, 2, 3]);\nconsole.log([...set]); // [1, 2, 3]` },
            ],
          },
          {
            phase: 'Phase 2: Intermediate',
            steps: [
              { num: 4, title: 'Object-Oriented Programming', time: '3 weeks', description: 'Understand classes, inheritance, encapsulation, and polymorphism. OOP patterns appear across nearly every codebase you will work on professionally.', resources: ['MDN Web Docs', 'Udemy — OOP Course', 'LeetCode Medium'], code: `class Shape {\n  constructor(color) { this.color = color; }\n  area() { return 0; }\n  describe() { return \`A \${this.color} shape with area \${this.area()}\`; }\n}\n\nclass Circle extends Shape {\n  constructor(color, radius) { super(color); this.radius = radius; }\n  area() { return Math.PI * this.radius ** 2; }\n}\n\nconsole.log(new Circle("red", 5).describe());` },
              { num: 5, title: 'Error Handling & Debugging', time: '2 weeks', description: 'Learn try/catch/finally, custom error types, logging, and browser DevTools. Handling failures gracefully separates junior from mid-level developers.', resources: ['MDN Error Docs', 'Chrome DevTools Guide', 'Dev.to Articles'], code: `class AppError extends Error {\n  constructor(message, code) {\n    super(message);\n    this.name = 'AppError';\n    this.code = code;\n  }\n}\n\ntry {\n  throw new AppError('Not found', 404);\n} catch (e) {\n  if (e instanceof AppError) {\n    console.error(\`[\${e.code}] \${e.message}\`);\n  }\n}` },
              { num: 6, title: 'Async Programming & REST APIs', time: '3 weeks', description: 'Master async/await, Promises, and fetching data from REST APIs. Almost every real-world application communicates with external services.', resources: ['MDN Async JS', 'Postman Learning Center', 'freeCodeCamp APIs'], code: `async function fetchUser(id) {\n  try {\n    const res = await fetch(\`https://api.example.com/users/\${id}\`);\n    if (!res.ok) throw new Error(\`HTTP \${res.status}\`);\n    const user = await res.json();\n    return user;\n  } catch (err) {\n    console.error('Fetch failed:', err.message);\n    return null;\n  }\n}\n\nfetchUser(1).then(u => console.log(u?.name));` },
            ],
          },
          {
            phase: 'Phase 3: Advanced',
            steps: [
              { num: 7, title: 'Testing & TDD', time: '2 weeks', description: 'Write unit and integration tests. Test-driven development gives you confidence to refactor without breaking things and is expected at most companies.', resources: ['Jest Documentation', 'Vitest Docs', 'Kent C. Dodds Blog'], code: `// Using Vitest / Jest\nimport { describe, it, expect } from 'vitest';\n\nfunction divide(a, b) {\n  if (b === 0) throw new Error('Division by zero');\n  return a / b;\n}\n\ndescribe('divide()', () => {\n  it('divides correctly', () => expect(divide(10, 2)).toBe(5));\n  it('throws on zero', () => expect(() => divide(1, 0)).toThrow());\n});` },
              { num: 8, title: 'Build a Full-Stack Project', time: '4 weeks', description: 'Apply all your skills to build and deploy a complete application. Projects are your strongest interview asset — make one you are genuinely proud of.', resources: ['Vercel / Railway Deploy', 'GitHub Portfolio Guide', 'DEV Community'], code: `// Project ideas:\n// • REST API with auth (Express/FastAPI)\n// • Real-time chat (Socket.io)\n// • CRUD app with database (Supabase/Firebase)\n// • Data dashboard (React + Recharts)\n\n// Minimum viable project structure:\n// /src  /tests  /docs\n// README.md  .env.example\n// Dockerfile  CI/CD pipeline` },
              { num: 9, title: 'System Design & Patterns', time: '3 weeks', description: 'Learn design patterns (Singleton, Observer, Factory), SOLID principles, and scalability concepts. These prepare you for senior roles and technical interviews.', resources: ['Refactoring.Guru', 'System Design Primer (GitHub)', 'ByteByteGo'], code: `// Observer pattern\nclass EventBus {\n  #listeners = new Map();\n  on(event, fn) {\n    if (!this.#listeners.has(event)) this.#listeners.set(event, []);\n    this.#listeners.get(event).push(fn);\n  }\n  emit(event, data) {\n    this.#listeners.get(event)?.forEach(fn => fn(data));\n  }\n}\n\nconst bus = new EventBus();\nbus.on('login', user => console.log('Welcome,', user));\nbus.emit('login', 'Alice');` },
            ],
          },
        ],
      },
    };
  }
}

// ══════════════════════════════════════════════════════════════
// ALUMNI SEARCH — GPT-4o ML Mentor Matching
// ══════════════════════════════════════════════════════════════

function AlumniSearch() {
  const { profile } = useAuth();
  const [alumni,         setAlumni]         = useState<AlumniProfile[]>([]);
  const [loading,        setLoading]        = useState(true);
  const [mlRunning,      setMlRunning]      = useState(false);
  const [mlDone,         setMlDone]         = useState(false);
  const [mlProvider,     setMlProvider]     = useState<'openai' | 'claude'>('openai');
  const [searchTerm,     setSearchTerm]     = useState('');
  const [industryFilter, setIndustryFilter] = useState('');
  const [sortBy,         setSortBy]         = useState<'ml' | 'experience'>('ml');
  const [expandedId,     setExpandedId]     = useState<string | null>(null);
  const [onlineUsers,    setOnlineUsers]    = useState<Set<string>>(new Set());

  const industries = [...new Set(alumni.map(a => a.industry).filter(Boolean))];

  useEffect(() => {
    if (!profile) return;
    const ch = supabase.channel('online-alumni-search', { config: { presence: { key: profile.id } } });
    ch.on('presence', { event: 'sync' }, () => {
      const ids = new Set(Object.keys(ch.presenceState()));
      setOnlineUsers(ids);
      setAlumni(prev => prev.map(a => ({ ...a, isOnline: ids.has(a.user_id) })));
    }).subscribe(async s => { if (s === 'SUBSCRIBED') await ch.track({ user_id: profile.id }); });
    return () => { supabase.removeChannel(ch); };
  }, [profile]);

  useEffect(() => { loadAndMatch(); }, []);

  const loadAndMatch = async () => {
    setLoading(true); setMlDone(false);
    const { data, error } = await supabase
      .from('alumni_profiles')
      .select('id,user_id,company,job_title,industry,years_of_experience,skills,expertise_areas,available_for_mentorship,profiles:user_id(full_name,email,location,bio)')
      .eq('available_for_mentorship', true)
      .limit(40);

    if (!error && data) {
      const enriched = (data as any[]).map(a => ({ ...a, isOnline: onlineUsers.has(a.user_id), mlScore: 0, mlReasons: [], matchCategory: 'potential' as const }));
      setAlumni(enriched);
      setLoading(false);
      setMlRunning(true);
      const matches = await runMLMentorMatch(profile, enriched);
      if (matches.length > 0) setMlProvider(matches[0].provider || 'openai');
      setAlumni(prev => prev.map(a => {
        const m = matches.find((x: any) => x.alumni_id === a.id);
        return m ? { ...a, mlScore: m.score, mlReasons: m.reasons, matchCategory: m.category } : a;
      }));
      setMlDone(true);
      setMlRunning(false);
    } else { setLoading(false); setMlRunning(false); }
  };

  const catStyle = (c?: string) => ({
    perfect:   'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-900/30 dark:border-emerald-700 dark:text-emerald-400',
    strong:    'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-900/30 dark:border-blue-700 dark:text-blue-400',
    good:      'bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-900/30 dark:border-amber-700 dark:text-amber-400',
    potential: 'bg-slate-50 border-slate-200 text-slate-600 dark:bg-slate-800 dark:border-slate-600 dark:text-slate-400',
  }[c || 'potential'] || 'bg-slate-50 border-slate-200 text-slate-600');

  const catLabel = (c?: string) => ({
    perfect: '⚡ Perfect Match', strong: '🎯 Strong Match', good: '✓ Good Match', potential: '◎ Potential',
  }[c || 'potential'] || c || '');

  const filtered = alumni
    .filter(a => {
      const q = searchTerm.toLowerCase();
      return (
        (!searchTerm || (a.profiles?.full_name || '').toLowerCase().includes(q) || (a.company || '').toLowerCase().includes(q) || (a.job_title || '').toLowerCase().includes(q)) &&
        (!industryFilter || a.industry === industryFilter)
      );
    })
    .sort((a, b) => sortBy === 'ml' ? (b.mlScore || 0) - (a.mlScore || 0) : (b.years_of_experience || 0) - (a.years_of_experience || 0));

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
        <div className="flex items-start justify-between mb-5">
          <div>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white">Find Your Mentor</h3>
            <p className="text-slate-500 text-sm mt-0.5">
              {mlProvider === 'openai' ? 'GPT-4o' : 'AI'}-powered matching based on your profile and goals
            </p>
          </div>
          <div className="flex items-center gap-2">
            {mlRunning && (
              <div className="flex items-center gap-2 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 px-3 py-1.5 rounded-full text-sm border border-emerald-200 dark:border-emerald-800">
                <Brain className="w-4 h-4 animate-pulse" /> GPT-4o Matching…
              </div>
            )}
            {mlDone && (
              <div className="flex items-center gap-2 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 px-3 py-1.5 rounded-full text-sm border border-emerald-200 dark:border-emerald-800">
                <CheckCircle className="w-4 h-4" /> {mlProvider === 'openai' ? 'GPT-4o' : 'AI'} Ready
              </div>
            )}
            <button onClick={loadAndMatch} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition">
              <RefreshCw className={`w-4 h-4 text-slate-500 ${mlRunning ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input type="text" placeholder="Search alumni…" value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500" />
          </div>
          <select value={industryFilter} onChange={e => setIndustryFilter(e.target.value)}
            className="px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-primary-500">
            <option value="">All Industries</option>
            {industries.map(i => <option key={i} value={i}>{i}</option>)}
          </select>
          <select value={sortBy} onChange={e => setSortBy(e.target.value as any)}
            className="px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-primary-500">
            <option value="ml">Best Match</option>
            <option value="experience">Most Experienced</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center py-20">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-600 mb-4" />
          <p className="text-slate-500 text-sm">Loading mentors…</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map(a => (
            <div key={a.id}
              className={`bg-white dark:bg-slate-900 rounded-2xl border transition-all hover:shadow-lg
                ${a.matchCategory === 'perfect' ? 'border-emerald-200 dark:border-emerald-800' : a.matchCategory === 'strong' ? 'border-blue-200 dark:border-blue-800' : 'border-slate-200 dark:border-slate-700'}`}>
              <div className="p-5">
                <div className="flex items-start gap-3">
                  <div className="relative flex-shrink-0">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center text-white font-bold text-xl shadow-sm">
                      {a.profiles?.full_name?.charAt(0)}
                    </div>
                    {a.isOnline && <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-400 rounded-full border-2 border-white dark:border-slate-900" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-semibold text-slate-900 dark:text-white">{a.profiles?.full_name}</h4>
                        <p className="text-sm text-slate-500">{a.job_title} @ {a.company}</p>
                      </div>
                      {a.mlScore ? (
                        <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full border flex-shrink-0 ${catStyle(a.matchCategory)}`}>
                          {catLabel(a.matchCategory)} {a.mlScore}%
                        </span>
                      ) : mlRunning ? (
                        <div className="text-xs text-slate-400 animate-pulse flex items-center gap-1">
                          <Brain className="w-3 h-3" /> Scoring…
                        </div>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap gap-3 mt-2 text-xs text-slate-500">
                      {a.profiles?.location && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{a.profiles.location}</span>}
                      <span className="flex items-center gap-1"><Globe className="w-3 h-3" />{a.years_of_experience}y exp</span>
                      <span className={`flex items-center gap-1 font-medium ${a.isOnline ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                        {a.isOnline ? <><span className="w-1.5 h-1.5 bg-emerald-400 rounded-full" />Online</> : <><WifiOff className="w-3 h-3" />Offline</>}
                      </span>
                    </div>
                  </div>
                </div>

                {a.skills?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {a.skills.slice(0, 5).map((s, i) => (
                      <span key={i} className="text-xs bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 px-2 py-0.5 rounded-full border border-primary-100 dark:border-primary-800">{s}</span>
                    ))}
                    {a.skills.length > 5 && <span className="text-xs text-slate-400 px-1.5">+{a.skills.length - 5}</span>}
                  </div>
                )}

                {(a.mlReasons?.length ?? 0) > 0 && (
                  <div className="mt-3">
                    <button onClick={() => setExpandedId(expandedId === a.id ? null : a.id)}
                      className="flex items-center gap-1.5 text-xs text-primary-600 dark:text-primary-400 hover:text-primary-700 font-medium transition">
                      <Brain className="w-3.5 h-3.5" />
                      Why this mentor? ({mlProvider === 'openai' ? 'GPT-4o' : 'AI'})
                      <ChevronRight className={`w-3 h-3 transition-transform ${expandedId === a.id ? 'rotate-90' : ''}`} />
                    </button>
                    {expandedId === a.id && (
                      <div className="mt-2 space-y-1.5 pl-2 border-l-2 border-primary-200 dark:border-primary-800">
                        {a.mlReasons!.map((r, i) => (
                          <p key={i} className="text-xs text-slate-600 dark:text-slate-400 flex gap-1.5">
                            <Zap className="w-3 h-3 text-primary-500 flex-shrink-0 mt-0.5" />{r}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex gap-2 mt-4">
                  <button className="flex-1 flex items-center justify-center gap-1.5 py-2 text-sm font-semibold bg-primary-600 hover:bg-primary-700 text-white rounded-xl transition">
                    <MessageCircle className="w-4 h-4" /> Chat
                  </button>
                  <button className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-sm font-semibold rounded-xl border transition
                    ${a.isOnline ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-700 hover:bg-emerald-100' : 'bg-slate-50 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700'}`}>
                    <Video className="w-4 h-4" /> {a.isOnline ? 'Video Call' : 'Schedule'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// FORUM Q&A — GPT-4o moderation + AI answers
// ══════════════════════════════════════════════════════════════

function ForumSection() {
  const { profile } = useAuth();
  const [questions,    setQuestions]    = useState<ForumQuestion[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [searchTerm,   setSearchTerm]   = useState('');
  const [tagFilter,    setTagFilter]    = useState('');
  const [sortBy,       setSortBy]       = useState<'latest' | 'popular' | 'unanswered'>('latest');
  const [showNewQ,     setShowNewQ]     = useState(false);
  const [qTitle,       setQTitle]       = useState('');
  const [qContent,     setQContent]     = useState('');
  const [qTags,        setQTags]        = useState('');
  const [submitting,   setSubmitting]   = useState(false);
  const [aiChecking,   setAiChecking]   = useState(false);
  const [answerInputs, setAnswerInputs] = useState<Record<string, string>>({});
  const [editingAns,   setEditingAns]   = useState<ForumAnswer | null>(null);
  const [editContent,  setEditContent]  = useState('');
  const [aiAnswering,  setAiAnswering]  = useState<string | null>(null);

  const allTags = [...new Set(questions.flatMap(q => q.tags || []))];

  useEffect(() => { loadQuestions(); }, []);
  useEffect(() => {
    const ch = supabase.channel('forum-rt')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'forum_questions' }, loadQuestions)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'forum_answers'   }, loadQuestions)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  const loadQuestions = async () => {
    setLoading(true);
    const { data: qs } = await supabase
      .from('forum_questions')
      .select('id,author_id,title,content,tags,created_at,updated_at,views,upvotes,answer_count,is_resolved,profiles:author_id(full_name,role)')
      .order('created_at', { ascending: false })
      .limit(30);

    if (qs) {
      const enriched = await Promise.all((qs as any[]).map(async q => {
        const { data: answers } = await supabase
          .from('forum_answers')
          .select('id,question_id,author_id,content,created_at,updated_at,upvotes,is_accepted,profiles:author_id(full_name,role)')
          .eq('question_id', q.id)
          .order('upvotes', { ascending: false });
        return {
          ...q,
          author_name: q.profiles?.full_name,
          answers: (answers || []).map((a: any) => ({ ...a, author_name: a.profiles?.full_name, author_role: a.profiles?.role })),
          answer_count: answers?.length || 0,
        };
      }));
      setQuestions(enriched);
    }
    setLoading(false);
  };

  const submitQuestion = async () => {
    if (!qTitle.trim() || !qContent.trim() || !profile) return;
    setSubmitting(true); setAiChecking(true);
    const mod = await moderateForumPost(qTitle + ' ' + qContent, 'question');
    setAiChecking(false);
    if (!mod.approved) { alert(`Your question was flagged: ${mod.flag}`); setSubmitting(false); return; }
    const tags = [...new Set([...qTags.split(',').map(t => t.trim()).filter(Boolean), ...(mod.suggestedTags || [])])].slice(0, 5);
    await supabase.from('forum_questions').insert({ author_id: profile.id, title: qTitle.trim(), content: qContent.trim(), tags, views: 0, upvotes: 0, is_resolved: false });
    setQTitle(''); setQContent(''); setQTags(''); setShowNewQ(false); setSubmitting(false);
    await loadQuestions();
  };

  const submitAnswer = async (qId: string) => {
    const content = answerInputs[qId];
    if (!content?.trim() || !profile) return;
    const mod = await moderateForumPost(content, 'answer');
    if (!mod.approved) { alert(`Flagged: ${mod.flag}`); return; }
    await supabase.from('forum_answers').insert({ question_id: qId, author_id: profile.id, content: content.trim(), upvotes: 0, is_accepted: false });
    setAnswerInputs(prev => ({ ...prev, [qId]: '' }));
    await loadQuestions();
  };

  const requestAIAnswer = async (q: ForumQuestion) => {
    setAiAnswering(q.id);
    const { answer, provider } = await generateAIAnswer(q.title, q.content);
    const label = provider === 'openai' ? '[GPT-4o Assistant]' : '[AI Assistant]';
    await supabase.from('forum_answers').insert({
      question_id: q.id, author_id: profile?.id || 'ai',
      content: `${label}\n\n${answer}`, upvotes: 0, is_accepted: false,
    });
    setAiAnswering(null);
    await loadQuestions();
  };

  const saveEdit = async () => {
    if (!editingAns || !editContent.trim()) return;
    const mod = await moderateForumPost(editContent, 'answer');
    if (!mod.approved) { alert(`Flagged: ${mod.flag}`); return; }
    await supabase.from('forum_answers').update({ content: editContent.trim(), updated_at: new Date().toISOString() }).eq('id', editingAns.id);
    setEditingAns(null); setEditContent('');
    await loadQuestions();
  };

  const deleteAnswer = async (qId: string, aId: string) => {
    if (!confirm('Delete this answer?')) return;
    await supabase.from('forum_answers').delete().eq('id', aId);
    setQuestions(prev => prev.map(q => q.id === qId ? { ...q, answers: q.answers?.filter(a => a.id !== aId), answer_count: (q.answer_count || 0) - 1 } : q));
  };

  const deleteQuestion = async (qId: string) => {
    if (!confirm('Delete this question and all its answers?')) return;
    await supabase.from('forum_answers').delete().eq('question_id', qId);
    await supabase.from('forum_questions').delete().eq('id', qId);
    setQuestions(prev => prev.filter(q => q.id !== qId));
  };

  const toggleExpand = (id: string) => {
    setQuestions(prev => prev.map(q => q.id === id ? { ...q, expanded: !q.expanded } : q));
    supabase.from('forum_questions').update({ views: (questions.find(q => q.id === id)?.views || 0) + 1 }).eq('id', id).then(() => {});
  };

  const isAIAnswer = (a: ForumAnswer) =>
    a.content.startsWith('[GPT-4o') || a.content.startsWith('[AI Assistant]') || a.author_id === 'ai';

  const filtered = questions
    .filter(q => {
      const s = searchTerm.toLowerCase();
      return (!searchTerm || q.title.toLowerCase().includes(s) || q.content.toLowerCase().includes(s)) && (!tagFilter || q.tags?.includes(tagFilter));
    })
    .sort((a, b) => {
      if (sortBy === 'popular') return b.upvotes - a.upvotes;
      if (sortBy === 'unanswered') return a.answer_count - b.answer_count;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white">Q&amp;A Forum</h3>
            <p className="text-slate-500 text-sm mt-0.5">Ask questions · Anyone answers · GPT-4o moderated · All members read</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 px-2.5 py-1.5 rounded-full border border-emerald-200 dark:border-emerald-800">
              <Shield className="w-3 h-3" /> GPT-4o
            </div>
            <button onClick={() => setShowNewQ(v => !v)}
              className="flex items-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold rounded-xl transition">
              <Plus className="w-4 h-4" /> Ask Question
            </button>
          </div>
        </div>

        {/* New question form */}
        {showNewQ && (
          <div className="border border-primary-200 dark:border-primary-800 rounded-xl p-4 mb-4 bg-primary-50/50 dark:bg-primary-900/10">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-semibold text-slate-900 dark:text-white text-sm">New Question</h4>
              <button onClick={() => setShowNewQ(false)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <input type="text" placeholder="Question title…" value={qTitle} onChange={e => setQTitle(e.target.value)}
              className="w-full px-3 py-2 mb-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500" />
            <textarea placeholder="Describe your question in detail…" value={qContent} onChange={e => setQContent(e.target.value)} rows={3}
              className="w-full px-3 py-2 mb-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none" />
            <div className="flex gap-2">
              <input type="text" placeholder="Tags (comma separated)" value={qTags} onChange={e => setQTags(e.target.value)}
                className="flex-1 px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500" />
              <button onClick={submitQuestion} disabled={!qTitle.trim() || !qContent.trim() || submitting}
                className="px-4 py-2 bg-primary-600 hover:bg-primary-700 disabled:opacity-40 text-white text-sm font-semibold rounded-xl transition flex items-center gap-2">
                {aiChecking ? <><Loader2 className="w-4 h-4 animate-spin" />Checking…</> : submitting ? <><Send className="w-4 h-4" />Posting…</> : <><Send className="w-4 h-4" />Post</>}
              </button>
            </div>
            <p className="text-xs text-slate-400 mt-2 flex items-center gap-1">
              <Bot className="w-3 h-3 text-emerald-500" /> GPT-4o will moderate and auto-suggest tags before publishing
            </p>
          </div>
        )}

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input type="text" placeholder="Search questions…" value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500" />
          </div>
          <select value={tagFilter} onChange={e => setTagFilter(e.target.value)}
            className="px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-primary-500">
            <option value="">All Topics</option>
            {allTags.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <select value={sortBy} onChange={e => setSortBy(e.target.value as any)}
            className="px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-primary-500">
            <option value="latest">Latest First</option>
            <option value="popular">Most Popular</option>
            <option value="unanswered">Unanswered First</option>
          </select>
        </div>
      </div>

      {/* Questions list */}
      {loading ? (
        <div className="flex flex-col items-center py-16">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-600 mb-4" />
          <p className="text-slate-500 text-sm">Loading forum…</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(q => (
            <div key={q.id} className={`bg-white dark:bg-slate-900 rounded-2xl border transition-all ${q.is_resolved ? 'border-emerald-200 dark:border-emerald-800' : 'border-slate-200 dark:border-slate-700'}`}>
              <div className="p-5">
                <div className="flex items-start gap-3">
                  {/* Vote column */}
                  <div className="flex flex-col items-center gap-2 flex-shrink-0 pt-1">
                    <button onClick={() => { supabase.from('forum_questions').update({ upvotes: q.upvotes + 1 }).eq('id', q.id).then(() => setQuestions(prev => prev.map(x => x.id === q.id ? { ...x, upvotes: x.upvotes + 1 } : x))); }}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-primary-600 transition">
                      <ThumbsUp className="w-4 h-4" />
                    </button>
                    <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">{q.upvotes}</span>
                    <div className={`text-center p-1 rounded-lg ${q.answer_count > 0 ? (q.is_resolved ? 'bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-400' : 'bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-400') : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>
                      <MessageCircle className="w-4 h-4 mx-auto" />
                      <span className="text-xs font-semibold">{q.answer_count}</span>
                    </div>
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <button onClick={() => toggleExpand(q.id)} className="text-left flex-1 group">
                        <h4 className="font-semibold text-slate-900 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition text-base leading-snug">
                          {q.is_resolved && <CheckCircle className="w-4 h-4 text-emerald-500 inline mr-1.5 -mt-0.5" />}{q.title}
                        </h4>
                      </button>
                      <button onClick={() => toggleExpand(q.id)} className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition">
                        {q.expanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <span className="text-xs text-slate-500 flex items-center gap-1"><User className="w-3 h-3" />{q.author_name}</span>
                      <span className="text-xs text-slate-400 flex items-center gap-1"><Clock className="w-3 h-3" />{new Date(q.created_at).toLocaleDateString()}</span>
                      <span className="text-xs text-slate-400 flex items-center gap-1"><Eye className="w-3 h-3" />{q.views}</span>
                      {q.tags?.map(tag => (
                        <button key={tag} onClick={() => setTagFilter(tag)}
                          className="text-xs bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 px-2 py-0.5 rounded-full border border-primary-100 dark:border-primary-800 hover:bg-primary-100 transition">
                          #{tag}
                        </button>
                      ))}
                      {q.author_id === profile?.id && (
                        <button onClick={() => deleteQuestion(q.id)} className="ml-auto text-xs text-slate-400 hover:text-red-500 flex items-center gap-1 transition">
                          <Trash2 className="w-3 h-3" /> Delete
                        </button>
                      )}
                    </div>

                    {/* Expanded: answers + input */}
                    {q.expanded && (
                      <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed mb-5 whitespace-pre-wrap">{q.content}</p>

                        {/* Answers */}
                        {(q.answers?.length || 0) > 0 && (
                          <div className="space-y-3 mb-5">
                            <h5 className="text-sm font-semibold text-slate-700 dark:text-slate-300">{q.answer_count} Answer{q.answer_count !== 1 ? 's' : ''}</h5>
                            {q.answers?.map(a => (
                              editingAns?.id === a.id ? (
                                <div key={a.id} className="rounded-xl border border-primary-300 p-4 bg-primary-50 dark:bg-primary-900/10">
                                  <textarea value={editContent} onChange={e => setEditContent(e.target.value)} rows={4}
                                    className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none mb-2" />
                                  <div className="flex gap-2">
                                    <button onClick={saveEdit} className="px-3 py-1.5 bg-primary-600 text-white text-sm rounded-lg hover:bg-primary-700 transition">Save</button>
                                    <button onClick={() => { setEditingAns(null); setEditContent(''); }} className="px-3 py-1.5 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-sm rounded-lg hover:bg-slate-200 transition">Cancel</button>
                                  </div>
                                </div>
                              ) : (
                                <div key={a.id} className={`rounded-xl border p-4 transition ${a.is_accepted ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-900/10' : isAIAnswer(a) ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-900/10' : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50'}`}>
                                  <div className="flex items-start gap-3">
                                    {/* Vote + accept */}
                                    <div className="flex flex-col items-center gap-1 flex-shrink-0 pt-1">
                                      <button onClick={() => { supabase.from('forum_answers').update({ upvotes: a.upvotes + 1 }).eq('id', a.id).then(() => {}); setQuestions(prev => prev.map(x => x.id === q.id ? { ...x, answers: x.answers?.map(aa => aa.id === a.id ? { ...aa, upvotes: aa.upvotes + 1 } : aa) } : x)); }}
                                        className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-primary-600 transition">
                                        <ThumbsUp className="w-4 h-4" />
                                      </button>
                                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">{a.upvotes}</span>
                                      {q.author_id === profile?.id && !a.is_accepted && (
                                        <button title="Accept answer" onClick={() => { supabase.from('forum_answers').update({ is_accepted: true }).eq('id', a.id).then(() => {}); supabase.from('forum_questions').update({ is_resolved: true }).eq('id', q.id).then(() => {}); setQuestions(prev => prev.map(x => x.id === q.id ? { ...x, is_resolved: true, answers: x.answers?.map(aa => aa.id === a.id ? { ...aa, is_accepted: true } : aa) } : x)); }}
                                          className="p-1.5 rounded-lg text-slate-400 hover:bg-emerald-100 dark:hover:bg-emerald-900 hover:text-emerald-600 transition">
                                          <CheckCircle className="w-4 h-4" />
                                        </button>
                                      )}
                                      {a.is_accepted && <CheckCircle className="w-4 h-4 text-emerald-600" />}
                                    </div>
                                    {/* Answer body */}
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-2 mb-2 flex-wrap">
                                        <div className={`w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold ${isAIAnswer(a) ? 'bg-emerald-600' : 'bg-slate-500'}`}>
                                          {isAIAnswer(a) ? <Bot className="w-4 h-4" /> : (a.author_name?.charAt(0) || '?')}
                                        </div>
                                        <span className="text-sm font-medium text-slate-900 dark:text-white">
                                          {isAIAnswer(a) ? (a.content.startsWith('[GPT-4o') ? 'GPT-4o Assistant' : 'AI Assistant') : a.author_name}
                                        </span>
                                        {a.author_role && !isAIAnswer(a) && <span className="text-xs bg-slate-100 dark:bg-slate-700 text-slate-500 px-2 py-0.5 rounded-full">{a.author_role}</span>}
                                        {isAIAnswer(a) && (
                                          <span className="text-xs bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 rounded-full flex items-center gap-1">
                                            <Sparkles className="w-3 h-3" /> {a.content.startsWith('[GPT-4o') ? 'GPT-4o' : 'AI'} Answer
                                          </span>
                                        )}
                                        <span className="text-xs text-slate-400 ml-auto">{new Date(a.created_at).toLocaleDateString()}</span>
                                      </div>
                                      <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                                        {a.content.replace(/^\[(GPT-4o Assistant|AI Assistant)\]\n\n/, '')}
                                      </p>
                                      {a.author_id === profile?.id && !isAIAnswer(a) && (
                                        <div className="flex gap-2 mt-3">
                                          <button onClick={() => { setEditingAns(a); setEditContent(a.content); }} className="flex items-center gap-1 text-xs text-slate-500 hover:text-primary-600 transition">
                                            <Edit3 className="w-3 h-3" /> Edit
                                          </button>
                                          <button onClick={() => deleteAnswer(q.id, a.id)} className="flex items-center gap-1 text-xs text-slate-500 hover:text-red-600 transition">
                                            <Trash2 className="w-3 h-3" /> Delete
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              )
                            ))}
                          </div>
                        )}

                        {/* Answer input */}
                        <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
                          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Your Answer</p>
                          <textarea
                            value={answerInputs[q.id] || ''}
                            onChange={e => setAnswerInputs(prev => ({ ...prev, [q.id]: e.target.value }))}
                            placeholder="Write a helpful answer… (visible to all members)"
                            rows={3}
                            className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none mb-2"
                          />
                          <div className="flex gap-2">
                            <button onClick={() => submitAnswer(q.id)} disabled={!answerInputs[q.id]?.trim()}
                              className="flex items-center gap-1.5 px-4 py-2 bg-primary-600 hover:bg-primary-700 disabled:opacity-40 text-white text-sm font-semibold rounded-xl transition">
                              <Send className="w-4 h-4" /> Post Answer
                            </button>
                            <button onClick={() => requestAIAnswer(q)} disabled={aiAnswering === q.id}
                              className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-sm font-semibold rounded-xl transition">
                              {aiAnswering === q.id
                                ? <><Loader2 className="w-4 h-4 animate-spin" /> Generating…</>
                                : <><Bot className="w-4 h-4" /> Ask GPT-4o</>}
                            </button>
                          </div>
                          <p className="text-xs text-slate-400 mt-2 flex items-center gap-1">
                            <Shield className="w-3 h-3 text-emerald-500" /> All answers GPT-4o moderated · visible to all members
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// AI CAREER ROADMAP MODAL — GPT-4o generated
// ══════════════════════════════════════════════════════════════

const LANGUAGES: Language[] = [
  { name: 'Python',     icon: '🐍', use: 'Data Science & AI' },
  { name: 'JavaScript', icon: '⚡', use: 'Web Development' },
  { name: 'Java',       icon: '☕', use: 'Enterprise & Android' },
  { name: 'TypeScript', icon: '🔷', use: 'Typed JS Apps' },
  { name: 'Rust',       icon: '⚙️', use: 'Systems Programming' },
  { name: 'Go',         icon: '🦫', use: 'Cloud & Backend' },
  { name: 'C++',        icon: '🔩', use: 'Performance & Games' },
  { name: 'Swift',      icon: '🍎', use: 'iOS / macOS Apps' },
  { name: 'Kotlin',     icon: '🎯', use: 'Android & JVM' },
  { name: 'Ruby',       icon: '💎', use: 'Web & Scripting' },
];

function RoadmapModal({ onClose }: { onClose: () => void }) {
  const [view,         setView]         = useState<'picker' | 'loading' | 'roadmap'>('picker');
  const [selLang,      setSelLang]      = useState<Language | null>(null);
  const [roadmap,      setRoadmap]      = useState<Roadmap | null>(null);
  const [expanded,     setExpanded]     = useState<Set<string>>(new Set());
  const [provider,     setProvider]     = useState<'openai' | 'claude'>('openai');

  const toggleStep = (id: string) => setExpanded(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const generate = async (lang: Language) => {
    setSelLang(lang); setView('loading'); setExpanded(new Set());
    const { roadmap: r, provider: p } = await generateRoadmap(lang.name, lang.use);
    setRoadmap(r); setProvider(p); setView('roadmap');
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[88vh] flex flex-col border border-slate-200 dark:border-slate-700">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex-shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary-600" />
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">AI Career Roadmap</h2>
            {view === 'roadmap' && (
              <span className="text-xs bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 rounded-full">
                {provider === 'openai' ? 'GPT-4o' : 'Claude'}
              </span>
            )}
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition">
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {/* Language picker */}
          {view === 'picker' && (
            <div>
              <p className="text-slate-500 text-sm mb-5">
                Select a language — {OPENAI_KEY ? 'GPT-4o' : 'AI'} will generate a personalised, step-by-step roadmap with real code examples.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {LANGUAGES.map(lang => (
                  <button key={lang.name} onClick={() => generate(lang)}
                    className="flex flex-col items-center p-4 bg-slate-50 dark:bg-slate-800 hover:bg-primary-50 dark:hover:bg-primary-900/20 border border-slate-200 dark:border-slate-700 hover:border-primary-400 rounded-xl transition-all group">
                    <span className="text-3xl mb-2 group-hover:scale-110 transition-transform">{lang.icon}</span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">{lang.name}</span>
                    <span className="text-xs text-slate-500 mt-0.5 text-center">{lang.use}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Loading */}
          {view === 'loading' && (
            <div className="flex flex-col items-center justify-center py-20">
              <div className="w-16 h-16 rounded-2xl bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center mb-5">
                <Brain className="w-8 h-8 text-emerald-600 animate-pulse" />
              </div>
              <p className="text-2xl mb-1">{selLang?.icon}</p>
              <p className="text-lg font-semibold text-slate-900 dark:text-white">{selLang?.name}</p>
              <p className="text-sm text-slate-500 mt-1">
                {OPENAI_KEY ? 'GPT-4o' : 'AI'} is generating your personalised roadmap…
              </p>
            </div>
          )}

          {/* Roadmap */}
          {view === 'roadmap' && roadmap && (
            <div>
              <div className="flex items-center gap-3 mb-6">
                <button onClick={() => setView('picker')} className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition">
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <h3 className="font-semibold text-slate-900 dark:text-white">{selLang?.icon} {selLang?.name} Roadmap</h3>
                <span className="ml-auto text-xs bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300 px-3 py-1 rounded-full font-medium">{roadmap.duration}</span>
              </div>

              {roadmap.phases?.map((phase, pi) => (
                <div key={pi} className="mb-6">
                  <p className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-3">{phase.phase}</p>
                  {phase.steps?.map((step, si) => {
                    const id = `${pi}-${si}`;
                    const isOpen = expanded.has(id);
                    return (
                      <div key={si} className={`border rounded-xl mb-2.5 overflow-hidden transition-colors ${isOpen ? 'border-primary-300 dark:border-primary-700 bg-white dark:bg-slate-800' : 'border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/60'}`}>
                        <button onClick={() => toggleStep(id)} className="w-full flex items-center gap-3 px-4 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800 transition">
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold flex-shrink-0 transition-colors ${isOpen ? 'bg-primary-600 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-500'}`}>{step.num}</div>
                          <span className="flex-1 text-sm font-medium text-slate-900 dark:text-white">{step.title}</span>
                          <span className="text-xs text-slate-400 mr-2 hidden sm:block">{step.time}</span>
                          {isOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                        </button>
                        {isOpen && (
                          <div className="px-4 pb-5 border-t border-slate-100 dark:border-slate-700 pt-4">
                            <div className="inline-flex items-center gap-1.5 mb-3 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 text-xs font-medium px-2.5 py-1 rounded-full">
                              <Sparkles className="w-3 h-3" /> {provider === 'openai' ? 'GPT-4o' : 'AI'} Generated
                            </div>
                            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4">{step.description}</p>
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Resources</p>
                            <div className="flex flex-wrap gap-2 mb-4">
                              {step.resources?.map((r, i) => <span key={i} className="text-xs bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-2.5 py-1 rounded-lg">{r}</span>)}
                            </div>
                            {step.code && (
                              <>
                                <div className="flex items-center gap-1.5 mb-2">
                                  <Code2 className="w-3.5 h-3.5 text-slate-400" />
                                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Code Example</p>
                                </div>
                                <pre className="bg-slate-900 dark:bg-slate-950 text-green-400 text-xs p-4 rounded-xl overflow-x-auto leading-relaxed font-mono border border-slate-800">{step.code}</pre>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// HOME CONTENT
// ══════════════════════════════════════════════════════════════

function HomeContent() {
  const { profile } = useAuth();
  const [stats,          setStats]          = useState({ activeMentorships: 0, upcomingEvents: 0, badgesEarned: 0 });
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [loading,        setLoading]        = useState(true);
  const [showRoadmap,    setShowRoadmap]     = useState(false);

  useEffect(() => { if (profile) { loadStats(); loadRecentActivity(); } }, [profile]);

  const loadStats = async () => {
    if (!profile) return;
    try {
      const { data: sessions } = await supabase.from('mentorship_sessions').select('*')
        .or(`student_id.eq.${profile.id},alumni_id.eq.${profile.id}`)
        .gte('scheduled_at', new Date().toISOString()).eq('status', 'scheduled');

      const { data: regs } = await supabase.from('event_registrations').select('event_id').eq('user_id', profile.id);
      let upcomingEventsCount = 0;
      if (regs?.length) {
        const { data: ev } = await supabase.from('events').select('*')
          .in('id', regs.map((r: any) => r.event_id)).gte('scheduled_at', new Date().toISOString());
        upcomingEventsCount = ev?.length || 0;
      }
      const { data: completed } = await supabase.from('mentorship_sessions').select('*')
        .or(`student_id.eq.${profile.id},alumni_id.eq.${profile.id}`).eq('status', 'completed');

      setStats({ activeMentorships: sessions?.length || 0, upcomingEvents: upcomingEventsCount, badgesEarned: completed?.length || 0 });
    } catch { /* silent */ }
  };

  const loadRecentActivity = async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const activities: any[] = [];
      const { data: sessions } = await supabase.from('mentorship_sessions')
        .select('*,alumni:alumni_id(id,full_name),student:student_id(id,full_name)')
        .or(`student_id.eq.${profile.id},alumni_id.eq.${profile.id}`)
        .order('created_at', { ascending: false }).limit(3);
      sessions?.forEach((s: any) => {
        const other = s.student_id === profile.id ? s.alumni : s.student;
        activities.push({ text: `Session with ${other?.full_name} ${s.status === 'scheduled' ? 'scheduled' : 'completed'}`, time: new Date(s.created_at).toLocaleDateString(), ts: new Date(s.created_at) });
      });
      const { data: questions } = await supabase.from('forum_questions').select('*').eq('author_id', profile.id).order('created_at', { ascending: false }).limit(2);
      questions?.forEach((q: any) => activities.push({ text: `Asked: "${q.title}"`, time: new Date(q.created_at).toLocaleDateString(), ts: new Date(q.created_at) }));
      const { data: regs } = await supabase.from('event_registrations').select('*,event:events(title)').eq('user_id', profile.id).order('created_at', { ascending: false }).limit(2);
      regs?.forEach((r: any) => activities.push({ text: `Registered for "${r.event?.title || 'an event'}"`, time: new Date(r.created_at).toLocaleDateString(), ts: new Date(r.created_at) }));
      activities.sort((a, b) => b.ts - a.ts);
      setRecentActivity(activities.slice(0, 4));
    } catch { /* silent */ }
    setLoading(false);
  };

  return (
    <div className="space-y-6">
      {/* Stat cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          { label: 'Active Mentorships', val: stats.activeMentorships, icon: Video,    border: 'border-primary-600' },
          { label: 'Upcoming Events',    val: stats.upcomingEvents,    icon: Calendar, border: 'border-primary-400' },
          { label: 'Badges Earned',      val: stats.badgesEarned,      icon: Award,    border: 'border-primary-300' },
        ].map(({ label, val, icon: Icon, border }) => (
          <div key={label} className={`bg-white/80 dark:bg-slate-900/70 p-6 rounded-xl shadow-lg border-l-4 ${border}`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-slate-600 dark:text-slate-300 text-sm">{label}</p>
                <p className="text-3xl font-bold text-slate-900 dark:text-white mt-1">{val}</p>
              </div>
              <Icon className="w-12 h-12 text-primary-400 opacity-60" />
            </div>
          </div>
        ))}
      </div>

      {/* Recent activity */}
      <div className="bg-white/80 dark:bg-slate-900/70 rounded-xl shadow-lg p-6 border border-white/30 dark:border-slate-700">
        <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-4">Recent Activity</h3>
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" />
            <span className="ml-2 text-slate-600 dark:text-slate-300 text-sm">Loading…</span>
          </div>
        ) : recentActivity.length === 0 ? (
          <p className="text-slate-500 text-center py-8">No recent activity yet. Start exploring!</p>
        ) : (
          <div className="space-y-3">
            {recentActivity.map((a, i) => (
              <div key={i} className="flex items-start gap-4 p-4 bg-slate-50 dark:bg-slate-800 rounded-lg">
                <div className="w-2 h-2 rounded-full bg-primary-600 mt-2 flex-shrink-0" />
                <div className="flex-1">
                  <p className="text-slate-900 dark:text-white text-sm">{a.text}</p>
                  <p className="text-xs text-slate-500 mt-1">{a.time}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* AI Career card */}
      <div className="bg-gradient-to-r from-primary-600 to-primary-700 rounded-xl shadow-lg p-6 text-white">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-5 h-5 text-primary-200" />
              <h3 className="text-xl font-bold">AI Career Guidance</h3>
              {OPENAI_KEY && (
                <span className="text-xs bg-white/20 px-2 py-0.5 rounded-full font-medium">GPT-4o</span>
              )}
            </div>
            <p className="text-primary-100 mb-5 max-w-lg">
              Get a personalised, step-by-step learning roadmap for any programming language — with real code examples, curated resources, and realistic timelines. Powered by {OPENAI_KEY ? 'GPT-4o' : 'AI'}.
            </p>
            <button
              onClick={() => setShowRoadmap(true)}
              className="inline-flex items-center gap-2 bg-white text-primary-600 px-6 py-2.5 rounded-lg font-semibold hover:bg-primary-50 transition shadow-md"
            >
              <Code2 className="w-4 h-4" /> View Recommendations
            </button>
          </div>
          <div className="hidden sm:flex w-16 h-16 rounded-2xl bg-white/10 items-center justify-center ml-6 flex-shrink-0">
            <Brain className="w-8 h-8 text-white/80" />
          </div>
        </div>
      </div>

      {showRoadmap && <RoadmapModal onClose={() => setShowRoadmap(false)} />}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// MAIN STUDENT DASHBOARD
// ══════════════════════════════════════════════════════════════

export default function StudentDashboard() {
  const { profile, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [activeTab,   setActiveTab]   = useState('home');
  const [showProfile, setShowProfile] = useState(false);

  const navigation = [
    { id: 'home',          name: 'Home',             icon: Home },
    { id: 'students',      name: 'Students',          icon: Users },
    { id: 'search',        name: 'Find Mentors',      icon: Search },
    { id: 'mentorship',    name: 'My Mentors',        icon: Video },
    { id: 'forum',         name: 'Q&A Forum',         icon: HelpCircle },
    { id: 'library',       name: 'Knowledge Library', icon: BookOpen },
    { id: 'events',        name: 'Events',            icon: Calendar },
    { id: 'opportunities', name: 'Opportunities',     icon: Briefcase },
  ];

  const subtitles: Record<string, string> = {
    home:          "Welcome back! Here's your overview",
    students:      'Connect with fellow students · GPT-4o monitored chat',
    search:        'GPT-4o powered mentor matching based on your profile',
    mentorship:    'Track your mentorship journey',
    forum:         'Ask questions · GPT-4o moderated · All members read',
    library:       'Browse curated knowledge and resources',
    events:        'Join workshops and webinars',
    opportunities: 'Discover internships and jobs',
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'home':          return <HomeContent />;
      case 'students':      return <StudentDirectory />;
      case 'search':        return <AlumniSearch />;
      case 'mentorship':    return <MentorshipRequests />;
      case 'forum':         return <ForumSection />;
      case 'library':       return <KnowledgeLibrary />;
      case 'events':        return <Events />;
      case 'opportunities': return <Opportunities />;
      default:              return <HomeContent />;
    }
  };

  return (
    <div className="min-h-screen bg-dark flex transition-colors duration-500">
      {/* Sidebar */}
      <aside className="w-64 bg-dark-card shadow-lg fixed h-full backdrop-blur-md border-r border-white/10">
        <div className="p-6 border-b border-white/10">
          <h1 className="text-2xl font-bold text-white">Edu<span className="text-primary-500">Connect</span></h1>
          <p className="text-sm text-gray-400 mt-1">Student Portal</p>
        </div>
        <nav className="p-4 space-y-2">
          {navigation.map(item => {
            const Icon = item.icon;
            return (
              <button key={item.id} onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg font-semibold transition focus:outline-none focus:ring-2 focus:ring-primary-400 focus:ring-offset-2
                  ${activeTab === item.id
                    ? 'bg-primary-100 text-primary-700 shadow-md border border-primary-300'
                    : 'text-gray-300 hover:bg-primary-900/20 hover:text-primary-300'}`}
                style={{ minHeight: 40 }}>
                <Icon className="w-5 h-5" /><span className="font-medium">{item.name}</span>
              </button>
            );
          })}
        </nav>

        {/* User strip */}
        <div className="absolute bottom-0 w-64 p-4 border-t border-white/10 bg-dark-light">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-full bg-primary-600 flex items-center justify-center text-white font-semibold shadow-lg">
              {profile?.full_name?.charAt(0) || 'S'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-white truncate">{profile?.full_name}</p>
              <p className="text-xs text-gray-400 truncate">{profile?.email}</p>
            </div>
            <button onClick={toggleTheme} className="p-2 rounded-lg hover:bg-white/10 transition" aria-label="Toggle theme">
              {theme === 'dark' ? <Sun className="w-4 h-4 text-gray-300" /> : <Moon className="w-4 h-4 text-gray-300" />}
            </button>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setShowProfile(true)}
              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-white/10 hover:bg-white/20 rounded-lg transition text-sm">
              <User className="w-4 h-4 text-gray-300" /><span className="text-gray-300">Profile</span>
            </button>
            <button onClick={signOut}
              className="flex items-center justify-center gap-2 px-3 py-2 bg-red-900/40 hover:bg-red-900/60 text-red-400 rounded-lg transition text-sm">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 ml-64 p-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-3xl font-bold text-slate-900 dark:text-white">
                {navigation.find(n => n.id === activeTab)?.name || 'Dashboard'}
              </h2>
              <p className="text-slate-600 dark:text-slate-300 mt-1 text-sm">
                {subtitles[activeTab] || ''}
              </p>
            </div>
            <button className="p-3 rounded-full hover:bg-primary-50 dark:hover:bg-slate-800 transition relative">
              <Bell className="w-6 h-6 text-primary-700 dark:text-slate-200" />
              <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full" />
            </button>
          </div>
          {renderContent()}
        </div>
      </main>

      {showProfile && <ProfileSetup onClose={() => setShowProfile(false)} />}
    </div>
  );
}