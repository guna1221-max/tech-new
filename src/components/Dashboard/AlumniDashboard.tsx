// src/components/Dashboard/AlumniDashboard.tsx
// Fully dynamic — all data from Supabase. Add, edit, delete events, jobs, requests, workshops.

import { useState, useEffect, useRef } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabase";
import {
  Home, MessageCircle, Video, BookOpen, Calendar, Briefcase,
  HelpCircle, User, LogOut, Award, Bell, Users, Plus, Edit3,
  Trash2, X, Check, ChevronDown, Clock, MapPin, Star, Save,
  Loader2, AlertTriangle, Brain, Sparkles, Shield, Wifi,
  Search, Filter, RefreshCw, ExternalLink, UserCheck,
} from "lucide-react";

import Chat from "../Chat/Chat";
import StudentDirectory from "../Student/StudentDirectory";
import Forum from "../Forum/Forum";
import KnowledgeLibrary from "../Knowledge/KnowledgeLibrary";
import Events from "../Events/Events";
import Opportunities from "../Opportunities/Opportunities";
import MentorshipManagement from "../Mentorship/MentorshipManagement";
import ProfileSetup from "../Profile/ProfileSetup";
import VideoCall from "../Student/VideoCall";

// ─── Types ────────────────────────────────────────────────────────────────────

interface MentorshipRequest {
  id: string;
  student_id: string;
  alumni_id: string;
  message: string;
  status: "pending" | "accepted" | "declined";
  topic: string;
  created_at: string;
  student?: { full_name: string; email: string; department?: string };
}

interface AlumniEvent {
  id: string;
  host_id: string;
  title: string;
  description: string;
  scheduled_at: string;
  location: string;
  type: "workshop" | "webinar" | "talk" | "networking";
  max_participants: number;
  registered_count: number;
  status: "upcoming" | "live" | "completed" | "cancelled";
  tags: string[];
}

interface AlumniJob {
  id: string;
  posted_by: string;
  title: string;
  company: string;
  location: string;
  type: "full-time" | "part-time" | "internship" | "contract";
  description: string;
  requirements: string;
  apply_link: string;
  deadline: string;
  created_at: string;
  active: boolean;
}

interface AlumniStats {
  totalMentees: number;
  mentorshipHours: number;
  avgRating: number;
  pendingRequests: number;
  eventsHosted: number;
  jobsPosted: number;
}

// ─── Reusable inline text input ───────────────────────────────────────────────

function Field({
  label, value, onChange, type = "text", placeholder = "", textarea = false, required = false,
}: {
  label: string; value: string; onChange: (v: string) => void;
  type?: string; placeholder?: string; textarea?: boolean; required?: boolean;
}) {
  const base =
    "w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 " +
    "bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white " +
    "placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500";
  return (
    <div>
      <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1 block">
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {textarea ? (
        <textarea value={value} onChange={e => onChange(e.target.value)}
          placeholder={placeholder} rows={3} className={`${base} resize-none`} />
      ) : (
        <input type={type} value={value} onChange={e => onChange(e.target.value)}
          placeholder={placeholder} className={base} />
      )}
    </div>
  );
}

// ─── Confirm Dialog ───────────────────────────────────────────────────────────

function ConfirmDialog({ message, onConfirm, onCancel }: {
  message: string; onConfirm: () => void; onCancel: () => void;
}) {
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[80] flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-sm p-6
                      border border-slate-200 dark:border-slate-700">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400" />
          </div>
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{message}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={onConfirm}
            className="flex-1 py-2 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-xl transition text-sm">
            Delete
          </button>
          <button onClick={onCancel}
            className="flex-1 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300
                       font-semibold rounded-xl transition text-sm">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── StatCard ────────────────────────────────────────────────────────────────

function StatCard({
  title, value, icon, sub, loading,
}: {
  title: string; value: string | number; icon: React.ReactNode; sub?: string; loading?: boolean;
}) {
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700
                    p-5 rounded-2xl shadow-sm hover:shadow-md transition-shadow duration-200">
      <p className="text-slate-500 dark:text-slate-400 text-sm">{title}</p>
      {loading ? (
        <div className="h-9 flex items-center mt-1">
          <Loader2 className="w-5 h-5 text-primary-400 animate-spin" />
        </div>
      ) : (
        <p className="text-3xl font-bold text-slate-900 dark:text-white mt-1">{value}</p>
      )}
      {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
      <div className="text-primary-600 dark:text-primary-400 mt-3 w-6 h-6">{icon}</div>
    </div>
  );
}

// ─── Event Form Modal ─────────────────────────────────────────────────────────

function EventFormModal({
  initial,
  onSave,
  onClose,
}: {
  initial?: Partial<AlumniEvent>;
  onSave: (data: Partial<AlumniEvent>) => Promise<void>;
  onClose: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title:            initial?.title || "",
    description:      initial?.description || "",
    scheduled_at:     initial?.scheduled_at?.slice(0, 16) || "",
    location:         initial?.location || "",
    type:             initial?.type || "workshop",
    max_participants: String(initial?.max_participants || 30),
    tags:             (initial?.tags || []).join(", "),
  });

  const set = (k: string) => (v: string) => setForm(f => ({ ...f, [k]: v }));

  const handleSave = async () => {
    if (!form.title || !form.scheduled_at) return;
    setSaving(true);
    await onSave({
      ...form,
      max_participants: Number(form.max_participants),
      tags: form.tags.split(",").map(t => t.trim()).filter(Boolean),
    });
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-lg
                      border border-slate-200 dark:border-slate-700 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-700 sticky top-0 bg-white dark:bg-slate-900">
          <h3 className="font-semibold text-slate-900 dark:text-white">
            {initial?.id ? "Edit Event" : "Host New Event"}
          </h3>
          <button onClick={onClose} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg">
            <X className="w-4 h-4 text-slate-400" />
          </button>
        </div>
        <div className="p-5 space-y-3">
          <Field label="Title" value={form.title} onChange={set("title")} placeholder="Event title" required />
          <Field label="Description" value={form.description} onChange={set("description")}
            placeholder="What will attendees learn or experience?" textarea />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date & Time" value={form.scheduled_at} onChange={set("scheduled_at")} type="datetime-local" required />
            <Field label="Location / Link" value={form.location} onChange={set("location")} placeholder="Venue or URL" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1 block">Type</label>
              <select value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value as any }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500">
                <option value="workshop">Workshop</option>
                <option value="webinar">Webinar</option>
                <option value="talk">Talk</option>
                <option value="networking">Networking</option>
              </select>
            </div>
            <Field label="Max Participants" value={form.max_participants} onChange={set("max_participants")} type="number" />
          </div>
          <Field label="Tags (comma separated)" value={form.tags} onChange={set("tags")} placeholder="python, ml, career" />
          <button onClick={handleSave} disabled={!form.title || !form.scheduled_at || saving}
            className="w-full py-2.5 bg-primary-600 hover:bg-primary-700 disabled:opacity-40 text-white
                       font-semibold rounded-xl transition flex items-center justify-center gap-2">
            {saving ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving…</> : <><Save className="w-4 h-4" /> {initial?.id ? "Save Changes" : "Create Event"}</>}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Job Form Modal ───────────────────────────────────────────────────────────

function JobFormModal({
  initial,
  onSave,
  onClose,
}: {
  initial?: Partial<AlumniJob>;
  onSave: (data: Partial<AlumniJob>) => Promise<void>;
  onClose: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title:        initial?.title || "",
    company:      initial?.company || "",
    location:     initial?.location || "",
    type:         initial?.type || "full-time",
    description:  initial?.description || "",
    requirements: initial?.requirements || "",
    apply_link:   initial?.apply_link || "",
    deadline:     initial?.deadline?.slice(0, 10) || "",
  });

  const set = (k: string) => (v: string) => setForm(f => ({ ...f, [k]: v }));

  const handleSave = async () => {
    if (!form.title || !form.company) return;
    setSaving(true);
    await onSave({ ...form, active: true });
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-lg
                      border border-slate-200 dark:border-slate-700 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-700 sticky top-0 bg-white dark:bg-slate-900">
          <h3 className="font-semibold text-slate-900 dark:text-white">
            {initial?.id ? "Edit Job" : "Post a Job"}
          </h3>
          <button onClick={onClose} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg">
            <X className="w-4 h-4 text-slate-400" />
          </button>
        </div>
        <div className="p-5 space-y-3">
          <Field label="Job Title" value={form.title} onChange={set("title")} placeholder="e.g. Software Engineer" required />
          <Field label="Company" value={form.company} onChange={set("company")} placeholder="Company name" required />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Location" value={form.location} onChange={set("location")} placeholder="City or Remote" />
            <div>
              <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1 block">Type</label>
              <select value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value as any }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500">
                <option value="full-time">Full-time</option>
                <option value="part-time">Part-time</option>
                <option value="internship">Internship</option>
                <option value="contract">Contract</option>
              </select>
            </div>
          </div>
          <Field label="Description" value={form.description} onChange={set("description")}
            placeholder="Role description and responsibilities…" textarea />
          <Field label="Requirements" value={form.requirements} onChange={set("requirements")}
            placeholder="Skills and qualifications needed…" textarea />
          <Field label="Apply Link" value={form.apply_link} onChange={set("apply_link")} placeholder="https://…" type="url" />
          <Field label="Application Deadline" value={form.deadline} onChange={set("deadline")} type="date" />
          <button onClick={handleSave} disabled={!form.title || !form.company || saving}
            className="w-full py-2.5 bg-primary-600 hover:bg-primary-700 disabled:opacity-40 text-white
                       font-semibold rounded-xl transition flex items-center justify-center gap-2">
            {saving ? <><Loader2 className="w-4 h-4 animate-spin" /> Posting…</> : <><Briefcase className="w-4 h-4" /> {initial?.id ? "Save Changes" : "Post Job"}</>}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── AlumniDashboard ──────────────────────────────────────────────────────────

export default function AlumniDashboard() {
  const { profile, signOut } = useAuth();
  const [activeTab, setActiveTab]   = useState("home");
  const [showProfile, setShowProfile] = useState(false);
  const [videoTarget, setVideoTarget] = useState<any>(null);

  const navigation = [
    { id: "home",       name: "Home",         icon: Home },
    { id: "students",   name: "Students",     icon: User },
    { id: "mentorship", name: "My Mentees",   icon: Users },
    { id: "chat",       name: "Messages",     icon: MessageCircle },
    { id: "sessions",   name: "Sessions",     icon: Video },
    { id: "forum",      name: "Forum",        icon: HelpCircle },
    { id: "library",    name: "Knowledge",    icon: BookOpen },
    { id: "events",     name: "Events",       icon: Calendar },
    { id: "opportunities", name: "Jobs",      icon: Briefcase },
  ];

  const renderContent = () => {
    switch (activeTab) {
      case "home":         return <HomeContent setVideoTarget={setVideoTarget} />;
      case "students":     return <StudentDirectory />;
      case "mentorship":   return <MentorshipManagement />;
      case "chat":         return <Chat />;
      case "sessions":     return <MentorshipManagement />;
      case "forum":        return <Forum />;
      case "library":      return <KnowledgeLibrary />;
      case "events":       return <AlumniEventsManager />;
      case "opportunities":return <AlumniJobsManager />;
      default:             return <HomeContent setVideoTarget={setVideoTarget} />;
    }
  };

  return (
    <div className="min-h-screen bg-dark flex transition-colors duration-500">

      {/* ── Sidebar ── */}
      <aside className="w-64 bg-dark-card shadow-lg fixed h-full backdrop-blur-md border-r border-white/10 flex flex-col">
        <div className="p-6 border-b border-white/10 flex-shrink-0">
          <h1 className="text-2xl font-bold text-white">
            Edu<span className="text-primary-500">Connect</span>
          </h1>
          <p className="text-sm text-gray-400 mt-1">Alumni Portal</p>
        </div>

        <nav className="p-4 space-y-1 flex-1 overflow-y-auto">
          {navigation.map(item => {
            const Icon = item.icon;
            return (
              <button key={item.id} onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl font-medium transition-all text-sm
                  ${activeTab === item.id
                    ? "bg-primary-600 text-white shadow-lg shadow-primary-900/30"
                    : "text-gray-400 hover:bg-white/10 hover:text-white"
                  }`}
              >
                <Icon className="w-5 h-5 flex-shrink-0" />
                {item.name}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 flex-shrink-0">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-full bg-primary-600 text-white flex items-center justify-center font-bold flex-shrink-0">
              {profile?.full_name?.charAt(0) || "A"}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white truncate">{profile?.full_name}</p>
              <p className="text-xs text-gray-400 truncate">{profile?.email}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setShowProfile(true)}
              className="flex-1 flex items-center justify-center gap-2 px-3 py-2
                         bg-white/10 hover:bg-white/20 rounded-xl text-sm text-gray-300 transition">
              <User className="w-4 h-4" /> Profile
            </button>
            <button onClick={signOut}
              className="px-3 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-xl transition">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* ── Main ── */}
      <main className="flex-1 ml-64 p-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex justify-end mb-6">
            <NotificationBell alumniId={profile?.id} />
          </div>
          {renderContent()}
        </div>
      </main>

      {showProfile && <ProfileSetup onClose={() => setShowProfile(false)} />}

      {videoTarget && (
        <VideoCall
          participant={videoTarget}
          onClose={() => setVideoTarget(null)}
          onEnd={() => setVideoTarget(null)}
        />
      )}
    </div>
  );
}

// ─── Notification Bell ────────────────────────────────────────────────────────

function NotificationBell({ alumniId }: { alumniId?: string }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!alumniId) return;
    supabase
      .from("mentorship_requests")
      .select("id", { count: "exact" })
      .eq("alumni_id", alumniId)
      .eq("status", "pending")
      .then(({ count: c }) => setCount(c || 0));
  }, [alumniId]);

  return (
    <button className="p-3 rounded-full hover:bg-white/10 relative transition">
      <Bell className="w-6 h-6 text-gray-300" />
      {count > 0 && (
        <span className="absolute top-2 right-2 w-4 h-4 bg-red-500 rounded-full text-white
                         text-xs flex items-center justify-center font-bold">
          {count > 9 ? "9+" : count}
        </span>
      )}
    </button>
  );
}

// ─── Home Content ─────────────────────────────────────────────────────────────

function HomeContent({ setVideoTarget }: { setVideoTarget: (t: any) => void }) {
  const { profile } = useAuth();
  const [stats, setStats]     = useState<AlumniStats | null>(null);
  const [requests, setRequests] = useState<MentorshipRequest[]>([]);
  const [loadingStats, setLoadingStats]     = useState(true);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [processingId, setProcessingId]     = useState<string | null>(null);
  const [showEventForm, setShowEventForm]   = useState(false);
  const [showJobForm, setShowJobForm]       = useState(false);
  const [avgRating, setAvgRating]           = useState<number | null>(null);

  useEffect(() => {
    if (profile?.id) {
      loadStats();
      loadRequests();
      loadRating();
    }
  }, [profile?.id]);

  const loadStats = async () => {
    setLoadingStats(true);
    try {
      const [
        { data: sessions },
        { data: mentees },
        { count: pendingCount },
        { data: events },
        { count: jobCount },
      ] = await Promise.all([
        supabase.from("mentorship_sessions")
          .select("duration_minutes")
          .eq("alumni_id", profile!.id)
          .eq("status", "completed"),
        supabase.from("mentorship_relationships")
          .select("student_id")
          .eq("alumni_id", profile!.id)
          .eq("status", "active"),
        supabase.from("mentorship_requests")
          .select("id", { count: "exact" })
          .eq("alumni_id", profile!.id)
          .eq("status", "pending"),
        supabase.from("workshops")
          .select("id")
          .eq("host_id", profile!.id),
        supabase.from("alumni_jobs")
          .select("id", { count: "exact" })
          .eq("posted_by", profile!.id)
          .eq("active", true),
      ]);

      const totalMinutes = (sessions || []).reduce(
        (sum: number, s: any) => sum + (s.duration_minutes || 0), 0
      );

      setStats({
        totalMentees:    mentees?.length || 0,
        mentorshipHours: Math.round(totalMinutes / 60),
        avgRating:       0,
        pendingRequests: pendingCount || 0,
        eventsHosted:    events?.length || 0,
        jobsPosted:      jobCount || 0,
      });
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingStats(false);
    }
  };

  const loadRating = async () => {
    const { data } = await supabase
      .from("session_ratings")
      .select("overall")
      .eq("rated_id", profile!.id);
    if (data && data.length > 0) {
      const avg = data.reduce((s: number, r: any) => s + r.overall, 0) / data.length;
      setAvgRating(Math.round(avg * 10) / 10);
    }
  };

  const loadRequests = async () => {
    setLoadingRequests(true);
    try {
      const { data, error } = await supabase
        .from("mentorship_requests")
        .select(`
          id, student_id, alumni_id, message, status, topic, created_at,
          student:student_id ( full_name, email )
        `)
        .eq("alumni_id", profile!.id)
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(5);

      if (!error && data) setRequests(data as any);
    } catch (e) { console.error(e); }
    finally { setLoadingRequests(false); }
  };

  const handleRequest = async (id: string, status: "accepted" | "declined") => {
    setProcessingId(id);
    const req = requests.find(r => r.id === id);

    await supabase
      .from("mentorship_requests")
      .update({ status })
      .eq("id", id);

    if (status === "accepted" && req) {
      await supabase.from("mentorship_relationships").upsert({
        alumni_id:  profile!.id,
        student_id: req.student_id,
        status: "active",
        created_at: new Date().toISOString(),
      });
    }

    setRequests(prev => prev.filter(r => r.id !== id));
    setStats(prev => prev ? { ...prev, pendingRequests: Math.max(0, prev.pendingRequests - 1) } : prev);
    setProcessingId(null);
  };

  const saveEvent = async (data: Partial<AlumniEvent>) => {
    await supabase.from("workshops").insert({
      ...data,
      host_id: profile!.id,
      registered_count: 0,
      status: "upcoming",
    });
    setShowEventForm(false);
    loadStats();
  };

  const saveJob = async (data: Partial<AlumniJob>) => {
    await supabase.from("alumni_jobs").insert({
      ...data,
      posted_by: profile!.id,
      created_at: new Date().toISOString(),
    });
    setShowJobForm(false);
    loadStats();
  };

  const statItems = [
    { title: "Active Mentees",     value: stats?.totalMentees    ?? "—", icon: <Users className="w-5 h-5" /> },
    { title: "Mentorship Hours",   value: stats?.mentorshipHours ?? "—", icon: <Video className="w-5 h-5" />, sub: "total completed" },
    { title: "Reputation Score",   value: avgRating !== null ? avgRating : "—", icon: <Award className="w-5 h-5" />, sub: avgRating !== null ? "based on ratings" : "no ratings yet" },
    { title: "Pending Requests",   value: stats?.pendingRequests ?? "—", icon: <Bell className="w-5 h-5" /> },
    { title: "Events Hosted",      value: stats?.eventsHosted    ?? "—", icon: <Calendar className="w-5 h-5" /> },
    { title: "Active Job Posts",   value: stats?.jobsPosted      ?? "—", icon: <Briefcase className="w-5 h-5" /> },
  ];

  return (
    <div className="space-y-8">

      {/* ── Hero ── */}
      <div className="bg-gradient-to-r from-primary-600 to-primary-700 text-white p-8 rounded-2xl shadow-lg">
        <h2 className="text-3xl font-bold mb-1">
          Welcome back, {profile?.full_name?.split(" ")[0]} 👋
        </h2>
        <p className="text-primary-100 mb-6">
          Empower students, share knowledge, and build the future.
        </p>
        <div className="flex flex-wrap gap-3">
          <button onClick={() => setShowEventForm(true)}
            className="flex items-center gap-2 px-5 py-2.5 bg-amber-400 hover:bg-amber-500
                       text-black font-semibold rounded-xl transition">
            <Plus className="w-4 h-4" /> Host Event
          </button>
          <button onClick={() => setShowJobForm(true)}
            className="flex items-center gap-2 px-5 py-2.5 border border-white/60 hover:bg-white/10
                       text-white font-semibold rounded-xl transition">
            <Briefcase className="w-4 h-4" /> Post Job
          </button>
        </div>
      </div>

      {/* ── Stats ── */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {statItems.map((s, i) => (
          <StatCard key={i} title={s.title} value={s.value}
            icon={s.icon} sub={s.sub} loading={loadingStats} />
        ))}
      </div>

      {/* ── Pending Requests ── */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-primary-600" />
            Pending Mentorship Requests
          </h3>
          <button onClick={loadRequests}
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition">
            <RefreshCw className="w-4 h-4 text-slate-400" />
          </button>
        </div>

        {loadingRequests ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="w-6 h-6 text-primary-600 animate-spin" />
          </div>
        ) : requests.length === 0 ? (
          <div className="text-center py-10">
            <UserCheck className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
            <p className="text-slate-500 dark:text-slate-400 text-sm">No pending requests right now.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {requests.map(req => (
              <div key={req.id}
                className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 bg-primary-50
                           dark:bg-primary-900/20 border border-primary-100 dark:border-primary-800
                           rounded-xl">
                {/* Avatar */}
                <div className="w-10 h-10 rounded-full bg-primary-600 text-white flex items-center
                                justify-center font-semibold text-sm flex-shrink-0">
                  {(req.student as any)?.full_name?.charAt(0) || "?"}
                </div>
                {/* Info */}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-slate-900 dark:text-white text-sm">
                    {(req.student as any)?.full_name || "Student"}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {req.topic || "General mentorship"}
                  </p>
                  {req.message && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 italic line-clamp-1">
                      "{req.message}"
                    </p>
                  )}
                  <p className="text-xs text-slate-400 mt-0.5">
                    {new Date(req.created_at).toLocaleDateString()}
                  </p>
                </div>
                {/* Actions */}
                <div className="flex gap-2 flex-shrink-0">
                  <button
                    onClick={() => setVideoTarget({ id: req.student_id, name: (req.student as any)?.full_name, role: "student" })}
                    className="px-3 py-2 text-xs font-semibold border border-slate-200 dark:border-slate-700
                               text-slate-600 dark:text-slate-300 rounded-xl hover:bg-slate-100 transition flex items-center gap-1">
                    <Video className="w-3.5 h-3.5" /> Call
                  </button>
                  <button
                    onClick={() => handleRequest(req.id, "accepted")}
                    disabled={processingId === req.id}
                    className="flex items-center gap-1.5 px-4 py-2 bg-primary-600 hover:bg-primary-700
                               disabled:opacity-50 text-white text-xs font-semibold rounded-xl transition">
                    {processingId === req.id
                      ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      : <Check className="w-3.5 h-3.5" />
                    }
                    Accept
                  </button>
                  <button
                    onClick={() => handleRequest(req.id, "declined")}
                    disabled={processingId === req.id}
                    className="flex items-center gap-1.5 px-4 py-2 bg-slate-600 hover:bg-slate-700
                               disabled:opacity-50 text-white text-xs font-semibold rounded-xl transition">
                    <X className="w-3.5 h-3.5" /> Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Rating Summary ── */}
      {avgRating !== null && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200
                        dark:border-slate-700 p-5">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-3 flex items-center gap-2">
            <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
            Your Rating
          </h3>
          <div className="flex items-center gap-3">
            <span className="text-4xl font-bold text-slate-900 dark:text-white">{avgRating}</span>
            <div>
              <div className="flex gap-0.5">
                {[1, 2, 3, 4, 5].map(v => (
                  <Star key={v} className={`w-5 h-5 ${v <= Math.round(avgRating) ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} />
                ))}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">Average across all sessions</p>
            </div>
          </div>
        </div>
      )}

      {/* Forms */}
      {showEventForm && (
        <EventFormModal
          onSave={saveEvent}
          onClose={() => setShowEventForm(false)}
        />
      )}
      {showJobForm && (
        <JobFormModal
          onSave={saveJob}
          onClose={() => setShowJobForm(false)}
        />
      )}
    </div>
  );
}

// ─── Alumni Events Manager ────────────────────────────────────────────────────

function AlumniEventsManager() {
  const { profile } = useAuth();
  const [events, setEvents]         = useState<AlumniEvent[]>([]);
  const [loading, setLoading]       = useState(true);
  const [showForm, setShowForm]     = useState(false);
  const [editing, setEditing]       = useState<AlumniEvent | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [videoTarget, setVideoTarget] = useState<any>(null);

  useEffect(() => { loadEvents(); }, [profile?.id]);

  const loadEvents = async () => {
    if (!profile?.id) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("workshops")
      .select("*")
      .eq("host_id", profile.id)
      .order("scheduled_at", { ascending: true });
    if (!error && data) setEvents(data as AlumniEvent[]);
    setLoading(false);
  };

  const saveEvent = async (data: Partial<AlumniEvent>) => {
    if (editing) {
      await supabase.from("workshops").update(data).eq("id", editing.id);
    } else {
      await supabase.from("workshops").insert({
        ...data, host_id: profile!.id, registered_count: 0, status: "upcoming",
      });
    }
    setShowForm(false);
    setEditing(null);
    loadEvents();
  };

  const deleteEvent = async (id: string) => {
    await supabase.from("workshops").delete().eq("id", id);
    setEvents(prev => prev.filter(e => e.id !== id));
    setDeletingId(null);
  };

  const statusColor: Record<string, string> = {
    upcoming:  "bg-emerald-50 border-emerald-200 text-emerald-700",
    live:      "bg-red-50 border-red-200 text-red-700",
    completed: "bg-slate-100 border-slate-200 text-slate-500",
    cancelled: "bg-orange-50 border-orange-200 text-orange-600",
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200
                      dark:border-slate-700 p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">My Events & Workshops</h3>
            <p className="text-slate-500 text-sm mt-0.5">Create and manage your hosted events</p>
          </div>
          <button onClick={() => { setEditing(null); setShowForm(true); }}
            className="flex items-center gap-2 px-4 py-2.5 bg-primary-600 hover:bg-primary-700
                       text-white text-sm font-semibold rounded-xl transition">
            <Plus className="w-4 h-4" /> Host Event
          </button>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 text-primary-600 animate-spin" />
          </div>
        ) : events.length === 0 ? (
          <div className="text-center py-14">
            <Calendar className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <p className="text-slate-500 font-medium">No events yet</p>
            <p className="text-slate-400 text-sm mt-1">Click "Host Event" to create your first one</p>
          </div>
        ) : (
          <div className="space-y-3">
            {events.map(ev => (
              <div key={ev.id}
                className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 bg-slate-50
                           dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700
                           rounded-xl hover:border-primary-300 dark:hover:border-primary-700
                           transition group">
                {/* Date block */}
                <div className="flex-shrink-0 w-14 h-14 bg-primary-600 rounded-xl flex flex-col
                                items-center justify-center text-white shadow-sm">
                  <span className="text-xs font-medium opacity-80">
                    {new Date(ev.scheduled_at).toLocaleString("default", { month: "short" }).toUpperCase()}
                  </span>
                  <span className="text-xl font-bold leading-none">
                    {new Date(ev.scheduled_at).getDate()}
                  </span>
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start gap-2 flex-wrap">
                    <h4 className="font-semibold text-slate-900 dark:text-white text-sm">{ev.title}</h4>
                    <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${statusColor[ev.status] || statusColor.upcoming}`}>
                      {ev.status === "live" && <span className="inline-block w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse mr-1" />}
                      {ev.status}
                    </span>
                    <span className="text-xs bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 px-2 py-0.5 rounded-full capitalize">
                      {ev.type}
                    </span>
                  </div>
                  {ev.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                      {ev.description}
                    </p>
                  )}
                  <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(ev.scheduled_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                    <span className="flex items-center gap-1">
                      <Users className="w-3 h-3" />
                      {ev.registered_count}/{ev.max_participants}
                    </span>
                    {ev.location && (
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {ev.location}
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 flex-shrink-0">
                  {ev.status !== "completed" && (
                    <button
                      onClick={() => setVideoTarget({ id: ev.id, name: `Workshop: ${ev.title}`, role: "workshop" })}
                      className="flex items-center gap-1.5 px-3 py-2 bg-primary-600 hover:bg-primary-700
                                 text-white text-xs font-semibold rounded-xl transition">
                      <Video className="w-3.5 h-3.5" />
                      {ev.status === "live" ? "Join" : "Start"}
                    </button>
                  )}
                  <button onClick={() => { setEditing(ev); setShowForm(true); }}
                    className="p-2 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition text-slate-500">
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button onClick={() => setDeletingId(ev.id)}
                    className="p-2 hover:bg-red-100 dark:hover:bg-red-900/20 rounded-xl transition text-slate-500 hover:text-red-600">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showForm && (
        <EventFormModal
          initial={editing || undefined}
          onSave={saveEvent}
          onClose={() => { setShowForm(false); setEditing(null); }}
        />
      )}

      {deletingId && (
        <ConfirmDialog
          message="Delete this event permanently? This cannot be undone."
          onConfirm={() => deleteEvent(deletingId)}
          onCancel={() => setDeletingId(null)}
        />
      )}

      {videoTarget && (
        <VideoCall
          participant={videoTarget}
          onClose={() => setVideoTarget(null)}
          onEnd={() => setVideoTarget(null)}
        />
      )}
    </div>
  );
}

// ─── Alumni Jobs Manager ──────────────────────────────────────────────────────

function AlumniJobsManager() {
  const { profile } = useAuth();
  const [jobs, setJobs]             = useState<AlumniJob[]>([]);
  const [loading, setLoading]       = useState(true);
  const [showForm, setShowForm]     = useState(false);
  const [editing, setEditing]       = useState<AlumniJob | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => { loadJobs(); }, [profile?.id]);

  const loadJobs = async () => {
    if (!profile?.id) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("alumni_jobs")
      .select("*")
      .eq("posted_by", profile.id)
      .order("created_at", { ascending: false });
    if (!error && data) setJobs(data as AlumniJob[]);
    setLoading(false);
  };

  const saveJob = async (data: Partial<AlumniJob>) => {
    if (editing) {
      await supabase.from("alumni_jobs").update(data).eq("id", editing.id);
    } else {
      await supabase.from("alumni_jobs").insert({
        ...data, posted_by: profile!.id, created_at: new Date().toISOString(),
      });
    }
    setShowForm(false);
    setEditing(null);
    loadJobs();
  };

  const toggleActive = async (job: AlumniJob) => {
    await supabase.from("alumni_jobs").update({ active: !job.active }).eq("id", job.id);
    setJobs(prev => prev.map(j => j.id === job.id ? { ...j, active: !j.active } : j));
  };

  const deleteJob = async (id: string) => {
    await supabase.from("alumni_jobs").delete().eq("id", id);
    setJobs(prev => prev.filter(j => j.id !== id));
    setDeletingId(null);
  };

  const typeColor: Record<string, string> = {
    "full-time":  "bg-emerald-50 text-emerald-700 border-emerald-200",
    "part-time":  "bg-blue-50 text-blue-700 border-blue-200",
    "internship": "bg-amber-50 text-amber-700 border-amber-200",
    "contract":   "bg-purple-50 text-purple-700 border-purple-200",
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200
                      dark:border-slate-700 p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">My Job Postings</h3>
            <p className="text-slate-500 text-sm mt-0.5">Manage opportunities you've shared with students</p>
          </div>
          <button onClick={() => { setEditing(null); setShowForm(true); }}
            className="flex items-center gap-2 px-4 py-2.5 bg-primary-600 hover:bg-primary-700
                       text-white text-sm font-semibold rounded-xl transition">
            <Plus className="w-4 h-4" /> Post Job
          </button>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 text-primary-600 animate-spin" />
          </div>
        ) : jobs.length === 0 ? (
          <div className="text-center py-14">
            <Briefcase className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <p className="text-slate-500 font-medium">No jobs posted yet</p>
            <p className="text-slate-400 text-sm mt-1">Share opportunities with students</p>
          </div>
        ) : (
          <div className="space-y-3">
            {jobs.map(job => (
              <div key={job.id}
                className={`p-4 border rounded-xl transition group
                  ${job.active
                    ? "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                    : "bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/50 opacity-60"
                  }`}>
                <div className="flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <h4 className="font-semibold text-slate-900 dark:text-white text-sm">{job.title}</h4>
                      <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${typeColor[job.type] || "bg-slate-100 text-slate-600 border-slate-200"}`}>
                        {job.type}
                      </span>
                      <span className={`text-xs px-2 py-0.5 rounded-full border font-medium
                        ${job.active ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-100 text-slate-500 border-slate-200"}`}>
                        {job.active ? "Active" : "Closed"}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400 font-medium">{job.company}</p>
                    <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
                      {job.location && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3" /> {job.location}
                        </span>
                      )}
                      {job.deadline && (
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Deadline: {new Date(job.deadline).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                    {job.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 line-clamp-2">
                        {job.description}
                      </p>
                    )}
                  </div>
                  {/* Actions */}
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {job.apply_link && (
                      <a href={job.apply_link} target="_blank" rel="noopener noreferrer"
                        className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition text-slate-500">
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                    <button onClick={() => toggleActive(job)}
                      className={`px-2.5 py-1.5 text-xs font-semibold rounded-xl border transition
                        ${job.active
                          ? "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100"
                          : "border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                        }`}>
                      {job.active ? "Close" : "Reopen"}
                    </button>
                    <button onClick={() => { setEditing(job); setShowForm(true); }}
                      className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition text-slate-500">
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button onClick={() => setDeletingId(job.id)}
                      className="p-2 hover:bg-red-100 dark:hover:bg-red-900/20 rounded-xl transition text-slate-500 hover:text-red-600">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showForm && (
        <JobFormModal
          initial={editing || undefined}
          onSave={saveJob}
          onClose={() => { setShowForm(false); setEditing(null); }}
        />
      )}

      {deletingId && (
        <ConfirmDialog
          message="Delete this job posting permanently?"
          onConfirm={() => deleteJob(deletingId)}
          onCancel={() => setDeletingId(null)}
        />
      )}
    </div>
  );
}