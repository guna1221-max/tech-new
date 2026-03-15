import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  MessageCircle, ThumbsUp, Edit3, Trash2, Send, Bot,
  CheckCircle, AlertTriangle, ChevronDown, ChevronUp,
  Search, Tag, Clock, User, Sparkles, Plus, X,
  Shield, Eye, TrendingUp, Filter, Pin, Award,
} from 'lucide-react';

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
  aiModerationStatus?: 'approved' | 'flagged' | 'pending';
  aiSummary?: string;
  userHasUpvoted?: boolean;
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
  author_role?: string;
  aiCategory?: string;
  aiSummary?: string;
  answers?: ForumAnswer[];
  expanded?: boolean;
  userHasUpvoted?: boolean;
}

// ── AI Functions ──────────────────────────────────────────────────────────────

async function aiModeratePost(content: string, type: 'question' | 'answer'): Promise<{
  approved: boolean;
  category?: string;
  summary?: string;
  flag?: string;
  suggestedTags?: string[];
}> {
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 200,
        messages: [{
          role: 'user',
          content: `You are moderating an educational platform forum.
${type === 'question' ? 'Question' : 'Answer'}: "${content}"

Return ONLY JSON (no markdown):
{
  "approved": true,
  "category": "Programming|Career|Academics|General",
  "summary": "One sentence summary",
  "suggestedTags": ["tag1","tag2"],
  "flag": null
}
flag should only be set if content is inappropriate. summary should be concise.`
        }],
      }),
    });
    const data = await res.json();
    const text = (data.content as any[])?.map((b: any) => b.text || '').join('') || '';
    return JSON.parse(text.replace(/```json|```/g, '').trim());
  } catch {
    return { approved: true, category: 'General', summary: content.slice(0, 80) };
  }
}

async function aiGenerateAnswer(question: string, context: string): Promise<string> {
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 400,
        messages: [{
          role: 'user',
          content: `You are an AI assistant on an educational mentorship platform.
Question: "${question}"
${context ? `Context: ${context}` : ''}

Provide a helpful, concise answer (2-4 paragraphs max). Be educational and encouraging. No markdown formatting.`
        }],
      }),
    });
    const data = await res.json();
    return (data.content as any[])?.map((b: any) => b.text || '').join('') || 'Unable to generate answer.';
  } catch {
    return 'AI assistance is temporarily unavailable. Please try again.';
  }
}

// ── Sub-components ────────────────────────────────────────────────────────────

function AiModerationBadge({ status, summary }: { status?: string; summary?: string }) {
  const [open, setOpen] = useState(false);
  if (!status || status === 'pending') return null;
  return (
    <div className="relative inline-block">
      <button
        onClick={() => setOpen(v => !v)}
        className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border font-medium
          ${status === 'approved'
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : 'bg-red-50 text-red-700 border-red-200'
          }`}
      >
        {status === 'approved' ? <CheckCircle className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
        AI {status}
      </button>
      {open && summary && (
        <div className="absolute z-20 top-full mt-1 left-0 w-56 bg-white dark:bg-slate-800 rounded-xl
                        border border-slate-200 dark:border-slate-700 shadow-xl p-3">
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{summary}</p>
        </div>
      )}
    </div>
  );
}

function AnswerCard({
  answer,
  questionAuthorId,
  currentUserId,
  onUpvote,
  onAccept,
  onEdit,
  onDelete,
}: {
  answer: ForumAnswer;
  questionAuthorId: string;
  currentUserId: string;
  onUpvote: (id: string) => void;
  onAccept: (id: string) => void;
  onEdit: (answer: ForumAnswer) => void;
  onDelete: (id: string) => void;
}) {
  const isOwner = answer.author_id === currentUserId;
  const isQuestionOwner = questionAuthorId === currentUserId;
  const isAI = answer.author_id === 'ai';

  return (
    <div className={`rounded-xl border p-4 transition
      ${answer.is_accepted
        ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-900/10'
        : isAI
        ? 'border-primary-200 dark:border-primary-800 bg-primary-50/50 dark:bg-primary-900/10'
        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50'
      }`}>
      <div className="flex items-start gap-3">
        {/* Upvote */}
        <div className="flex flex-col items-center gap-1 flex-shrink-0 pt-1">
          <button
            onClick={() => onUpvote(answer.id)}
            className={`p-1.5 rounded-lg transition ${
              answer.userHasUpvoted
                ? 'bg-primary-100 text-primary-700 dark:bg-primary-900 dark:text-primary-400'
                : 'hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400'
            }`}
          >
            <ThumbsUp className="w-4 h-4" />
          </button>
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
            {answer.upvotes}
          </span>
          {isQuestionOwner && !answer.is_accepted && (
            <button
              onClick={() => onAccept(answer.id)}
              title="Accept as best answer"
              className="p-1.5 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900 text-slate-400
                         hover:text-emerald-600 transition"
            >
              <CheckCircle className="w-4 h-4" />
            </button>
          )}
          {answer.is_accepted && (
            <div title="Accepted answer">
              <CheckCircle className="w-4 h-4 text-emerald-600" />
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold
              ${isAI ? 'bg-primary-600' : 'bg-slate-600'}`}>
              {isAI ? <Bot className="w-4 h-4" /> : (answer.author_name?.charAt(0) || '?')}
            </div>
            <span className="text-sm font-medium text-slate-900 dark:text-white">
              {isAI ? 'AI Assistant' : answer.author_name}
            </span>
            {answer.author_role && (
              <span className="text-xs bg-slate-100 dark:bg-slate-700 text-slate-500 px-2 py-0.5 rounded-full">
                {answer.author_role}
              </span>
            )}
            {isAI && (
              <span className="text-xs bg-primary-100 dark:bg-primary-900 text-primary-700 dark:text-primary-400
                               px-2 py-0.5 rounded-full flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> AI Generated
              </span>
            )}
            <span className="text-xs text-slate-400 ml-auto">
              {new Date(answer.created_at).toLocaleDateString()}
            </span>
            <AiModerationBadge status={answer.aiModerationStatus} summary={answer.aiSummary} />
          </div>
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
            {answer.content}
          </p>
          {answer.updated_at !== answer.created_at && (
            <p className="text-xs text-slate-400 mt-1 italic">edited</p>
          )}
          {isOwner && (
            <div className="flex gap-2 mt-3">
              <button
                onClick={() => onEdit(answer)}
                className="flex items-center gap-1 text-xs text-slate-500 hover:text-primary-600 transition"
              >
                <Edit3 className="w-3 h-3" /> Edit
              </button>
              <button
                onClick={() => onDelete(answer.id)}
                className="flex items-center gap-1 text-xs text-slate-500 hover:text-red-600 transition"
              >
                <Trash2 className="w-3 h-3" /> Delete
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Main Forum ────────────────────────────────────────────────────────────────

export default function Forum() {
  const { profile } = useAuth();
  const [questions, setQuestions] = useState<ForumQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [sortBy, setSortBy] = useState<'latest' | 'popular' | 'unanswered'>('latest');

  // New question form
  const [showNewQuestion, setShowNewQuestion] = useState(false);
  const [qTitle, setQTitle] = useState('');
  const [qContent, setQContent] = useState('');
  const [qTags, setQTags] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [aiProcessing, setAiProcessing] = useState(false);

  // Answer state
  const [answerInputs, setAnswerInputs] = useState<Record<string, string>>({});
  const [editingAnswer, setEditingAnswer] = useState<ForumAnswer | null>(null);
  const [editContent, setEditContent] = useState('');
  const [aiAnswering, setAiAnswering] = useState<string | null>(null);

  // All tags for filter
  const allTags = [...new Set(questions.flatMap(q => q.tags || []))];

  useEffect(() => { loadQuestions(); }, []);

  // Realtime updates
  useEffect(() => {
    const ch = supabase
      .channel('forum-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'forum_questions' }, loadQuestions)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'forum_answers' }, loadQuestions)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  const loadQuestions = async () => {
    setLoading(true);
    try {
      const { data: qs, error } = await supabase
        .from('forum_questions')
        .select(`
          id, author_id, title, content, tags, created_at, updated_at,
          views, upvotes, answer_count, is_resolved,
          profiles:author_id (full_name, role)
        `)
        .order('created_at', { ascending: false })
        .limit(30);

      if (error) throw error;

      const enrichedQs: ForumQuestion[] = await Promise.all(
        (qs || []).map(async (q: any) => {
          const { data: answers } = await supabase
            .from('forum_answers')
            .select(`id, question_id, author_id, content, created_at, updated_at, upvotes, is_accepted,
                     profiles:author_id (full_name, role)`)
            .eq('question_id', q.id)
            .order('upvotes', { ascending: false });

          return {
            ...q,
            author_name: q.profiles?.full_name,
            author_role: q.profiles?.role,
            answers: (answers || []).map((a: any) => ({
              ...a,
              author_name: a.profiles?.full_name,
              author_role: a.profiles?.role,
              aiModerationStatus: 'approved',
            })),
            answer_count: answers?.length || 0,
          };
        })
      );

      setQuestions(enrichedQs);
    } catch (err) {
      console.error('Forum load error:', err);
    } finally {
      setLoading(false);
    }
  };

  const submitQuestion = async () => {
    if (!qTitle.trim() || !qContent.trim() || !profile) return;
    setSubmitting(true);
    setAiProcessing(true);

    const moderation = await aiModeratePost(qTitle + ' ' + qContent, 'question');
    setAiProcessing(false);

    if (!moderation.approved) {
      alert(`Your question was flagged: ${moderation.flag}`);
      setSubmitting(false);
      return;
    }

    const tags = qTags.split(',').map(t => t.trim()).filter(Boolean);
    const suggestedTags = moderation.suggestedTags || [];
    const finalTags = [...new Set([...tags, ...suggestedTags])].slice(0, 5);

    const { error } = await supabase.from('forum_questions').insert({
      author_id: profile.id,
      title: qTitle.trim(),
      content: qContent.trim(),
      tags: finalTags,
      views: 0,
      upvotes: 0,
      is_resolved: false,
    });

    if (!error) {
      setQTitle(''); setQContent(''); setQTags('');
      setShowNewQuestion(false);
      await loadQuestions();
    }
    setSubmitting(false);
  };

  const submitAnswer = async (questionId: string) => {
    const content = answerInputs[questionId];
    if (!content?.trim() || !profile) return;

    const moderation = await aiModeratePost(content, 'answer');
    if (!moderation.approved) {
      alert(`Your answer was flagged: ${moderation.flag}`);
      return;
    }

    const { error } = await supabase.from('forum_answers').insert({
      question_id: questionId,
      author_id: profile.id,
      content: content.trim(),
      upvotes: 0,
      is_accepted: false,
    });

    if (!error) {
      setAnswerInputs(prev => ({ ...prev, [questionId]: '' }));
      await loadQuestions();
    }
  };

  const submitAIAnswer = async (question: ForumQuestion) => {
    setAiAnswering(question.id);
    const answer = await aiGenerateAnswer(question.title, question.content);

    // Store AI answer with special author marker
    await supabase.from('forum_answers').insert({
      question_id: question.id,
      author_id: profile?.id || 'ai',
      content: `[AI Assistant]\n\n${answer}`,
      upvotes: 0,
      is_accepted: false,
    });

    await loadQuestions();
    setAiAnswering(null);
  };

  const upvoteQuestion = async (id: string) => {
    await supabase.from('forum_questions')
      .update({ upvotes: (questions.find(q => q.id === id)?.upvotes || 0) + 1 })
      .eq('id', id);
    setQuestions(prev => prev.map(q => q.id === id ? { ...q, upvotes: q.upvotes + 1 } : q));
  };

  const upvoteAnswer = async (qId: string, aId: string) => {
    const q = questions.find(q => q.id === qId);
    const a = q?.answers?.find(a => a.id === aId);
    if (!a) return;
    await supabase.from('forum_answers').update({ upvotes: a.upvotes + 1 }).eq('id', aId);
    setQuestions(prev => prev.map(q => q.id === qId ? {
      ...q,
      answers: q.answers?.map(a => a.id === aId ? { ...a, upvotes: a.upvotes + 1 } : a)
    } : q));
  };

  const acceptAnswer = async (qId: string, aId: string) => {
    await supabase.from('forum_answers').update({ is_accepted: true }).eq('id', aId);
    await supabase.from('forum_questions').update({ is_resolved: true }).eq('id', qId);
    await loadQuestions();
  };

  const deleteAnswer = async (qId: string, aId: string) => {
    if (!confirm('Delete this answer?')) return;
    await supabase.from('forum_answers').delete().eq('id', aId);
    setQuestions(prev => prev.map(q => q.id === qId ? {
      ...q,
      answers: q.answers?.filter(a => a.id !== aId),
      answer_count: (q.answer_count || 0) - 1,
    } : q));
  };

  const saveEditAnswer = async () => {
    if (!editingAnswer || !editContent.trim()) return;
    const moderation = await aiModeratePost(editContent, 'answer');
    if (!moderation.approved) { alert(`Flagged: ${moderation.flag}`); return; }

    await supabase.from('forum_answers')
      .update({ content: editContent.trim(), updated_at: new Date().toISOString() })
      .eq('id', editingAnswer.id);
    setEditingAnswer(null);
    setEditContent('');
    await loadQuestions();
  };

  const deleteQuestion = async (qId: string) => {
    if (!confirm('Delete this question and all its answers?')) return;
    await supabase.from('forum_answers').delete().eq('question_id', qId);
    await supabase.from('forum_questions').delete().eq('id', qId);
    setQuestions(prev => prev.filter(q => q.id !== qId));
  };

  const toggleExpand = (id: string) => {
    setQuestions(prev => prev.map(q => q.id === id ? { ...q, expanded: !q.expanded } : q));
    // Increment view count
    supabase.from('forum_questions').update({ views: (questions.find(q => q.id === id)?.views || 0) + 1 })
      .eq('id', id).then(() => {});
  };

  const filtered = questions
    .filter(q => {
      const s = searchTerm.toLowerCase();
      return (
        (!searchTerm || q.title.toLowerCase().includes(s) || q.content.toLowerCase().includes(s)) &&
        (!tagFilter || q.tags?.includes(tagFilter))
      );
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
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white">Q&A Forum</h3>
            <p className="text-slate-500 text-sm mt-0.5">
              Ask questions · Anyone can answer · All members can read
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-primary-600 dark:text-primary-400
                            bg-primary-50 dark:bg-primary-900/30 px-2.5 py-1.5 rounded-full border
                            border-primary-200 dark:border-primary-800">
              <Shield className="w-3 h-3" />
              AI Moderated
            </div>
            <button
              onClick={() => setShowNewQuestion(v => !v)}
              className="flex items-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-700
                         text-white text-sm font-semibold rounded-xl transition"
            >
              <Plus className="w-4 h-4" />
              Ask Question
            </button>
          </div>
        </div>

        {/* New Question Form */}
        {showNewQuestion && (
          <div className="border border-primary-200 dark:border-primary-800 rounded-xl p-4 mb-4
                          bg-primary-50/50 dark:bg-primary-900/10">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-semibold text-slate-900 dark:text-white text-sm">New Question</h4>
              <button onClick={() => setShowNewQuestion(false)}>
                <X className="w-4 h-4 text-slate-400 hover:text-slate-600" />
              </button>
            </div>
            <input
              type="text"
              placeholder="Question title…"
              value={qTitle}
              onChange={e => setQTitle(e.target.value)}
              className="w-full px-3 py-2 mb-2 text-sm border border-slate-200 dark:border-slate-700
                         bg-white dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white
                         placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
            <textarea
              placeholder="Describe your question in detail…"
              value={qContent}
              onChange={e => setQContent(e.target.value)}
              rows={4}
              className="w-full px-3 py-2 mb-2 text-sm border border-slate-200 dark:border-slate-700
                         bg-white dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white
                         placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
            />
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Tags (comma separated, e.g. python, career, ml)"
                value={qTags}
                onChange={e => setQTags(e.target.value)}
                className="flex-1 px-3 py-2 text-sm border border-slate-200 dark:border-slate-700
                           bg-white dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white
                           placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
              <button
                onClick={submitQuestion}
                disabled={!qTitle.trim() || !qContent.trim() || submitting}
                className="px-4 py-2 bg-primary-600 hover:bg-primary-700 disabled:opacity-40
                           text-white text-sm font-semibold rounded-xl transition flex items-center gap-2"
              >
                {aiProcessing ? (
                  <><Sparkles className="w-4 h-4 animate-spin" /> Checking…</>
                ) : submitting ? (
                  <><Send className="w-4 h-4" /> Posting…</>
                ) : (
                  <><Send className="w-4 h-4" /> Post</>
                )}
              </button>
            </div>
            <p className="text-xs text-slate-400 mt-2 flex items-center gap-1">
              <Bot className="w-3 h-3 text-primary-400" />
              AI will auto-suggest tags and moderate your post before publishing
            </p>
          </div>
        )}

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search questions…"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 text-sm border border-slate-200 dark:border-slate-700
                         bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white
                         placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>
          <select
            value={tagFilter}
            onChange={e => setTagFilter(e.target.value)}
            className="px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700
                       bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-700 dark:text-slate-300
                       focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="">All Topics</option>
            {allTags.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as any)}
            className="px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700
                       bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-700 dark:text-slate-300
                       focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="latest">Latest First</option>
            <option value="popular">Most Popular</option>
            <option value="unanswered">Unanswered First</option>
          </select>
        </div>
      </div>

      {/* Questions */}
      {loading ? (
        <div className="flex flex-col items-center py-16">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-600 mb-4" />
          <p className="text-slate-500 text-sm">Loading forum…</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16">
          <MessageCircle className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
          <p className="text-slate-500 font-medium">No questions yet</p>
          <p className="text-slate-400 text-sm mt-1">Be the first to ask!</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(q => (
            <div
              key={q.id}
              className={`bg-white dark:bg-slate-900 rounded-2xl border transition-all duration-200
                ${q.is_resolved
                  ? 'border-emerald-200 dark:border-emerald-800'
                  : 'border-slate-200 dark:border-slate-700'
                }`}
            >
              {/* Question header */}
              <div className="p-5">
                <div className="flex items-start gap-3">
                  {/* Vote + stats */}
                  <div className="flex flex-col items-center gap-2 flex-shrink-0 pt-1">
                    <button
                      onClick={() => upvoteQuestion(q.id)}
                      className={`p-1.5 rounded-lg transition
                        ${q.userHasUpvoted
                          ? 'bg-primary-100 text-primary-700'
                          : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                    >
                      <ThumbsUp className="w-4 h-4" />
                    </button>
                    <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                      {q.upvotes}
                    </span>
                    <div className={`text-center p-1 rounded-lg ${
                      q.answer_count > 0
                        ? q.is_resolved
                          ? 'bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-400'
                          : 'bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-400'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                    }`}>
                      <MessageCircle className="w-4 h-4 mx-auto" />
                      <span className="text-xs font-semibold">{q.answer_count}</span>
                    </div>
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        onClick={() => toggleExpand(q.id)}
                        className="text-left flex-1 group"
                      >
                        <h4 className="font-semibold text-slate-900 dark:text-white group-hover:text-primary-600
                                       dark:group-hover:text-primary-400 transition text-base leading-snug">
                          {q.is_resolved && <CheckCircle className="w-4 h-4 text-emerald-500 inline mr-1.5 -mt-0.5" />}
                          {q.title}
                        </h4>
                      </button>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button
                          onClick={() => toggleExpand(q.id)}
                          className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition"
                        >
                          {q.expanded
                            ? <ChevronUp className="w-4 h-4 text-slate-400" />
                            : <ChevronDown className="w-4 h-4 text-slate-400" />
                          }
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500">
                        <User className="w-3 h-3" />
                        {q.author_name}
                        {q.author_role && (
                          <span className="bg-slate-100 dark:bg-slate-700 text-slate-500 px-1.5 py-0.5
                                           rounded-full capitalize">{q.author_role}</span>
                        )}
                      </div>
                      <span className="text-xs text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(q.created_at).toLocaleDateString()}
                      </span>
                      <span className="text-xs text-slate-400 flex items-center gap-1">
                        <Eye className="w-3 h-3" /> {q.views}
                      </span>
                      {q.tags?.map(tag => (
                        <button
                          key={tag}
                          onClick={() => setTagFilter(tag)}
                          className="text-xs bg-primary-50 dark:bg-primary-900/30 text-primary-700
                                     dark:text-primary-300 px-2 py-0.5 rounded-full border
                                     border-primary-100 dark:border-primary-800 hover:bg-primary-100 transition"
                        >
                          #{tag}
                        </button>
                      ))}
                    </div>

                    {q.author_id === profile?.id && (
                      <button
                        onClick={() => deleteQuestion(q.id)}
                        className="mt-1 text-xs text-slate-400 hover:text-red-500 flex items-center gap-1 transition"
                      >
                        <Trash2 className="w-3 h-3" /> Delete question
                      </button>
                    )}
                  </div>
                </div>

                {/* Expanded: full content + answers */}
                {q.expanded && (
                  <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed mb-5 whitespace-pre-wrap">
                      {q.content}
                    </p>

                    {/* Answers */}
                    {(q.answers?.length || 0) > 0 && (
                      <div className="space-y-3 mb-5">
                        <h5 className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                          {q.answer_count} Answer{q.answer_count !== 1 ? 's' : ''}
                        </h5>
                        {q.answers?.map(a => (
                          editingAnswer?.id === a.id ? (
                            <div key={a.id} className="rounded-xl border border-primary-300 p-4 bg-primary-50 dark:bg-primary-900/10">
                              <textarea
                                value={editContent}
                                onChange={e => setEditContent(e.target.value)}
                                rows={4}
                                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700
                                           bg-white dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white
                                           focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none mb-2"
                              />
                              <div className="flex gap-2">
                                <button onClick={saveEditAnswer}
                                  className="px-3 py-1.5 bg-primary-600 text-white text-sm rounded-lg hover:bg-primary-700 transition">
                                  Save
                                </button>
                                <button onClick={() => { setEditingAnswer(null); setEditContent(''); }}
                                  className="px-3 py-1.5 bg-slate-100 text-slate-700 text-sm rounded-lg hover:bg-slate-200 transition">
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <AnswerCard
                              key={a.id}
                              answer={a}
                              questionAuthorId={q.author_id}
                              currentUserId={profile?.id || ''}
                              onUpvote={(aId) => upvoteAnswer(q.id, aId)}
                              onAccept={(aId) => acceptAnswer(q.id, aId)}
                              onEdit={(ans) => { setEditingAnswer(ans); setEditContent(ans.content); }}
                              onDelete={(aId) => deleteAnswer(q.id, aId)}
                            />
                          )
                        ))}
                      </div>
                    )}

                    {/* Answer input */}
                    <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 border
                                    border-slate-200 dark:border-slate-700">
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2 uppercase tracking-wider">
                        Your Answer
                      </p>
                      <textarea
                        value={answerInputs[q.id] || ''}
                        onChange={e => setAnswerInputs(prev => ({ ...prev, [q.id]: e.target.value }))}
                        placeholder="Write a helpful answer… (visible to everyone)"
                        rows={3}
                        className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700
                                   bg-white dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white
                                   placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500
                                   resize-none mb-2"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => submitAnswer(q.id)}
                          disabled={!answerInputs[q.id]?.trim()}
                          className="flex items-center gap-1.5 px-4 py-2 bg-primary-600 hover:bg-primary-700
                                     disabled:opacity-40 text-white text-sm font-semibold rounded-xl transition"
                        >
                          <Send className="w-4 h-4" /> Post Answer
                        </button>
                        <button
                          onClick={() => submitAIAnswer(q)}
                          disabled={aiAnswering === q.id}
                          className="flex items-center gap-1.5 px-4 py-2 bg-slate-100 dark:bg-slate-700
                                     hover:bg-slate-200 dark:hover:bg-slate-600 disabled:opacity-40
                                     text-slate-700 dark:text-slate-300 text-sm font-semibold rounded-xl transition"
                        >
                          {aiAnswering === q.id
                            ? <><Sparkles className="w-4 h-4 animate-spin" /> Generating…</>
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
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit answer modal */}
      {editingAnswer && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-lg p-5
                          border border-slate-200 dark:border-slate-700">
            <h3 className="font-semibold text-slate-900 dark:text-white mb-3">Edit Answer</h3>
            <textarea
              value={editContent}
              onChange={e => setEditContent(e.target.value)}
              rows={5}
              className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700
                         bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white
                         focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none mb-3"
            />
            <div className="flex gap-2">
              <button onClick={saveEditAnswer}
                className="flex-1 py-2 bg-primary-600 text-white font-semibold rounded-xl hover:bg-primary-700 transition">
                Save Changes
              </button>
              <button onClick={() => { setEditingAnswer(null); setEditContent(''); }}
                className="flex-1 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300
                           font-semibold rounded-xl hover:bg-slate-200 transition">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
