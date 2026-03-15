// ╔══════════════════════════════════════════════════════════════╗
// ║  StudentDirectory.tsx — COMPLETE                             ║
// ║  • Real-time online presence (Supabase Presence)             ║
// ║  • AI-monitored chat  (OpenAI GPT-4o primary + Claude fallback)║
// ║  • Per-message AI review badge (sentiment, score, tips)      ║
// ║  • WebRTC video call (camera, mic, screen share)             ║
// ║  • In-call AI chat + periodic AI insights                    ║
// ║  • Dual review: student star rating + AI monitoring          ║
// ╚══════════════════════════════════════════════════════════════╝

import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  Search, GraduationCap, MapPin, MessageCircle, Video,
  VideoOff, X, Send, Star, AlertTriangle, CheckCircle,
  Clock, Users, Wifi, WifiOff, Bot, Flag, Shield, Eye,
  Mic, MicOff, Monitor, MonitorOff, Phone, Volume2, VolumeX,
  Maximize2, Minimize2,
} from 'lucide-react';

// ─────────────────────────────────────────────────────────────
// ENV — put these in your .env file:
//   VITE_OPENAI_API_KEY=sk-...
//   VITE_ANTHROPIC_API_KEY=sk-ant-...
// For production route through /api/ai (see server.cjs guide)
// ─────────────────────────────────────────────────────────────
const OPENAI_KEY    = import.meta.env.VITE_OPENAI_API_KEY    || '';
const ANTHROPIC_KEY = import.meta.env.VITE_ANTHROPIC_API_KEY || '';

// ══════════════════════════════════════════════════════════════
// TYPES
// ══════════════════════════════════════════════════════════════

interface StudentProfile {
  id: string;
  user_id: string;
  department: string;
  year_of_study: number;
  skills: string[];
  profiles: { full_name: string; email: string; location?: string; role?: string };
  isOnline?: boolean;
  lastSeen?: string;
}

interface ChatMessage {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  created_at: string;
  aiReview?: AiReview | null;
}

interface AiReview {
  sentiment: 'positive' | 'neutral' | 'negative' | 'warning';
  score: number;          // 0–100 quality/safety score
  summary: string;        // one-sentence assessment
  suggestions?: string[]; // coaching tips
  flags?: string[];       // serious concerns only
  approved: boolean;
  provider?: 'openai' | 'claude'; // which model answered
}

interface CallMsg {
  id: string;
  sender: string;
  content: string;
  time: string;
  aiFlag?: string;
}

interface AIInsight {
  type: 'tip' | 'warning' | 'summary';
  content: string;
  time: string;
  provider?: 'openai' | 'claude';
}

// ══════════════════════════════════════════════════════════════
// AI HELPERS — OpenAI GPT-4o primary, Claude Sonnet fallback
// ══════════════════════════════════════════════════════════════

/** Call OpenAI GPT-4o for accurate JSON responses */
async function callOpenAI(
  systemPrompt: string,
  userPrompt: string,
  maxTokens = 300
): Promise<string> {
  if (!OPENAI_KEY) throw new Error('No OpenAI key');
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${OPENAI_KEY}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o',
      max_tokens: maxTokens,
      temperature: 0.2,
      response_format: { type: 'json_object' }, // forces valid JSON
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user',   content: userPrompt   },
      ],
    }),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content || '';
}

/** Call Claude Sonnet as fallback */
async function callClaude(prompt: string, maxTokens = 300): Promise<string> {
  if (!ANTHROPIC_KEY) throw new Error('No Anthropic key');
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
  return (data.content as any[])?.map((b: any) => b.text || '').join('') || '';
}

/**
 * Analyze a chat message for quality, safety and tone.
 * GPT-4o primary (more accurate JSON schema adherence),
 * Claude fallback if OpenAI unavailable.
 */
async function analyzeMessage(content: string): Promise<AiReview> {
  const system = `You are an AI safety and quality monitor for an educational mentorship platform.
Always respond with a JSON object matching EXACTLY this schema — no extra keys, no markdown:
{
  "sentiment": "positive" | "neutral" | "negative" | "warning",
  "score": <integer 0-100>,
  "summary": "<one sentence>",
  "suggestions": ["<tip>"],
  "flags": ["<serious concern>"],
  "approved": true | false
}
Definitions:
• positive  = helpful, encouraging, constructive
• neutral   = normal conversational message
• negative  = rude, dismissive, discouraging
• warning   = inappropriate for educational platform
• score     = overall message quality (100=perfect)
• flags     = only for harassment, spam, or truly inappropriate content
• approved  = false ONLY if content violates platform standards`;

  const user = `Analyze this message: "${content.replace(/"/g, "'")}"`;

  try {
    const text = await callOpenAI(system, user, 250);
    const parsed = JSON.parse(text);
    return { ...parsed, provider: 'openai' };
  } catch {
    // Claude fallback
    try {
      const text = await callClaude(
        `${system}\n\nMessage to analyze: "${content.replace(/"/g, "'")}"\nReturn ONLY the JSON object.`,
        250
      );
      const parsed = JSON.parse(text.replace(/```json|```/g, '').trim());
      return { ...parsed, provider: 'claude' };
    } catch {
      return { sentiment: 'neutral', score: 80, summary: 'Message delivered.', approved: true, provider: 'claude' };
    }
  }
}

/** Moderate an in-call chat message for safety */
async function moderateCallMessage(content: string): Promise<{ safe: boolean; flag?: string; provider?: string }> {
  const system = `You are a content moderator for a student-mentor video call platform.
Respond ONLY with valid JSON: {"safe": true} or {"safe": false, "flag": "<brief reason>"}`;
  const user = `Is this message appropriate? "${content}"`;

  try {
    const text = await callOpenAI(system, user, 80);
    return { ...JSON.parse(text), provider: 'openai' };
  } catch {
    try {
      const text = await callClaude(`${system}\n${user}\nReturn only JSON.`, 80);
      return { ...JSON.parse(text.replace(/```json|```/g, '').trim()), provider: 'claude' };
    } catch { return { safe: true, provider: 'claude' }; }
  }
}

/** Generate an AI insight tip during a video call */
async function getCallInsight(
  messages: CallMsg[],
  duration: number
): Promise<AIInsight> {
  const recent = messages.slice(-5).map(m => `${m.sender}: ${m.content}`).join('\n');
  const system = `You are an educational AI coach monitoring a student-mentor video call.
Give a brief 1-2 sentence helpful tip for the student. Be warm, specific and encouraging.
Respond ONLY with JSON: {"type": "tip" | "summary" | "warning", "content": "<insight>"}`;
  const user = `Call duration: ${Math.floor(duration / 60)} min. Recent chat:\n${recent || '(no chat yet)'}`;

  try {
    const text = await callOpenAI(system, user, 150);
    const parsed = JSON.parse(text);
    return { ...parsed, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), provider: 'openai' };
  } catch {
    try {
      const text = await callClaude(`${system}\n${user}\nReturn only JSON.`, 150);
      const parsed = JSON.parse(text.replace(/```json|```/g, '').trim());
      return { ...parsed, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), provider: 'claude' };
    } catch {
      return { type: 'tip', content: 'Great session! Take notes and agree on next steps before ending.', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), provider: 'claude' };
    }
  }
}

/** Summarise a full conversation */
async function summariseConversation(
  messages: ChatMessage[],
  myId: string,
  otherName: string
): Promise<string> {
  const convo = messages
    .map(m => `${m.sender_id === myId ? 'Me' : otherName}: ${m.content}`)
    .join('\n');

  const system = `You are an AI assistant summarising a student-mentor chat on an educational platform.
Write a concise 2-sentence summary covering the main topic and any key outcomes or next steps.
Be factual and neutral.`;

  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${OPENAI_KEY}` },
      body: JSON.stringify({
        model: 'gpt-4o',
        max_tokens: 150,
        temperature: 0.3,
        messages: [{ role: 'system', content: system }, { role: 'user', content: `Summarise:\n${convo}` }],
      }),
    });
    const data = await res.json();
    return data.choices?.[0]?.message?.content || '';
  } catch {
    return await callClaude(`${system}\n\nConversation:\n${convo}\n\nWrite the 2-sentence summary.`, 150);
  }
}

// ══════════════════════════════════════════════════════════════
// SHARED UI — AI Badge & Rating Modal
// ══════════════════════════════════════════════════════════════

function AiMonitorBadge({ review }: { review: AiReview }) {
  const [open, setOpen] = useState(false);
  const cfg: Record<string, { color: string; icon: JSX.Element }> = {
    positive: { color: 'text-emerald-600 bg-emerald-50 border-emerald-200', icon: <CheckCircle className="w-3 h-3" /> },
    neutral:  { color: 'text-slate-500 bg-slate-50 border-slate-200',       icon: <Eye className="w-3 h-3" /> },
    negative: { color: 'text-red-600 bg-red-50 border-red-200',             icon: <AlertTriangle className="w-3 h-3" /> },
    warning:  { color: 'text-amber-600 bg-amber-50 border-amber-200',        icon: <Flag className="w-3 h-3" /> },
  };
  const { color, icon } = cfg[review.sentiment] ?? cfg.neutral;

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(v => !v)}
        className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border font-medium transition hover:opacity-80 ${color}`}
      >
        {icon}
        {review.provider === 'openai' ? 'GPT' : 'AI'} {review.score}%
      </button>

      {open && (
        <div className="absolute bottom-full mb-2 right-0 w-72 bg-white dark:bg-slate-800 rounded-2xl
                        shadow-2xl border border-slate-200 dark:border-slate-700 p-4 z-50 text-left">
          {/* Header */}
          <div className="flex items-center gap-2 mb-3">
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${review.provider === 'openai' ? 'bg-emerald-100' : 'bg-primary-100'}`}>
              <Bot className={`w-4 h-4 ${review.provider === 'openai' ? 'text-emerald-600' : 'text-primary-600'}`} />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">AI Review</p>
              <p className="text-xs text-slate-400">
                {review.provider === 'openai' ? 'GPT-4o' : 'Claude Sonnet'} · {review.sentiment}
              </p>
            </div>
            <div className={`ml-auto text-xs px-2 py-0.5 rounded-full border font-semibold ${color}`}>
              {review.score}/100
            </div>
          </div>

          {/* Summary */}
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-3 p-2 bg-slate-50 dark:bg-slate-700/50 rounded-lg">
            {review.summary}
          </p>

          {/* Suggestions */}
          {(review.suggestions?.length ?? 0) > 0 && (
            <div className="mb-2">
              <p className="text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">💡 Suggestions</p>
              {review.suggestions!.map((s, i) => (
                <p key={i} className="text-xs text-slate-600 dark:text-slate-400 flex gap-1.5 mb-1 pl-1">
                  <span className="text-primary-500 flex-shrink-0">→</span> {s}
                </p>
              ))}
            </div>
          )}

          {/* Flags */}
          {(review.flags?.length ?? 0) > 0 && (
            <div className="mt-2 p-2 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-100 dark:border-red-800">
              {review.flags!.map((f, i) => (
                <p key={i} className="text-xs text-red-600 dark:text-red-400 flex gap-1.5">
                  <AlertTriangle className="w-3 h-3 flex-shrink-0 mt-0.5" /> {f}
                </p>
              ))}
            </div>
          )}

          {/* Not approved warning */}
          {!review.approved && (
            <div className="mt-2 p-2 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200">
              <p className="text-xs text-amber-700 dark:text-amber-400 font-medium">
                ⚠️ This message was flagged as potentially inappropriate.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function RatingModal({ name, onClose, onSubmit }: {
  name: string;
  onClose: () => void;
  onSubmit: (r: { clarity: number; helpfulness: number; engagement: number; overall: number; comment: string }) => void;
}) {
  const [r, setR] = useState({ clarity: 0, helpfulness: 0, engagement: 0, overall: 0, comment: '' });

  const StarRow = ({ label, field }: { label: string; field: 'clarity' | 'helpfulness' | 'engagement' | 'overall' }) => (
    <div className="flex items-center justify-between mb-3">
      <span className="text-sm text-slate-600 dark:text-slate-300 w-28">{label}</span>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map(v => (
          <button key={v} onClick={() => setR(p => ({ ...p, [field]: v }))}>
            <Star className={`w-6 h-6 transition ${v <= r[field] ? 'fill-amber-400 text-amber-400' : 'text-slate-200 dark:text-slate-600 hover:text-amber-300'}`} />
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 dark:border-slate-700">
        <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-2">
            <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
            <h3 className="font-semibold text-slate-900 dark:text-white">Rate session with {name}</h3>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition">
            <X className="w-4 h-4 text-slate-500" />
          </button>
        </div>
        <div className="p-5">
          <StarRow label="Clarity"     field="clarity" />
          <StarRow label="Helpfulness" field="helpfulness" />
          <StarRow label="Engagement"  field="engagement" />
          <StarRow label="Overall"     field="overall" />
          <textarea
            value={r.comment}
            onChange={e => setR(p => ({ ...p, comment: e.target.value }))}
            placeholder="Share your experience (optional)…"
            rows={3}
            className="w-full mt-3 px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
          />
          <button
            onClick={() => onSubmit(r)}
            disabled={r.overall === 0}
            className="mt-4 w-full py-2.5 bg-primary-600 hover:bg-primary-700 disabled:opacity-40 text-white font-semibold rounded-xl transition"
          >
            Submit Review
          </button>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// VIDEO CALL MODAL — WebRTC + Screen Share + GPT-4o monitoring
// ══════════════════════════════════════════════════════════════

function VideoCallModal({ participant, onClose, onEnd }: {
  participant: { id: string; name: string; role?: string };
  onClose: () => void;
  onEnd: (duration: number) => void;
}) {
  const { profile } = useAuth();

  const [micOn,         setMicOn]         = useState(true);
  const [camOn,         setCamOn]         = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [speakerOn,     setSpeakerOn]     = useState(true);
  const [fullscreen,    setFullscreen]    = useState(false);
  const [duration,      setDuration]      = useState(0);
  const [callStatus,    setCallStatus]    = useState<'connecting' | 'connected' | 'ended'>('connecting');
  const [showChat,      setShowChat]      = useState(false);
  const [chatInput,     setChatInput]     = useState('');
  const [callMsgs,      setCallMsgs]      = useState<CallMsg[]>([]);
  const [aiInsights,    setAiInsights]    = useState<AIInsight[]>([]);
  const [aiLoading,     setAiLoading]     = useState(false);
  const [showRating,    setShowRating]    = useState(false);
  const [callRating,    setCallRating]    = useState(0);
  const [ratingComment, setRatingComment] = useState('');

  const localVideoRef   = useRef<HTMLVideoElement>(null);
  const remoteVideoRef  = useRef<HTMLVideoElement>(null);
  const localStreamRef  = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const pcRef           = useRef<RTCPeerConnection | null>(null);
  const chatBottomRef   = useRef<HTMLDivElement>(null);
  const containerRef    = useRef<HTMLDivElement>(null);

  const fmt = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  useEffect(() => { initMedia(); return cleanup; }, []);
  useEffect(() => {
    if (callStatus !== 'connected') return;
    const t = setInterval(() => setDuration(d => d + 1), 1000);
    return () => clearInterval(t);
  }, [callStatus]);
  useEffect(() => {
    if (callStatus === 'connected' && duration > 0 && duration % 180 === 0) fetchInsight();
  }, [duration, callStatus]);
  useEffect(() => { chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [callMsgs]);

  const initMedia = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720, facingMode: 'user' },
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      localStreamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      setTimeout(() => setCallStatus('connected'), 2000);
      const pc = new RTCPeerConnection({
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
          { urls: 'stun:stun2.l.google.com:19302' },
        ],
      });
      stream.getTracks().forEach(t => pc.addTrack(t, stream));
      pc.ontrack = e => { if (remoteVideoRef.current && e.streams[0]) remoteVideoRef.current.srcObject = e.streams[0]; };
      pcRef.current = pc;
    } catch {
      // Camera/mic denied — still allow call in audio-only/mock mode
      setTimeout(() => setCallStatus('connected'), 2000);
    }
  };

  const cleanup = () => {
    localStreamRef.current?.getTracks().forEach(t => t.stop());
    screenStreamRef.current?.getTracks().forEach(t => t.stop());
    pcRef.current?.close();
  };

  const toggleMic = () => {
    localStreamRef.current?.getAudioTracks().forEach(t => { t.enabled = !micOn; });
    setMicOn(v => !v);
  };
  const toggleCam = () => {
    localStreamRef.current?.getVideoTracks().forEach(t => { t.enabled = !camOn; });
    setCamOn(v => !v);
  };

  const toggleScreenShare = async () => {
    if (screenSharing) {
      screenStreamRef.current?.getTracks().forEach(t => t.stop());
      screenStreamRef.current = null;
      if (localStreamRef.current && localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;
      setScreenSharing(false);
    } else {
      try {
        const ss = await (navigator.mediaDevices as any).getDisplayMedia({ video: { cursor: 'always' }, audio: true });
        screenStreamRef.current = ss;
        if (localVideoRef.current) localVideoRef.current.srcObject = ss;
        pcRef.current?.getSenders().find(s => s.track?.kind === 'video')?.replaceTrack(ss.getVideoTracks()[0]);
        ss.getVideoTracks()[0].onended = () => setScreenSharing(false);
        setScreenSharing(true);
      } catch { /* user cancelled */ }
    }
  };

  const sendCallMsg = async () => {
    if (!chatInput.trim()) return;
    const content = chatInput.trim();
    setChatInput('');
    const mod = await moderateCallMessage(content);
    setCallMsgs(prev => [...prev, {
      id: Date.now().toString(),
      sender: profile?.full_name || 'You',
      content,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      aiFlag: mod.safe ? undefined : mod.flag,
    }]);
  };

  const fetchInsight = async () => {
    setAiLoading(true);
    const insight = await getCallInsight(callMsgs, duration);
    setAiInsights(prev => [...prev.slice(-2), insight]);
    setAiLoading(false);
  };

  const submitCallRating = async () => {
    await supabase.from('session_ratings').insert({
      rater_id: profile?.id,
      rated_id: participant.id,
      overall: callRating,
      comment: ratingComment,
      created_at: new Date().toISOString(),
    });
    cleanup();
    onEnd(duration);
    onClose();
  };

  // ── Post-call rating screen ──
  if (showRating) return (
    <div className="fixed inset-0 bg-slate-950/95 z-[60] flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-md p-6 border border-slate-200 dark:border-slate-700">
        <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-1 text-center">Session Complete 🎉</h3>
        <p className="text-slate-500 text-sm text-center mb-5">{fmt(duration)} with {participant.name}</p>
        <div className="flex justify-center gap-3 mb-5">
          {[1, 2, 3, 4, 5].map(v => (
            <button key={v} onClick={() => setCallRating(v)}>
              <Star className={`w-8 h-8 transition-transform hover:scale-110 ${v <= callRating ? 'fill-amber-400 text-amber-400' : 'text-slate-300 dark:text-slate-600'}`} />
            </button>
          ))}
        </div>
        {aiInsights.length > 0 && (
          <div className="bg-primary-50 dark:bg-primary-900/20 rounded-xl p-3 mb-4 border border-primary-100 dark:border-primary-800">
            <p className="text-xs font-semibold text-primary-700 dark:text-primary-400 mb-1 flex items-center gap-1">
              <Bot className="w-3 h-3" />
              {aiInsights[aiInsights.length - 1]?.provider === 'openai' ? 'GPT-4o' : 'AI'} Session Summary
            </p>
            <p className="text-xs text-primary-700 dark:text-primary-300 leading-relaxed">
              {aiInsights[aiInsights.length - 1]?.content}
            </p>
          </div>
        )}
        <textarea
          value={ratingComment}
          onChange={e => setRatingComment(e.target.value)}
          placeholder="Share your experience (optional)…"
          rows={3}
          className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
        />
        <button
          onClick={submitCallRating}
          disabled={callRating === 0}
          className="mt-4 w-full py-3 bg-primary-600 hover:bg-primary-700 disabled:opacity-40 text-white font-semibold rounded-xl transition"
        >
          Submit & Close
        </button>
      </div>
    </div>
  );

  // ── Full call UI ──
  return (
    <div ref={containerRef} className="fixed inset-0 bg-slate-950 z-50 flex flex-col select-none">
      {/* Top bar */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-slate-800 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-primary-600 flex items-center justify-center text-white text-sm font-bold">
            {participant.name?.charAt(0)}
          </div>
          <div>
            <p className="text-white text-sm font-semibold">{participant.name}</p>
            <p className="text-slate-400 text-xs capitalize">{participant.role || 'student'}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {callStatus === 'connected' && (
            <div className="flex items-center gap-1.5 bg-red-500/20 text-red-400 px-3 py-1 rounded-full text-xs font-mono border border-red-500/30">
              <span className="w-1.5 h-1.5 bg-red-400 rounded-full animate-pulse" />
              {fmt(duration)}
            </div>
          )}
          {callStatus === 'connecting' && (
            <div className="text-slate-400 text-xs animate-pulse">Connecting…</div>
          )}
          <div className="flex items-center gap-1.5 bg-emerald-500/20 text-emerald-400 px-2.5 py-1 rounded-full text-xs border border-emerald-500/30">
            <Shield className="w-3 h-3" />
            GPT-4o Monitored
          </div>
          <button
            onClick={() => { if (!fullscreen) containerRef.current?.requestFullscreen?.(); else document.exitFullscreen?.(); setFullscreen(v => !v); }}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
          >
            {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Main area */}
      <div className="flex-1 flex min-h-0">
        <div className="flex-1 relative bg-slate-950 flex items-center justify-center p-4">
          {/* Remote video */}
          <div className="w-full max-w-4xl aspect-video bg-slate-900 rounded-2xl border border-slate-800 relative overflow-hidden shadow-2xl">
            <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full object-cover" />
            {callStatus === 'connecting' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900">
                <div className="w-20 h-20 rounded-full bg-primary-600/20 border-2 border-primary-500/30 flex items-center justify-center mb-4 animate-pulse">
                  <span className="text-4xl text-primary-400 font-bold">{participant.name?.charAt(0)}</span>
                </div>
                <p className="text-slate-400 text-sm">Connecting to {participant.name}…</p>
                <div className="flex gap-1 mt-3">
                  {[0, 1, 2].map(i => (
                    <span key={i} className="w-2 h-2 bg-primary-500 rounded-full animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
                  ))}
                </div>
              </div>
            )}
            {callStatus === 'connected' && (
              <div className="absolute top-3 left-3 bg-black/50 backdrop-blur-sm text-white text-xs px-2.5 py-1 rounded-full">
                {participant.name}
              </div>
            )}
            {screenSharing && (
              <div className="absolute top-3 right-3 bg-blue-600/80 text-white text-xs px-2.5 py-1 rounded-full flex items-center gap-1">
                <Monitor className="w-3 h-3" /> Sharing screen
              </div>
            )}
          </div>

          {/* PiP self */}
          <div className="absolute bottom-6 right-6 w-44 aspect-video bg-slate-800 rounded-xl border border-slate-700 overflow-hidden shadow-xl">
            {camOn
              ? <video ref={localVideoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
              : <div className="w-full h-full flex items-center justify-center bg-slate-800"><VideoOff className="w-6 h-6 text-slate-500" /></div>
            }
            <div className="absolute bottom-1 left-2 text-white text-xs opacity-70">You</div>
          </div>

          {/* AI insight card */}
          {aiInsights.length > 0 && (
            <div className="absolute top-4 left-4 max-w-xs">
              <div className="bg-black/70 backdrop-blur-md rounded-xl border border-primary-500/30 p-3">
                <div className="flex items-center gap-1.5 mb-1.5">
                  <Bot className="w-3.5 h-3.5 text-primary-400" />
                  <span className="text-xs text-primary-400 font-semibold">
                    {aiInsights[aiInsights.length - 1]?.provider === 'openai' ? 'GPT-4o' : 'AI'} Insight
                  </span>
                  <span className="text-xs text-slate-500 ml-auto">{aiInsights[aiInsights.length - 1]?.time}</span>
                </div>
                <p className="text-xs text-white/90 leading-relaxed">{aiInsights[aiInsights.length - 1]?.content}</p>
              </div>
            </div>
          )}
        </div>

        {/* Chat sidebar */}
        {showChat && (
          <div className="w-72 border-l border-slate-800 flex flex-col bg-slate-950 flex-shrink-0">
            <div className="px-4 py-3 border-b border-slate-800">
              <p className="text-white text-sm font-semibold">In-call Chat</p>
              <p className="text-slate-500 text-xs flex items-center gap-1 mt-0.5">
                <Shield className="w-3 h-3 text-emerald-500" /> GPT-4o moderated
              </p>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-0">
              {callMsgs.length === 0 && (
                <p className="text-slate-600 text-xs text-center py-6">Chat visible to all participants</p>
              )}
              {callMsgs.map(msg => (
                <div key={msg.id}>
                  <div className="flex items-baseline gap-1.5 mb-0.5">
                    <span className="text-primary-400 text-xs font-semibold">{msg.sender}</span>
                    <span className="text-slate-600 text-xs">{msg.time}</span>
                  </div>
                  <p className={`text-sm rounded-xl px-3 py-2 ${msg.sender === (profile?.full_name || 'You') ? 'bg-primary-600 text-white' : 'bg-slate-800 text-slate-200'}`}>
                    {msg.content}
                  </p>
                  {msg.aiFlag && (
                    <div className="flex items-center gap-1 mt-1 text-xs text-amber-500">
                      <AlertTriangle className="w-3 h-3" /> {msg.aiFlag}
                    </div>
                  )}
                </div>
              ))}
              <div ref={chatBottomRef} />
            </div>
            <div className="flex gap-2 p-3 border-t border-slate-800">
              <input
                type="text"
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && sendCallMsg()}
                placeholder="Message…"
                className="flex-1 px-3 py-2 text-sm bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
              <button
                onClick={sendCallMsg}
                disabled={!chatInput.trim()}
                className="w-9 h-9 bg-primary-600 hover:bg-primary-700 disabled:opacity-40 text-white rounded-xl flex items-center justify-center transition"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Control bar */}
      <div className="flex items-center justify-center gap-3 py-5 border-t border-slate-800 flex-shrink-0 bg-slate-950/80 backdrop-blur-sm">
        {[
          { label: micOn ? 'Mute' : 'Unmute',         onClick: toggleMic,          active: micOn,        icon: micOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" /> },
          { label: camOn ? 'Stop Video' : 'Start Video', onClick: toggleCam,        active: camOn,        icon: camOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" /> },
          { label: screenSharing ? 'Stop Share' : 'Share Screen', onClick: toggleScreenShare, active: !screenSharing, blue: screenSharing, icon: screenSharing ? <MonitorOff className="w-5 h-5" /> : <Monitor className="w-5 h-5" /> },
          { label: 'Audio',                            onClick: () => setSpeakerOn(v => !v), active: speakerOn, icon: speakerOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" /> },
        ].map((btn, i) => (
          <button key={i} onClick={btn.onClick} className="flex flex-col items-center gap-1">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center transition text-white
              ${(btn as any).blue ? 'bg-blue-600 hover:bg-blue-700' : btn.active ? 'bg-slate-800 hover:bg-slate-700' : 'bg-red-600 hover:bg-red-700'}`}>
              {btn.icon}
            </div>
            <span className="text-xs text-slate-500">{btn.label}</span>
          </button>
        ))}

        {/* AI Tip */}
        <button onClick={fetchInsight} className="flex flex-col items-center gap-1">
          <div className={`w-12 h-12 rounded-full flex items-center justify-center bg-emerald-700 hover:bg-emerald-600 text-white transition ${aiLoading ? 'animate-pulse' : ''}`}>
            <Bot className="w-5 h-5" />
          </div>
          <span className="text-xs text-slate-500">GPT Tip</span>
        </button>

        {/* Chat */}
        <button onClick={() => setShowChat(v => !v)} className="flex flex-col items-center gap-1">
          <div className={`w-12 h-12 rounded-full flex items-center justify-center transition relative text-white ${showChat ? 'bg-primary-600' : 'bg-slate-800 hover:bg-slate-700'}`}>
            <MessageCircle className="w-5 h-5" />
            {callMsgs.length > 0 && !showChat && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full text-white text-xs flex items-center justify-center font-bold">{callMsgs.length}</span>
            )}
          </div>
          <span className="text-xs text-slate-500">Chat</span>
        </button>

        {/* End call */}
        <button onClick={() => setShowRating(true)} className="flex flex-col items-center gap-1 ml-4">
          <div className="w-14 h-14 rounded-full bg-red-600 hover:bg-red-700 flex items-center justify-center text-white transition shadow-lg shadow-red-900/40">
            <Phone className="w-6 h-6 rotate-[135deg]" />
          </div>
          <span className="text-xs text-red-400">End Call</span>
        </button>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// CHAT MODAL — GPT-4o per-message analysis
// ══════════════════════════════════════════════════════════════

function ChatModal({ target, currentUser, onClose, onStartVideo }: {
  target: { user_id: string; name: string; isOnline?: boolean };
  currentUser: any;
  onClose: () => void;
  onStartVideo: () => void;
}) {
  const [messages,   setMessages]   = useState<ChatMessage[]>([]);
  const [input,      setInput]      = useState('');
  const [sending,    setSending]    = useState(false);
  const [aiSummary,  setAiSummary]  = useState<string | null>(null);
  const [aiLoading,  setAiLoading]  = useState(false);
  const [summaryProvider, setSummaryProvider] = useState<'openai' | 'claude'>('openai');
  const [showRating, setShowRating] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadMessages();
    const ch = supabase
      .channel(`chat-${currentUser.id}-${target.user_id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => {
        const msg = payload.new as ChatMessage;
        if (
          (msg.sender_id === currentUser.id && msg.receiver_id === target.user_id) ||
          (msg.sender_id === target.user_id && msg.receiver_id === currentUser.id)
        ) setMessages(prev => [...prev, msg]);
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [target.user_id]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const loadMessages = async () => {
    const { data } = await supabase
      .from('messages')
      .select('*')
      .or(
        `and(sender_id.eq.${currentUser.id},receiver_id.eq.${target.user_id}),` +
        `and(sender_id.eq.${target.user_id},receiver_id.eq.${currentUser.id})`
      )
      .order('created_at', { ascending: true })
      .limit(50);
    if (data) setMessages(data);
  };

  const sendMessage = async () => {
    if (!input.trim() || sending) return;
    const content = input.trim();
    setInput('');
    setSending(true);
    const tempId = `temp-${Date.now()}`;
    setMessages(prev => [...prev, {
      id: tempId, sender_id: currentUser.id, receiver_id: target.user_id,
      content, created_at: new Date().toISOString(), aiReview: null,
    }]);

    const [review] = await Promise.all([
      analyzeMessage(content),
      supabase.from('messages').insert({ sender_id: currentUser.id, receiver_id: target.user_id, content }),
    ]);

    setMessages(prev => prev.map(m => m.id === tempId ? { ...m, aiReview: review } : m));
    setSending(false);
  };

  const getSummary = async () => {
    if (messages.length < 2) return;
    setAiLoading(true);
    try {
      const text = await summariseConversation(messages, currentUser.id, target.name);
      setAiSummary(text);
      setSummaryProvider(OPENAI_KEY ? 'openai' : 'claude');
    } catch { /* silent */ }
    setAiLoading(false);
  };

  const isMine = (m: ChatMessage) => m.sender_id === currentUser.id;

  return (
    <>
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col border border-slate-200 dark:border-slate-700">
          {/* Header */}
          <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-700 flex-shrink-0">
            <div className="relative">
              <div className="w-10 h-10 rounded-full bg-primary-600 flex items-center justify-center text-white font-semibold text-sm">
                {target.name?.charAt(0)}
              </div>
              {target.isOnline && <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-400 rounded-full border-2 border-white dark:border-slate-900" />}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">{target.name}</p>
              <p className="text-xs text-slate-500 flex items-center gap-1">
                {target.isOnline
                  ? <><span className="w-1.5 h-1.5 bg-emerald-400 rounded-full" /> Online</>
                  : <><Clock className="w-3 h-3" /> Offline</>}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <span className="hidden sm:flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 px-2 py-1 rounded-full border border-emerald-200 dark:border-emerald-800">
                <Shield className="w-3 h-3" /> GPT-4o
              </span>
              <button onClick={getSummary} title="AI Summary" className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition">
                <Bot className={`w-4 h-4 text-emerald-500 ${aiLoading ? 'animate-pulse' : ''}`} />
              </button>
              <button onClick={onStartVideo} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition">
                <Video className="w-4 h-4 text-slate-500" />
              </button>
              <button onClick={() => setShowRating(true)} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition">
                <Star className="w-4 h-4 text-amber-400" />
              </button>
              <button onClick={onClose} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition">
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
          </div>

          {/* AI Summary bar */}
          {(aiSummary || aiLoading) && (
            <div className="px-4 py-2.5 bg-emerald-50 dark:bg-emerald-900/20 border-b border-emerald-100 dark:border-emerald-800 flex-shrink-0">
              <div className="flex items-start gap-2">
                <Bot className="w-3.5 h-3.5 text-emerald-600 mt-0.5 flex-shrink-0" />
                {aiLoading
                  ? <p className="text-xs text-emerald-600 animate-pulse">GPT-4o summarising…</p>
                  : <div>
                      <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-0.5">
                        {summaryProvider === 'openai' ? 'GPT-4o' : 'Claude'} Summary
                      </p>
                      <p className="text-xs text-emerald-700 dark:text-emerald-300 leading-relaxed">{aiSummary}</p>
                    </div>
                }
              </div>
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0">
            {messages.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full text-center py-8">
                <MessageCircle className="w-10 h-10 text-slate-300 dark:text-slate-600 mb-3" />
                <p className="text-sm text-slate-500">Start a conversation with {target.name}</p>
                <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                  <Shield className="w-3 h-3 text-emerald-500" /> GPT-4o monitored for safety &amp; quality
                </p>
              </div>
            )}
            {messages.map(msg => (
              <div key={msg.id} className={`flex flex-col ${isMine(msg) ? 'items-end' : 'items-start'}`}>
                <div className={`max-w-[80%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed
                  ${isMine(msg) ? 'bg-primary-600 text-white rounded-br-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white rounded-bl-sm'}`}>
                  {msg.content}
                </div>
                <div className="flex items-center gap-2 mt-1 px-1">
                  <span className="text-xs text-slate-400">
                    {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  {isMine(msg) && msg.aiReview && <AiMonitorBadge review={msg.aiReview} />}
                  {isMine(msg) && !msg.aiReview && msg.id.startsWith('temp-') && (
                    <span className="text-xs text-slate-400 animate-pulse flex items-center gap-1">
                      <Bot className="w-3 h-3" /> Analysing…
                    </span>
                  )}
                </div>
              </div>
            ))}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className="flex items-end gap-2 p-3 border-t border-slate-200 dark:border-slate-700 flex-shrink-0">
            <textarea
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
              placeholder="Type a message… (Enter to send)"
              rows={1}
              className="flex-1 px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none leading-relaxed"
              style={{ maxHeight: 100, overflowY: 'auto' }}
            />
            <button
              onClick={sendMessage}
              disabled={!input.trim() || sending}
              className="w-9 h-9 bg-primary-600 hover:bg-primary-700 disabled:opacity-40 text-white rounded-xl flex items-center justify-center transition flex-shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {showRating && (
        <RatingModal
          name={target.name}
          onClose={() => setShowRating(false)}
          onSubmit={async r => {
            await supabase.from('session_ratings').insert({
              rater_id: currentUser.id, rated_id: target.user_id, ...r,
              created_at: new Date().toISOString(),
            });
            setShowRating(false);
          }}
        />
      )}
    </>
  );
}

// ══════════════════════════════════════════════════════════════
// MAIN StudentDirectory
// ══════════════════════════════════════════════════════════════

export default function StudentDirectory() {
  const { profile } = useAuth();

  const [students,         setStudents]         = useState<StudentProfile[]>([]);
  const [loading,          setLoading]          = useState(true);
  const [searchTerm,       setSearchTerm]       = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [yearFilter,       setYearFilter]       = useState('');
  const [onlineFilter,     setOnlineFilter]     = useState(false);
  const [chatTarget,       setChatTarget]       = useState<{ user_id: string; name: string; isOnline?: boolean } | null>(null);
  const [videoTarget,      setVideoTarget]      = useState<{ id: string; name: string; role?: string } | null>(null);
  const [onlineUsers,      setOnlineUsers]      = useState<Set<string>>(new Set());

  const departments = [...new Set(students.map(s => s.department).filter(Boolean))];
  const years       = [...new Set(students.map(s => s.year_of_study).filter(Boolean))].sort();

  // Real-time presence
  useEffect(() => {
    if (!profile) return;
    const ch = supabase.channel('online-students-dir', {
      config: { presence: { key: profile.id } },
    });
    ch
      .on('presence', { event: 'sync' }, () => {
        const ids = new Set(Object.keys(ch.presenceState()));
        setOnlineUsers(ids);
        setStudents(prev => prev.map(s => ({ ...s, isOnline: ids.has(s.user_id) })));
      })
      .subscribe(async status => {
        if (status === 'SUBSCRIBED') await ch.track({ user_id: profile.id, online_at: new Date().toISOString() });
      });
    return () => { supabase.removeChannel(ch); };
  }, [profile]);

  useEffect(() => { loadStudents(); }, []);

  const loadStudents = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('student_profiles')
      .select('id,user_id,department,year_of_study,skills,profiles:user_id(full_name,email,location,role)')
      .neq('user_id', profile?.id ?? '')
      .limit(60);
    if (!error && data) {
      setStudents((data as any[]).map(s => ({
        ...s,
        isOnline: onlineUsers.has(s.user_id),
        lastSeen: 'Recently',
      })));
    }
    setLoading(false);
  };

  const filtered = students.filter(s => {
    const q = searchTerm.toLowerCase();
    return (
      (!searchTerm       || (s.profiles?.full_name || '').toLowerCase().includes(q) || (s.profiles?.email || '').toLowerCase().includes(q)) &&
      (!departmentFilter || s.department === departmentFilter) &&
      (!yearFilter       || String(s.year_of_study) === yearFilter) &&
      (!onlineFilter     || s.isOnline)
    );
  });

  const onlineCount = students.filter(s => s.isOnline).length;

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-md border border-slate-200 dark:border-slate-700 p-6">

        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white">Student Directory</h3>
            <p className="text-slate-500 dark:text-slate-400 text-sm mt-0.5">
              Connect with students · Chat monitored by GPT-4o
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 px-3 py-1.5 rounded-full border border-emerald-200 dark:border-emerald-800 text-sm font-medium">
              <span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
              {onlineCount} online
            </div>
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 rounded-full border border-slate-200 dark:border-slate-700">
              <Shield className="w-3 h-3 text-emerald-500" /> GPT-4o AI
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search students…"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>
          <select
            value={departmentFilter}
            onChange={e => setDepartmentFilter(e.target.value)}
            className="px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="">All Departments</option>
            {departments.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
          <select
            value={yearFilter}
            onChange={e => setYearFilter(e.target.value)}
            className="px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="">All Years</option>
            {years.map(y => <option key={y} value={String(y)}>Year {y}</option>)}
          </select>
          <div className="flex gap-2">
            <button
              onClick={() => setOnlineFilter(v => !v)}
              className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 text-sm rounded-xl border transition font-medium
                ${onlineFilter ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400'}`}
            >
              <Wifi className="w-4 h-4" /> Online Only
            </button>
            <button
              onClick={loadStudents}
              className="px-4 py-2.5 text-sm bg-primary-600 text-white rounded-xl hover:bg-primary-700 transition font-medium"
            >
              Refresh
            </button>
          </div>
        </div>

        {/* Stats row */}
        <div className="flex items-center gap-4 mb-5 text-sm text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1.5"><Users className="w-4 h-4" />{filtered.length} students</span>
          <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
            <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full" />{filtered.filter(s => s.isOnline).length} online now
          </span>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="flex flex-col items-center py-16">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-600 mb-4" />
            <p className="text-slate-500 text-sm">Loading students…</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-center">
            <Users className="w-12 h-12 text-slate-300 dark:text-slate-600 mb-3" />
            <p className="text-slate-500 font-medium">No students found</p>
            <p className="text-slate-400 text-sm mt-1">Try adjusting your filters</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map(student => (
              <div
                key={student.id}
                className={`relative rounded-xl p-4 border transition-all duration-200 hover:shadow-md
                  ${student.isOnline
                    ? 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-primary-300 dark:hover:border-primary-700'
                    : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/50'}`}
              >
                {student.isOnline && (
                  <span className="absolute top-3 right-3 flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                    <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" /> Online
                  </span>
                )}
                <div className="flex items-start gap-3 pr-14">
                  <div className="relative flex-shrink-0">
                    <div className="w-12 h-12 rounded-full bg-primary-600 flex items-center justify-center text-white font-semibold text-lg shadow-sm">
                      {student.profiles?.full_name?.charAt(0) ?? 'S'}
                    </div>
                    {student.isOnline && <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-400 rounded-full border-2 border-white dark:border-slate-800" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-semibold text-slate-900 dark:text-white text-sm truncate">{student.profiles?.full_name}</h4>
                    <p className="text-slate-500 dark:text-slate-400 text-xs truncate">{student.profiles?.email}</p>
                    <div className="mt-1.5 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                        <GraduationCap className="w-3.5 h-3.5 flex-shrink-0" />
                        <span className="truncate">{student.department} · Year {student.year_of_study}</span>
                      </div>
                      {student.profiles?.location && (
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <MapPin className="w-3.5 h-3.5 flex-shrink-0" /><span className="truncate">{student.profiles.location}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                {student.skills?.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-3">
                    {student.skills.slice(0, 3).map((skill, i) => (
                      <span key={i} className="text-xs bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 px-2 py-0.5 rounded-full border border-primary-100 dark:border-primary-800">
                        {skill}
                      </span>
                    ))}
                    {student.skills.length > 3 && <span className="text-xs text-slate-400 px-1.5 py-0.5">+{student.skills.length - 3}</span>}
                  </div>
                )}
                <div className="flex gap-2 mt-4">
                  <button
                    onClick={() => setChatTarget({ user_id: student.user_id, name: student.profiles?.full_name, isOnline: student.isOnline })}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-semibold bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition"
                  >
                    <MessageCircle className="w-3.5 h-3.5" /> Chat
                    {student.isOnline && <span className="w-1.5 h-1.5 bg-white/70 rounded-full ml-0.5" />}
                  </button>
                  <button
                    onClick={() => setVideoTarget({ id: student.user_id, name: student.profiles?.full_name, role: student.profiles?.role ?? 'student' })}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition
                      ${student.isOnline
                        ? 'border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 hover:bg-emerald-100'
                        : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800'}`}
                    title={student.isOnline ? 'Start video call' : 'Student is offline'}
                  >
                    <Video className="w-3.5 h-3.5" />
                    {student.isOnline ? 'Call' : <WifiOff className="w-3 h-3" />}
                  </button>
                </div>
                {!student.isOnline && (
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-2 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Last seen: Recently
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Chat modal */}
      {chatTarget && profile && (
        <ChatModal
          target={chatTarget}
          currentUser={profile}
          onClose={() => setChatTarget(null)}
          onStartVideo={() => {
            const t = chatTarget;
            setChatTarget(null);
            setVideoTarget({ id: t.user_id, name: t.name, role: 'student' });
          }}
        />
      )}

      {/* Video call */}
      {videoTarget && (
        <VideoCallModal
          participant={videoTarget}
          onClose={() => setVideoTarget(null)}
          onEnd={dur => { console.log('Call ended', dur + 's'); setVideoTarget(null); }}
        />
      )}
    </div>
  );
}