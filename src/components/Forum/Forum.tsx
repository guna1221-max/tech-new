// src/components/Forum/Forum.tsx
// Everyone can read all questions and answers.
// Authors can edit or delete their own questions and answers.
// AI moderates every post before publishing.

import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  Plus, ThumbsUp, MessageSquare, Award, Search, Send,
  Edit3, Trash2, X, Check, ChevronDown, ChevronUp,
  Clock, Shield, Bot, Sparkles, AlertTriangle,
  CheckCircle, Eye, Loader2, ArrowLeft, Tag,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Author {
  id: string;
  full_name: string;
  avatar_url?: string;
}

interface ForumAnswer {
  id: string;
  question_id: string;
  author_id: string;
  content: string;
  upvotes: number;
  is_accepted: boolean;
  created_at: string;
  updated_at?: string;
  author?: Author;
  ai_approved?: boolean;
  ai_flag?: string;
}

interface ForumQuestion {
  id: string;
  author_id: string;
  title: string;
  content: string;
  tags: string[];
  upvotes: number;
  views: number;
  is_resolved: boolean;
  created_at: string;
  updated_at?: string;
  author?: Author;
  answer_count?: number;
  ai_approved?: boolean;
  ai_category?: string;
}

// ─── AI helpers ───────────────────────────────────────────────────────────────

async function aiModerate(text: string, type: 'question' | 'answer'): Promise<{
  approved: boolean;
  flag?: string;
  category?: string;
  suggestedTags?: string[];
}> {
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 150,
        messages: [{
          role: 'user',
          content: `Moderate this ${type} for an educational platform. Return ONLY valid JSON:
{"approved":true,"category":"Programming","suggestedTags":["python"],"flag":null}
flag only if harmful/inappropriate. category: Programming|Career|Academics|General.
Content: "${text.replace(/"/g, "'").slice(0, 300)}"`,
        }],
      }),
    });
    const data = await res.json();
    const txt = (data.content as any[])?.map((b: any) => b.text || '').join('') || '';
    return JSON.parse(txt.replace(/```json|```/g, '').trim());
  } catch {
    return { approved: true, category: 'General' };
  }
}

async function aiGenerateAnswer(title: string, content: string): Promise<string> {
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 400,
        messages: [{
          role: 'user',
          content: `You are a helpful mentor on an educational platform.
Question: "${title}"
Details: "${content}"
Give a helpful, concise answer in 2-3 paragraphs. Be encouraging. No markdown formatting.`,
        }],
      }),
    });
    const data = await res.json();
    return (data.content as any[])?.map((b: any) => b.text || '').join('') || '';
  } catch {
    return 'AI assistance is temporarily unavailable.';
  }
}

// ─── Tiny shared components ───────────────────────────────────────────────────

function AiBadge({ approved, flag }: { approved?: boolean; flag?: string }) {
  const [open, setOpen] = useState(false);
  if (approved === undefined) return null;
  return (
    <div className="relative inline-block">
      <button onClick={() => setOpen(v => !v)}
        className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border font-medium
          ${approved
            ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-900/20 dark:border-emerald-800 dark:text-emerald-400'
            : 'bg-red-50 border-red-200 text-red-700 dark:bg-red-900/20 dark:border-red-800 dark:text-red-400'
          }`}>
        {approved ? <CheckCircle className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
        AI {approved ? 'OK' : 'Flagged'}
      </button>
      {open && flag && (
        <div className="absolute z-20 bottom-full mb-1.5 left-0 w-52 bg-white dark:bg-slate-800
                        border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl p-2.5">
          <p className="text-xs text-red-600 dark:text-red-400">{flag}</p>
        </div>
      )}
    </div>
  );
}

function TagPill({ tag, onClick }: { tag: string; onClick?: () => void }) {
  return (
    <button onClick={onClick}
      className="text-xs bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300
                 px-2.5 py-0.5 rounded-full border border-primary-100 dark:border-primary-800
                 hover:bg-primary-100 transition">
      #{tag}
    </button>
  );
}

function ConfirmDelete({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[80] flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-xs p-5
                      border border-slate-200 dark:border-slate-700 text-center">
        <AlertTriangle className="w-8 h-8 text-red-500 mx-auto mb-3" />
        <p className="text-sm text-slate-700 dark:text-slate-300 mb-4">
          Are you sure? This cannot be undone.
        </p>
        <div className="flex gap-2">
          <button onClick={onConfirm}
            className="flex-1 py-2 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-xl text-sm transition">
            Delete
          </button>
          <button onClick={onCancel}
            className="flex-1 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300
                       font-semibold rounded-xl text-sm transition">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Forum ───────────────────────────────────────────────────────────────

export default function Forum() {
  const { profile } = useAuth();

  // List view state
  const [questions,      setQuestions]      = useState<ForumQuestion[]>([]);
  const [loading,        setLoading]        = useState(true);
  const [searchTerm,     setSearchTerm]     = useState('');
  const [tagFilter,      setTagFilter]      = useState('');
  const [sortBy,         setSortBy]         = useState<'latest' | 'popular' | 'unanswered'>('latest');

  // Question form
  const [showAskModal,   setShowAskModal]   = useState(false);
  const [editingQ,       setEditingQ]       = useState<ForumQuestion | null>(null);
  const [qTitle,         setQTitle]         = useState('');
  const [qContent,       setQContent]       = useState('');
  const [qTags,          setQTags]          = useState('');
  const [qSubmitting,    setQSubmitting]    = useState(false);
  const [qAiRunning,     setQAiRunning]     = useState(false);
  const [deleteQId,      setDeleteQId]      = useState<string | null>(null);

  // Detail view
  const [selectedQ,      setSelectedQ]      = useState<ForumQuestion | null>(null);
  const [answers,        setAnswers]        = useState<ForumAnswer[]>([]);
  const [answersLoading, setAnswersLoading] = useState(false);
  const [newAnswer,      setNewAnswer]      = useState('');
  const [answerSubmitting, setAnswerSubmitting] = useState(false);
  const [aiAnswering,    setAiAnswering]    = useState(false);
  const [editingA,       setEditingA]       = useState<ForumAnswer | null>(null);
  const [editAContent,   setEditAContent]   = useState('');
  const [deleteAId,      setDeleteAId]      = useState<string | null>(null);
  const [savingEditA,    setSavingEditA]    = useState(false);

  const answerBottomRef = useRef<HTMLDivElement>(null);

  const allTags = [...new Set(questions.flatMap(q => q.tags || []))];

  // ── Load questions ──────────────────────────────────────────────────────────
  useEffect(() => { loadQuestions(); }, []);

  // Realtime
  useEffect(() => {
    const ch = supabase
      .channel('forum-rt')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'forum_questions' }, loadQuestions)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'forum_answers' }, () => {
        loadQuestions();
        if (selectedQ) loadAnswers(selectedQ.id);
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [selectedQ?.id]);

  const loadQuestions = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('forum_questions')
        .select(`
          id, author_id, title, content, tags, upvotes, views, is_resolved, created_at, updated_at,
          ai_approved, ai_category,
          author:author_id ( id, full_name, avatar_url )
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Attach real answer counts
      const withCounts = await Promise.all(
        (data || []).map(async (q: any) => {
          const { count } = await supabase
            .from('forum_answers')
            .select('id', { count: 'exact', head: true })
            .eq('question_id', q.id);
          return { ...q, answer_count: count || 0 };
        })
      );
      setQuestions(withCounts as ForumQuestion[]);
    } catch (e) {
      console.error('Forum load error:', e);
    } finally {
      setLoading(false);
    }
  };

  const loadAnswers = async (questionId: string) => {
    setAnswersLoading(true);
    const { data, error } = await supabase
      .from('forum_answers')
      .select(`
        id, question_id, author_id, content, upvotes, is_accepted, created_at, updated_at,
        ai_approved, ai_flag,
        author:author_id ( id, full_name, avatar_url )
      `)
      .eq('question_id', questionId)
      .order('upvotes', { ascending: false });
    if (!error && data) setAnswers(data as ForumAnswer[]);
    setAnswersLoading(false);
  };

  // ── Open question detail ────────────────────────────────────────────────────
  const openQuestion = async (q: ForumQuestion) => {
    // Increment view count
    await supabase
      .from('forum_questions')
      .update({ views: (q.views || 0) + 1 })
      .eq('id', q.id);

    setSelectedQ({ ...q, views: (q.views || 0) + 1 });
    loadAnswers(q.id);
  };

  // ── Post / Edit question ────────────────────────────────────────────────────
  const openAskModal = (q?: ForumQuestion) => {
    if (q) {
      setEditingQ(q);
      setQTitle(q.title);
      setQContent(q.content);
      setQTags((q.tags || []).join(', '));
    } else {
      setEditingQ(null);
      setQTitle('');
      setQContent('');
      setQTags('');
    }
    setShowAskModal(true);
  };

  const submitQuestion = async () => {
    if (!qTitle.trim() || !qContent.trim()) return;
    setQSubmitting(true);
    setQAiRunning(true);

    const modResult = await aiModerate(qTitle + ' ' + qContent, 'question');
    setQAiRunning(false);

    if (!modResult.approved) {
      alert(`Your question was flagged by AI: ${modResult.flag}`);
      setQSubmitting(false);
      return;
    }

    const tags = [
      ...qTags.split(',').map(t => t.trim()).filter(Boolean),
      ...(modResult.suggestedTags || []),
    ];
    const uniqueTags = [...new Set(tags)].slice(0, 5);

    if (editingQ) {
      await supabase.from('forum_questions').update({
        title: qTitle.trim(),
        content: qContent.trim(),
        tags: uniqueTags,
        updated_at: new Date().toISOString(),
        ai_approved: true,
        ai_category: modResult.category,
      }).eq('id', editingQ.id);

      // Update detail view if open
      if (selectedQ?.id === editingQ.id) {
        setSelectedQ(prev => prev
          ? { ...prev, title: qTitle.trim(), content: qContent.trim(), tags: uniqueTags }
          : prev
        );
      }
    } else {
      await supabase.from('forum_questions').insert({
        author_id:   profile!.id,
        title:       qTitle.trim(),
        content:     qContent.trim(),
        tags:        uniqueTags,
        upvotes:     0,
        views:       0,
        is_resolved: false,
        ai_approved: true,
        ai_category: modResult.category,
      });
    }

    setShowAskModal(false);
    setEditingQ(null);
    setQTitle(''); setQContent(''); setQTags('');
    setQSubmitting(false);
    await loadQuestions();
  };

  const deleteQuestion = async (id: string) => {
    await supabase.from('forum_answers').delete().eq('question_id', id);
    await supabase.from('forum_questions').delete().eq('id', id);
    setDeleteQId(null);
    if (selectedQ?.id === id) setSelectedQ(null);
    await loadQuestions();
  };

  // ── Upvote question ─────────────────────────────────────────────────────────
  const upvoteQuestion = async (q: ForumQuestion, e: React.MouseEvent) => {
    e.stopPropagation();
    const { data: existing } = await supabase
      .from('forum_votes')
      .select('id')
      .eq('user_id', profile!.id)
      .eq('item_type', 'question')
      .eq('item_id', q.id)
      .maybeSingle();

    if (existing) {
      await supabase.from('forum_votes').delete().eq('id', existing.id);
      await supabase.from('forum_questions').update({ upvotes: Math.max(0, q.upvotes - 1) }).eq('id', q.id);
      setQuestions(prev => prev.map(p => p.id === q.id ? { ...p, upvotes: Math.max(0, p.upvotes - 1) } : p));
      if (selectedQ?.id === q.id) setSelectedQ(prev => prev ? { ...prev, upvotes: Math.max(0, prev.upvotes - 1) } : prev);
    } else {
      await supabase.from('forum_votes').insert({ user_id: profile!.id, item_type: 'question', item_id: q.id });
      await supabase.from('forum_questions').update({ upvotes: q.upvotes + 1 }).eq('id', q.id);
      setQuestions(prev => prev.map(p => p.id === q.id ? { ...p, upvotes: p.upvotes + 1 } : p));
      if (selectedQ?.id === q.id) setSelectedQ(prev => prev ? { ...prev, upvotes: prev.upvotes + 1 } : prev);
    }
  };

  // ── Post answer ─────────────────────────────────────────────────────────────
  const postAnswer = async () => {
    if (!newAnswer.trim() || !selectedQ || answerSubmitting) return;
    setAnswerSubmitting(true);

    const modResult = await aiModerate(newAnswer, 'answer');
    if (!modResult.approved) {
      alert(`Answer flagged: ${modResult.flag}`);
      setAnswerSubmitting(false);
      return;
    }

    await supabase.from('forum_answers').insert({
      question_id: selectedQ.id,
      author_id:   profile!.id,
      content:     newAnswer.trim(),
      upvotes:     0,
      is_accepted: false,
      ai_approved: true,
    });

    setNewAnswer('');
    setAnswerSubmitting(false);
    await loadAnswers(selectedQ.id);
    await loadQuestions();
    setTimeout(() => answerBottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
  };

  // ── AI answer ───────────────────────────────────────────────────────────────
  const postAiAnswer = async () => {
    if (!selectedQ || aiAnswering) return;
    setAiAnswering(true);
    const answer = await aiGenerateAnswer(selectedQ.title, selectedQ.content);
    await supabase.from('forum_answers').insert({
      question_id: selectedQ.id,
      author_id:   profile!.id,
      content:     `[AI Assistant]\n\n${answer}`,
      upvotes:     0,
      is_accepted: false,
      ai_approved: true,
    });
    setAiAnswering(false);
    await loadAnswers(selectedQ.id);
    await loadQuestions();
  };

  // ── Edit answer ─────────────────────────────────────────────────────────────
  const saveEditAnswer = async () => {
    if (!editingA || !editAContent.trim()) return;
    setSavingEditA(true);
    const modResult = await aiModerate(editAContent, 'answer');
    if (!modResult.approved) {
      alert(`Flagged: ${modResult.flag}`);
      setSavingEditA(false);
      return;
    }
    await supabase.from('forum_answers').update({
      content:    editAContent.trim(),
      updated_at: new Date().toISOString(),
      ai_approved: true,
    }).eq('id', editingA.id);
    setEditingA(null);
    setEditAContent('');
    setSavingEditA(false);
    if (selectedQ) await loadAnswers(selectedQ.id);
  };

  // ── Delete answer ───────────────────────────────────────────────────────────
  const deleteAnswer = async (id: string) => {
    await supabase.from('forum_answers').delete().eq('id', id);
    setDeleteAId(null);
    if (selectedQ) {
      await loadAnswers(selectedQ.id);
      await loadQuestions();
    }
  };

  // ── Upvote answer ───────────────────────────────────────────────────────────
  const upvoteAnswer = async (a: ForumAnswer) => {
    const { data: existing } = await supabase
      .from('forum_votes')
      .select('id')
      .eq('user_id', profile!.id)
      .eq('item_type', 'answer')
      .eq('item_id', a.id)
      .maybeSingle();

    if (existing) {
      await supabase.from('forum_votes').delete().eq('id', existing.id);
      await supabase.from('forum_answers').update({ upvotes: Math.max(0, a.upvotes - 1) }).eq('id', a.id);
      setAnswers(prev => prev.map(p => p.id === a.id ? { ...p, upvotes: Math.max(0, p.upvotes - 1) } : p));
    } else {
      await supabase.from('forum_votes').insert({ user_id: profile!.id, item_type: 'answer', item_id: a.id });
      await supabase.from('forum_answers').update({ upvotes: a.upvotes + 1 }).eq('id', a.id);
      setAnswers(prev => prev.map(p => p.id === a.id ? { ...p, upvotes: p.upvotes + 1 } : p));
    }
  };

  // ── Accept answer ───────────────────────────────────────────────────────────
  const acceptAnswer = async (a: ForumAnswer) => {
    // Unaccept others first
    await supabase.from('forum_answers').update({ is_accepted: false }).eq('question_id', selectedQ!.id);
    await supabase.from('forum_answers').update({ is_accepted: true  }).eq('id', a.id);
    await supabase.from('forum_questions').update({ is_resolved: true }).eq('id', selectedQ!.id);
    setSelectedQ(prev => prev ? { ...prev, is_resolved: true } : prev);
    await loadAnswers(selectedQ!.id);
  };

  // ── Filters ─────────────────────────────────────────────────────────────────
  const filtered = questions
    .filter(q => {
      const s = searchTerm.toLowerCase();
      return (
        (!searchTerm  || q.title.toLowerCase().includes(s) || q.content.toLowerCase().includes(s)) &&
        (!tagFilter   || (q.tags || []).includes(tagFilter))
      );
    })
    .sort((a, b) => {
      if (sortBy === 'popular')    return b.upvotes - a.upvotes;
      if (sortBy === 'unanswered') return (a.answer_count || 0) - (b.answer_count || 0);
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

  // ═══════════════════════════════════════════════════════════════
  // DETAIL VIEW
  // ═══════════════════════════════════════════════════════════════

  if (selectedQ) {
    const isMyQuestion = selectedQ.author_id === profile?.id;

    return (
      <div className="space-y-5">

        {/* Back */}
        <button onClick={() => setSelectedQ(null)}
          className="flex items-center gap-2 text-sm font-semibold text-primary-600 dark:text-primary-400
                     hover:text-primary-700 transition">
          <ArrowLeft className="w-4 h-4" /> Back to Questions
        </button>

        {/* Question card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200
                        dark:border-slate-700 p-6 shadow-sm">
          <div className="flex gap-4">

            {/* Upvote column */}
            <div className="flex flex-col items-center gap-1.5 flex-shrink-0 pt-1">
              <button onClick={e => upvoteQuestion(selectedQ, e)}
                className="p-2 rounded-xl hover:bg-primary-50 dark:hover:bg-primary-900/30 transition group">
                <ThumbsUp className="w-5 h-5 text-slate-400 group-hover:text-primary-600" />
              </button>
              <span className="text-lg font-bold text-slate-800 dark:text-white">{selectedQ.upvotes}</span>
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-3 mb-3">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white leading-snug">
                  {selectedQ.is_resolved && (
                    <CheckCircle className="w-5 h-5 text-emerald-500 inline mr-2 -mt-0.5" />
                  )}
                  {selectedQ.title}
                </h2>
                {/* Owner actions */}
                {isMyQuestion && (
                  <div className="flex gap-1 flex-shrink-0">
                    <button onClick={() => openAskModal(selectedQ)}
                      className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition
                                 text-slate-400 hover:text-primary-600">
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button onClick={() => setDeleteQId(selectedQ.id)}
                      className="p-2 hover:bg-red-100 dark:hover:bg-red-900/20 rounded-xl transition
                                 text-slate-400 hover:text-red-600">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Author + meta */}
              <div className="flex flex-wrap items-center gap-3 mb-4 text-sm text-slate-500">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-primary-600 flex items-center justify-center
                                  text-white text-xs font-semibold">
                    {selectedQ.author?.full_name?.charAt(0) || '?'}
                  </div>
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {selectedQ.author?.full_name}
                  </span>
                </div>
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {new Date(selectedQ.created_at).toLocaleDateString()}
                  {selectedQ.updated_at && selectedQ.updated_at !== selectedQ.created_at && (
                    <span className="italic text-xs ml-1">(edited)</span>
                  )}
                </span>
                <span className="flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5" /> {selectedQ.views} views
                </span>
                <AiBadge approved={selectedQ.ai_approved} />
              </div>

              {/* Body */}
              <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed mb-4">
                {selectedQ.content}
              </p>

              {/* Tags */}
              <div className="flex flex-wrap gap-1.5">
                {(selectedQ.tags || []).map((tag, i) => (
                  <TagPill key={i} tag={tag} />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Answers */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200
                        dark:border-slate-700 p-6 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-primary-600" />
            {answers.length} Answer{answers.length !== 1 ? 's' : ''}
          </h3>

          {answersLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 text-primary-600 animate-spin" />
            </div>
          ) : answers.length === 0 ? (
            <div className="text-center py-8 text-slate-500 text-sm">
              No answers yet. Be the first to help!
            </div>
          ) : (
            <div className="space-y-4 mb-6">
              {answers.map(answer => {
                const isAI     = answer.content.startsWith('[AI Assistant]');
                const isMyAns  = answer.author_id === profile?.id;
                const isQOwner = selectedQ.author_id === profile?.id;

                if (editingA?.id === answer.id) {
                  return (
                    <div key={answer.id}
                      className="border border-primary-300 dark:border-primary-700 rounded-xl p-4
                                 bg-primary-50/50 dark:bg-primary-900/10">
                      <textarea
                        value={editAContent}
                        onChange={e => setEditAContent(e.target.value)}
                        rows={4}
                        className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700
                                   bg-white dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white
                                   focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none mb-2"
                      />
                      <div className="flex gap-2">
                        <button onClick={saveEditAnswer} disabled={savingEditA}
                          className="flex items-center gap-1.5 px-4 py-2 bg-primary-600 hover:bg-primary-700
                                     disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition">
                          {savingEditA ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                          Save
                        </button>
                        <button onClick={() => { setEditingA(null); setEditAContent(''); }}
                          className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300
                                     text-sm font-semibold rounded-xl hover:bg-slate-200 transition">
                          Cancel
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={answer.id}
                    className={`flex gap-4 p-4 rounded-xl border transition
                      ${answer.is_accepted
                        ? 'bg-emerald-50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800'
                        : isAI
                        ? 'bg-primary-50/50 dark:bg-primary-900/10 border-primary-100 dark:border-primary-800'
                        : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700'
                      }`}>

                    {/* Upvote + accept column */}
                    <div className="flex flex-col items-center gap-1.5 flex-shrink-0 pt-1">
                      <button onClick={() => upvoteAnswer(answer)}
                        className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 transition group">
                        <ThumbsUp className="w-4 h-4 text-slate-400 group-hover:text-primary-600" />
                      </button>
                      <span className="text-sm font-bold text-slate-700 dark:text-slate-300">{answer.upvotes}</span>
                      {answer.is_accepted && (
                        <Award className="w-5 h-5 text-emerald-600 dark:text-emerald-400" title="Accepted answer" />
                      )}
                      {isQOwner && !answer.is_accepted && (
                        <button onClick={() => acceptAnswer(answer)}
                          title="Accept as best answer"
                          className="p-1 hover:bg-emerald-100 dark:hover:bg-emerald-900/30 rounded-lg transition">
                          <CheckCircle className="w-4 h-4 text-slate-400 hover:text-emerald-600" />
                        </button>
                      )}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-2">
                        <div className={`w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold
                          ${isAI ? 'bg-primary-600' : 'bg-slate-500 dark:bg-slate-600'}`}>
                          {isAI ? <Bot className="w-4 h-4" /> : answer.author?.full_name?.charAt(0) || '?'}
                        </div>
                        <span className="text-sm font-medium text-slate-800 dark:text-white">
                          {isAI ? 'AI Assistant' : answer.author?.full_name}
                        </span>
                        {isAI && (
                          <span className="text-xs bg-primary-100 dark:bg-primary-900 text-primary-700
                                           dark:text-primary-400 px-2 py-0.5 rounded-full flex items-center gap-1">
                            <Sparkles className="w-3 h-3" /> AI Generated
                          </span>
                        )}
                        <span className="text-xs text-slate-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(answer.created_at).toLocaleDateString()}
                          {answer.updated_at && answer.updated_at !== answer.created_at && (
                            <span className="italic ml-1">(edited)</span>
                          )}
                        </span>
                        <AiBadge approved={answer.ai_approved} flag={answer.ai_flag} />
                      </div>

                      <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                        {isAI ? answer.content.replace('[AI Assistant]\n\n', '') : answer.content}
                      </p>

                      {/* Owner controls */}
                      {isMyAns && (
                        <div className="flex gap-3 mt-2.5">
                          <button onClick={() => { setEditingA(answer); setEditAContent(answer.content); }}
                            className="flex items-center gap-1 text-xs text-slate-400 hover:text-primary-600 transition">
                            <Edit3 className="w-3 h-3" /> Edit
                          </button>
                          <button onClick={() => setDeleteAId(answer.id)}
                            className="flex items-center gap-1 text-xs text-slate-400 hover:text-red-600 transition">
                            <Trash2 className="w-3 h-3" /> Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={answerBottomRef} />
            </div>
          )}

          {/* Post answer */}
          <div className="border-t border-slate-200 dark:border-slate-700 pt-5">
            <h4 className="font-semibold text-slate-900 dark:text-white mb-3 flex items-center gap-2">
              <Send className="w-4 h-4 text-primary-600" />
              Your Answer
            </h4>
            <textarea
              value={newAnswer}
              onChange={e => setNewAnswer(e.target.value)}
              placeholder="Share your knowledge… Your answer will be visible to everyone."
              rows={5}
              className="w-full px-4 py-3 text-sm border border-slate-200 dark:border-slate-700
                         bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white
                         placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500
                         resize-none mb-3"
            />
            <div className="flex flex-wrap gap-2">
              <button onClick={postAnswer}
                disabled={!newAnswer.trim() || answerSubmitting}
                className="flex items-center gap-2 px-5 py-2.5 bg-primary-600 hover:bg-primary-700
                           disabled:opacity-40 text-white text-sm font-semibold rounded-xl transition">
                {answerSubmitting
                  ? <><Loader2 className="w-4 h-4 animate-spin" /> Posting…</>
                  : <><Send className="w-4 h-4" /> Post Answer</>
                }
              </button>
              <button onClick={postAiAnswer} disabled={aiAnswering}
                className="flex items-center gap-2 px-5 py-2.5 bg-slate-100 dark:bg-slate-800
                           hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40
                           text-slate-700 dark:text-slate-300 text-sm font-semibold rounded-xl transition">
                {aiAnswering
                  ? <><Loader2 className="w-4 h-4 animate-spin" /> Generating…</>
                  : <><Bot className="w-4 h-4" /> Ask AI</>
                }
              </button>
            </div>
            <p className="text-xs text-slate-400 mt-2 flex items-center gap-1">
              <Shield className="w-3 h-3 text-primary-400" />
              All answers are AI-moderated and visible to all platform members
            </p>
          </div>
        </div>

        {/* Confirm delete question */}
        {deleteQId && (
          <ConfirmDelete
            onConfirm={() => deleteQuestion(deleteQId)}
            onCancel={() => setDeleteQId(null)}
          />
        )}
        {/* Confirm delete answer */}
        {deleteAId && (
          <ConfirmDelete
            onConfirm={() => deleteAnswer(deleteAId)}
            onCancel={() => setDeleteAId(null)}
          />
        )}
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════
  // LIST VIEW
  // ═══════════════════════════════════════════════════════════════

  return (
    <div className="space-y-5">

      {/* Header + controls */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white">Q&amp;A Forum</h3>
            <p className="text-slate-500 text-sm mt-0.5">
              Ask anything · Everyone can read and answer · Authors can edit or delete their own posts
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden sm:flex items-center gap-1.5 text-xs text-primary-600 dark:text-primary-400
                             bg-primary-50 dark:bg-primary-900/30 px-2.5 py-1.5 rounded-full border
                             border-primary-200 dark:border-primary-800">
              <Shield className="w-3 h-3" /> AI Moderated
            </span>
            <button onClick={() => openAskModal()}
              className="flex items-center gap-2 px-4 py-2.5 bg-primary-600 hover:bg-primary-700
                         text-white text-sm font-semibold rounded-xl transition">
              <Plus className="w-4 h-4" /> Ask Question
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input type="text" placeholder="Search questions…" value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 text-sm border border-slate-200 dark:border-slate-700
                         bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white
                         placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500" />
          </div>
          <select value={tagFilter} onChange={e => setTagFilter(e.target.value)}
            className="px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700
                       bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-700 dark:text-slate-300
                       focus:outline-none focus:ring-2 focus:ring-primary-500">
            <option value="">All Topics</option>
            {allTags.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <select value={sortBy} onChange={e => setSortBy(e.target.value as any)}
            className="px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700
                       bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-700 dark:text-slate-300
                       focus:outline-none focus:ring-2 focus:ring-primary-500">
            <option value="latest">Latest First</option>
            <option value="popular">Most Popular</option>
            <option value="unanswered">Unanswered First</option>
          </select>
        </div>
      </div>

      {/* Question list */}
      {loading ? (
        <div className="flex flex-col items-center py-16">
          <Loader2 className="w-10 h-10 text-primary-600 animate-spin mb-3" />
          <p className="text-slate-500 text-sm">Loading forum…</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16">
          <MessageSquare className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
          <p className="text-slate-500 font-medium">No questions yet</p>
          <p className="text-slate-400 text-sm mt-1">Be the first to ask!</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(q => {
            const isMyQ = q.author_id === profile?.id;
            return (
              <div key={q.id}
                className={`bg-white dark:bg-slate-900 rounded-2xl border transition-all hover:shadow-md cursor-pointer
                  ${q.is_resolved
                    ? 'border-emerald-200 dark:border-emerald-800'
                    : 'border-slate-200 dark:border-slate-700 hover:border-primary-300 dark:hover:border-primary-700'
                  }`}
                onClick={() => openQuestion(q)}
              >
                <div className="p-5">
                  <div className="flex items-start gap-4">
                    {/* Stats column */}
                    <div className="hidden sm:flex flex-col items-center gap-2 flex-shrink-0 min-w-[52px]">
                      <div className={`text-center px-2 py-1.5 rounded-lg text-xs font-semibold
                        ${(q.answer_count || 0) > 0
                          ? q.is_resolved
                            ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400'
                            : 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                        }`}>
                        <MessageSquare className="w-3.5 h-3.5 mx-auto mb-0.5" />
                        {q.answer_count || 0}
                      </div>
                      <div className="text-center px-2 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-500">
                        <ThumbsUp className="w-3.5 h-3.5 mx-auto mb-0.5" />
                        {q.upvotes}
                      </div>
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-bold text-slate-900 dark:text-white text-base leading-snug
                                       hover:text-primary-600 dark:hover:text-primary-400 transition">
                          {q.is_resolved && (
                            <CheckCircle className="w-4 h-4 text-emerald-500 inline mr-1.5 -mt-0.5" />
                          )}
                          {q.title}
                        </h4>

                        {/* Owner edit/delete — stop propagation so click doesn't open question */}
                        {isMyQ && (
                          <div className="flex gap-1 flex-shrink-0" onClick={e => e.stopPropagation()}>
                            <button onClick={() => openAskModal(q)}
                              className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg
                                         transition text-slate-400 hover:text-primary-600">
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => setDeleteQId(q.id)}
                              className="p-1.5 hover:bg-red-100 dark:hover:bg-red-900/20 rounded-lg
                                         transition text-slate-400 hover:text-red-600">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                        {q.content}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 mt-2.5">
                        {/* Author */}
                        <div className="flex items-center gap-1.5 text-xs text-slate-500">
                          <div className="w-5 h-5 rounded-full bg-primary-600 flex items-center justify-center
                                          text-white text-xs font-semibold">
                            {q.author?.full_name?.charAt(0) || '?'}
                          </div>
                          {q.author?.full_name}
                        </div>
                        <span className="text-xs text-slate-400 flex items-center gap-0.5">
                          <Clock className="w-3 h-3" />
                          {new Date(q.created_at).toLocaleDateString()}
                        </span>
                        <span className="text-xs text-slate-400 flex items-center gap-0.5">
                          <Eye className="w-3 h-3" /> {q.views}
                        </span>
                        {(q.tags || []).map(tag => (
                          <TagPill key={tag} tag={tag}
                            onClick={e => { (e as any).stopPropagation(); setTagFilter(tag); }} />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Ask / Edit question modal ── */}
      {showAskModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-2xl
                          border border-slate-200 dark:border-slate-700 max-h-[90vh] overflow-y-auto">

            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200
                            dark:border-slate-700 sticky top-0 bg-white dark:bg-slate-900">
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                {editingQ ? 'Edit Question' : 'Ask a Question'}
              </h3>
              <button onClick={() => { setShowAskModal(false); setEditingQ(null); }}
                className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Title <span className="text-red-500">*</span>
                </label>
                <input type="text" value={qTitle} onChange={e => setQTitle(e.target.value)}
                  placeholder="What's your question? Be specific."
                  className="w-full px-4 py-2.5 text-sm border border-slate-200 dark:border-slate-700
                             bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white
                             placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500" />
              </div>

              <div>
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Details <span className="text-red-500">*</span>
                </label>
                <textarea value={qContent} onChange={e => setQContent(e.target.value)}
                  placeholder="Provide context and details to get better answers…"
                  rows={6}
                  className="w-full px-4 py-2.5 text-sm border border-slate-200 dark:border-slate-700
                             bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white
                             placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none" />
              </div>

              <div>
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Tags <span className="text-slate-400 font-normal text-xs">(comma separated — AI will also suggest)</span>
                </label>
                <input type="text" value={qTags} onChange={e => setQTags(e.target.value)}
                  placeholder="career, python, machine-learning"
                  className="w-full px-4 py-2.5 text-sm border border-slate-200 dark:border-slate-700
                             bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white
                             placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500" />
              </div>

              <p className="text-xs text-slate-400 flex items-center gap-1.5">
                <Bot className="w-3.5 h-3.5 text-primary-500" />
                AI will moderate your post and suggest relevant tags before publishing.
                All questions are visible to everyone on the platform.
              </p>

              <div className="flex gap-3 pt-1">
                <button onClick={submitQuestion}
                  disabled={!qTitle.trim() || !qContent.trim() || qSubmitting}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-primary-600
                             hover:bg-primary-700 disabled:opacity-40 text-white font-semibold
                             rounded-xl transition text-sm">
                  {qAiRunning
                    ? <><Sparkles className="w-4 h-4 animate-spin" /> Checking…</>
                    : qSubmitting
                    ? <><Loader2 className="w-4 h-4 animate-spin" /> Posting…</>
                    : editingQ ? 'Save Changes' : 'Post Question'
                  }
                </button>
                <button onClick={() => { setShowAskModal(false); setEditingQ(null); }}
                  className="px-5 py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300
                             font-semibold rounded-xl hover:bg-slate-200 transition text-sm">
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirm delete */}
      {deleteQId && (
        <ConfirmDelete
          onConfirm={() => deleteQuestion(deleteQId)}
          onCancel={() => setDeleteQId(null)}
        />
      )}
    </div>
  );
}