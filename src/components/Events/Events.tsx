// src/components/Events/Events.tsx
// Full CRUD: create, edit, delete events with image upload.
// Anyone can register/unregister. Organizer + admin can edit/delete.
// Images stored in Supabase Storage bucket "event-images".

import { useState, useEffect, useRef } from 'react';
import {
  Calendar, Clock, Users, MapPin, Plus, Check, Edit3,
  Trash2, X, Upload, Image as ImageIcon, ExternalLink,
  Tag, AlertTriangle, Loader2, Save, Eye, RefreshCw,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

// ─── Types ─────────────────────────────────────────────────────────────────────

interface Event {
  id: string;
  organizer_id: string;
  title: string;
  description: string;
  event_type: string;
  scheduled_at: string;
  duration_minutes: number;
  meeting_link: string;
  max_participants: number;
  tags: string[];
  is_published: boolean;
  image_url?: string;
  organizer?: { id: string; full_name: string; avatar_url?: string };
  registered_count?: number;
}

interface EventFormState {
  title: string;
  description: string;
  event_type: string;
  scheduled_at: string;
  duration_minutes: number;
  meeting_link: string;
  max_participants: number;
  tags: string;
  image_url: string;
}

const EMPTY_FORM: EventFormState = {
  title: '',
  description: '',
  event_type: 'workshop',
  scheduled_at: '',
  duration_minutes: 60,
  meeting_link: '',
  max_participants: 50,
  tags: '',
  image_url: '',
};

const TYPE_COLORS: Record<string, string> = {
  workshop:   'bg-blue-100   text-blue-700   dark:bg-blue-900/40   dark:text-blue-300',
  webinar:    'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300',
  talk:       'bg-amber-100  text-amber-700  dark:bg-amber-900/40  dark:text-amber-300',
  networking: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
};

// ─── Confirm dialog ─────────────────────────────────────────────────────────────

function ConfirmDelete({ title, onConfirm, onCancel }: {
  title: string; onConfirm: () => void; onCancel: () => void;
}) {
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[80] flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-sm p-6
                      border border-slate-200 dark:border-slate-700 text-center">
        <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center
                        justify-center mx-auto mb-4">
          <AlertTriangle className="w-6 h-6 text-red-600 dark:text-red-400" />
        </div>
        <h4 className="font-bold text-slate-900 dark:text-white mb-1">Delete Event?</h4>
        <p className="text-sm text-slate-500 mb-5 line-clamp-2">"{title}" will be permanently removed.</p>
        <div className="flex gap-3">
          <button onClick={onConfirm}
            className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-xl text-sm transition">
            Delete
          </button>
          <button onClick={onCancel}
            className="flex-1 py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300
                       font-semibold rounded-xl text-sm transition">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Image uploader ─────────────────────────────────────────────────────────────

function ImageUploader({
  value,
  onChange,
}: {
  value: string;
  onChange: (url: string) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const uploadFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      alert('Please upload an image file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert('Image must be under 5 MB.');
      return;
    }
    setUploading(true);
    try {
      const ext  = file.name.split('.').pop();
      const name = `event-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from('event-images')
        .upload(name, file, { upsert: true });

      if (upErr) throw upErr;

      const { data } = supabase.storage.from('event-images').getPublicUrl(name);
      onChange(data.publicUrl);
    } catch (e: any) {
      console.error('Upload error:', e);
      alert(`Upload failed: ${e.message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleFile = (files: FileList | null) => {
    if (files?.[0]) uploadFile(files[0]);
  };

  return (
    <div>
      <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5 block">
        Event Banner Image
      </label>

      {value ? (
        <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 group">
          <img src={value} alt="Event banner"
            className="w-full h-40 object-cover" />
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition flex
                          items-center justify-center gap-3 opacity-0 group-hover:opacity-100">
            <button onClick={() => inputRef.current?.click()}
              className="px-3 py-1.5 bg-white text-slate-900 text-xs font-semibold rounded-lg
                         flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5" /> Change
            </button>
            <button onClick={() => onChange('')}
              className="px-3 py-1.5 bg-red-600 text-white text-xs font-semibold rounded-lg
                         flex items-center gap-1.5">
              <Trash2 className="w-3.5 h-3.5" /> Remove
            </button>
          </div>
          {uploading && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
              <Loader2 className="w-6 h-6 text-white animate-spin" />
            </div>
          )}
        </div>
      ) : (
        <div
          onDragOver={e => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={e => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files); }}
          onClick={() => inputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl h-40 flex flex-col items-center justify-center
                      cursor-pointer transition
            ${dragOver
              ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
              : 'border-slate-300 dark:border-slate-600 hover:border-primary-400 bg-slate-50 dark:bg-slate-800'
            }`}
        >
          {uploading ? (
            <><Loader2 className="w-6 h-6 text-primary-600 animate-spin mb-2" />
              <p className="text-sm text-slate-500">Uploading…</p></>
          ) : (
            <><ImageIcon className="w-8 h-8 text-slate-400 mb-2" />
              <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                Click or drag & drop an image
              </p>
              <p className="text-xs text-slate-400 mt-1">PNG, JPG, WEBP — max 5 MB</p></>
          )}
        </div>
      )}

      <input ref={inputRef} type="file" accept="image/*" className="hidden"
        onChange={e => handleFile(e.target.files)} />
    </div>
  );
}

// ─── Event form modal ───────────────────────────────────────────────────────────

function EventFormModal({
  initial,
  onSave,
  onClose,
}: {
  initial?: Partial<EventFormState & { id: string }>;
  onSave: (data: EventFormState) => Promise<void>;
  onClose: () => void;
}) {
  const [form, setForm] = useState<EventFormState>({
    ...EMPTY_FORM,
    ...(initial
      ? {
          title:            initial.title || '',
          description:      initial.description || '',
          event_type:       initial.event_type || 'workshop',
          scheduled_at:     initial.scheduled_at?.slice(0, 16) || '',
          duration_minutes: initial.duration_minutes || 60,
          meeting_link:     initial.meeting_link || '',
          max_participants: initial.max_participants || 50,
          tags:             Array.isArray((initial as any).tags)
                              ? (initial as any).tags.join(', ')
                              : initial.tags || '',
          image_url:        initial.image_url || '',
        }
      : {}),
  });
  const [saving, setSaving] = useState(false);

  const set = (k: keyof EventFormState) => (v: any) =>
    setForm(f => ({ ...f, [k]: v }));

  const handleSave = async () => {
    if (!form.title.trim() || !form.scheduled_at) return;
    setSaving(true);
    await onSave(form);
    setSaving(false);
  };

  const inputCls =
    'w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 ' +
    'bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white ' +
    'placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500';

  const labelCls = 'text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5 block';

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-2xl
                      border border-slate-200 dark:border-slate-700 max-h-[92vh] flex flex-col">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200
                        dark:border-slate-700 flex-shrink-0">
          <h3 className="text-xl font-bold text-slate-900 dark:text-white">
            {initial?.id ? 'Edit Event' : 'Create Event'}
          </h3>
          <button onClick={onClose}
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition">
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>

        {/* Body — scrollable */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">

          {/* Image */}
          <ImageUploader value={form.image_url} onChange={set('image_url')} />

          {/* Title */}
          <div>
            <label className={labelCls}>Title <span className="text-red-500">*</span></label>
            <input type="text" value={form.title} onChange={e => set('title')(e.target.value)}
              placeholder="e.g. Introduction to Machine Learning" className={inputCls} />
          </div>

          {/* Type + Duration */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Event Type</label>
              <select value={form.event_type}
                onChange={e => set('event_type')(e.target.value)} className={inputCls}>
                <option value="workshop">Workshop</option>
                <option value="webinar">Webinar</option>
                <option value="talk">Talk</option>
                <option value="networking">Networking</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Duration (minutes)</label>
              <input type="number" value={form.duration_minutes}
                onChange={e => set('duration_minutes')(+e.target.value)} className={inputCls} />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className={labelCls}>Description</label>
            <textarea value={form.description} onChange={e => set('description')(e.target.value)}
              rows={4} placeholder="What will attendees learn or experience?"
              className={`${inputCls} resize-none`} />
          </div>

          {/* Date + Max participants */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Date & Time <span className="text-red-500">*</span></label>
              <input type="datetime-local" value={form.scheduled_at}
                onChange={e => set('scheduled_at')(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Max Participants</label>
              <input type="number" value={form.max_participants}
                onChange={e => set('max_participants')(+e.target.value)} className={inputCls} />
            </div>
          </div>

          {/* Meeting link */}
          <div>
            <label className={labelCls}>Meeting Link</label>
            <input type="url" value={form.meeting_link}
              onChange={e => set('meeting_link')(e.target.value)}
              placeholder="https://meet.google.com/…" className={inputCls} />
          </div>

          {/* Tags */}
          <div>
            <label className={labelCls}>Tags <span className="text-slate-400 font-normal">(comma separated)</span></label>
            <input type="text" value={form.tags} onChange={e => set('tags')(e.target.value)}
              placeholder="python, career, beginner" className={inputCls} />
          </div>
        </div>

        {/* Footer */}
        <div className="flex gap-3 px-6 py-4 border-t border-slate-200 dark:border-slate-700 flex-shrink-0">
          <button onClick={handleSave}
            disabled={!form.title.trim() || !form.scheduled_at || saving}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-primary-600
                       hover:bg-primary-700 disabled:opacity-40 text-white font-semibold
                       rounded-xl transition text-sm">
            {saving
              ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving…</>
              : <><Save className="w-4 h-4" /> {initial?.id ? 'Save Changes' : 'Create Event'}</>
            }
          </button>
          <button onClick={onClose}
            className="px-5 py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300
                       font-semibold rounded-xl hover:bg-slate-200 transition text-sm">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Event card ─────────────────────────────────────────────────────────────────

function EventCard({
  event,
  isRegistered,
  canManage,
  onRegister,
  onUnregister,
  onEdit,
  onDelete,
}: {
  event: Event;
  isRegistered: boolean;
  canManage: boolean;
  onRegister: () => void;
  onUnregister: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const date = new Date(event.scheduled_at);
  const isPast = date < new Date();

  return (
    <div className={`bg-white dark:bg-slate-900 rounded-2xl border overflow-hidden
                     shadow-sm hover:shadow-lg transition-all duration-200 flex flex-col
      ${isPast
        ? 'border-slate-200 dark:border-slate-700 opacity-70'
        : 'border-slate-200 dark:border-slate-700 hover:border-primary-300 dark:hover:border-primary-700'
      }`}>

      {/* Banner image */}
      <div className="relative h-44 bg-gradient-to-br from-primary-600 to-primary-800 flex-shrink-0 overflow-hidden">
        {event.image_url ? (
          <img src={event.image_url} alt={event.title}
            className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Calendar className="w-14 h-14 text-white/30" />
          </div>
        )}

        {/* Overlay chips */}
        <div className="absolute top-3 left-3 flex items-center gap-2">
          <span className={`text-xs font-semibold px-2.5 py-1 rounded-full capitalize
            ${TYPE_COLORS[event.event_type] || TYPE_COLORS.workshop}`}>
            {event.event_type}
          </span>
          {isPast && (
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-900/70 text-slate-300">
              Ended
            </span>
          )}
          {isRegistered && !isPast && (
            <span className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full
                             bg-emerald-500/90 text-white">
              <Check className="w-3 h-3" /> Registered
            </span>
          )}
        </div>

        {/* Manage buttons — top right */}
        {canManage && (
          <div className="absolute top-3 right-3 flex gap-1.5">
            <button onClick={e => { e.stopPropagation(); onEdit(); }}
              className="w-8 h-8 bg-white/90 hover:bg-white rounded-lg flex items-center justify-center
                         shadow transition">
              <Edit3 className="w-3.5 h-3.5 text-slate-700" />
            </button>
            <button onClick={e => { e.stopPropagation(); onDelete(); }}
              className="w-8 h-8 bg-white/90 hover:bg-red-100 rounded-lg flex items-center justify-center
                         shadow transition">
              <Trash2 className="w-3.5 h-3.5 text-red-600" />
            </button>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="p-5 flex flex-col flex-1">
        <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1.5 leading-snug line-clamp-2">
          {event.title}
        </h3>
        <p className="text-sm text-slate-500 dark:text-slate-400 line-clamp-2 mb-4 leading-relaxed flex-1">
          {event.description}
        </p>

        {/* Meta */}
        <div className="space-y-1.5 mb-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 flex-shrink-0 text-primary-500" />
            <span>{date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 flex-shrink-0 text-primary-500" />
            <span>
              {date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              {' '}·{' '}{event.duration_minutes} min
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="w-3.5 h-3.5 flex-shrink-0 text-primary-500" />
            <span>
              {event.registered_count !== undefined
                ? `${event.registered_count} / ${event.max_participants} registered`
                : `Max ${event.max_participants}`}
            </span>
          </div>
        </div>

        {/* Organizer */}
        {event.organizer && (
          <div className="flex items-center gap-2 mb-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="w-7 h-7 rounded-full bg-primary-600 flex items-center justify-center
                            text-white text-xs font-bold flex-shrink-0">
              {event.organizer.full_name?.charAt(0) ?? '?'}
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Hosted by <span className="font-semibold text-slate-700 dark:text-slate-300">
                {event.organizer.full_name}
              </span>
            </span>
          </div>
        )}

        {/* Tags */}
        {event.tags?.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            {event.tags.map((tag, i) => (
              <span key={i}
                className="text-xs bg-primary-50 dark:bg-primary-900/30 text-primary-700
                           dark:text-primary-300 px-2 py-0.5 rounded-full border
                           border-primary-100 dark:border-primary-800">
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* Actions */}
        {!isPast && (
          isRegistered ? (
            <div className="flex gap-2">
              {event.meeting_link && (
                <a href={event.meeting_link} target="_blank" rel="noopener noreferrer"
                  className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-primary-600
                             hover:bg-primary-700 text-white text-sm font-semibold rounded-xl transition">
                  <ExternalLink className="w-4 h-4" /> Join Meeting
                </a>
              )}
              <button onClick={onUnregister}
                className="flex items-center justify-center gap-1.5 px-3 py-2.5 bg-red-50 dark:bg-red-900/20
                           text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800
                           text-sm font-semibold rounded-xl hover:bg-red-100 transition">
                <X className="w-4 h-4" /> Unregister
              </button>
            </div>
          ) : (
            <button onClick={onRegister}
              className="w-full py-2.5 bg-primary-600 hover:bg-primary-700 text-white text-sm
                         font-semibold rounded-xl transition flex items-center justify-center gap-2">
              <Check className="w-4 h-4" /> Register Now
            </button>
          )
        )}
      </div>
    </div>
  );
}

// ─── Main Events component ──────────────────────────────────────────────────────

export default function Events() {
  const { profile } = useAuth();

  const [events,          setEvents]          = useState<Event[]>([]);
  const [registrations,   setRegistrations]   = useState<Set<string>>(new Set());
  const [loading,         setLoading]         = useState(true);
  const [showForm,        setShowForm]        = useState(false);
  const [editingEvent,    setEditingEvent]    = useState<Event | null>(null);
  const [deletingEvent,   setDeletingEvent]   = useState<Event | null>(null);
  const [filterType,      setFilterType]      = useState('');
  const [showPast,        setShowPast]        = useState(false);
  const [registering,     setRegistering]     = useState<string | null>(null);

  const canCreate = profile?.role === 'alumni' || profile?.role === 'admin';

  useEffect(() => {
    loadEvents();
    if (profile?.id) loadRegistrations();
  }, [profile?.id, showPast]);

  const loadEvents = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('events')
        .select('*')
        .eq('is_published', true)
        .order('scheduled_at', { ascending: true });

      if (!showPast) {
        query = query.gte('scheduled_at', new Date().toISOString());
      }

      const { data: eventsData, error } = await query;
      if (error) throw error;
      if (!eventsData?.length) { setEvents([]); setLoading(false); return; }

      // Batch-load organizers
      const orgIds = [...new Set(eventsData.map((e: any) => e.organizer_id).filter(Boolean))];
      const { data: profiles } = orgIds.length
        ? await supabase.from('profiles').select('id, full_name, avatar_url').in('id', orgIds)
        : { data: [] };
      const profileMap = new Map((profiles || []).map((p: any) => [p.id, p]));

      // Batch-load registration counts
      const { data: regCounts } = await supabase
        .from('event_registrations')
        .select('event_id')
        .in('event_id', eventsData.map((e: any) => e.id))
        .eq('status', 'registered');
      const countMap = new Map<string, number>();
      (regCounts || []).forEach((r: any) => {
        countMap.set(r.event_id, (countMap.get(r.event_id) || 0) + 1);
      });

      setEvents(eventsData.map((e: any) => ({
        ...e,
        organizer: e.organizer_id ? (profileMap.get(e.organizer_id) ?? { id: e.organizer_id, full_name: 'Unknown' }) : null,
        registered_count: countMap.get(e.id) || 0,
      })));
    } catch (err) {
      console.error('Events load error:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadRegistrations = async () => {
    const { data } = await supabase
      .from('event_registrations')
      .select('event_id')
      .eq('user_id', profile!.id)
      .eq('status', 'registered');
    setRegistrations(new Set((data || []).map((r: any) => r.event_id)));
  };

  const register = async (eventId: string) => {
    if (!profile || registering) return;
    setRegistering(eventId);
    await supabase.from('event_registrations').insert({
      event_id: eventId,
      user_id:  profile.id,
      status:   'registered',
    });
    setRegistrations(prev => new Set([...prev, eventId]));
    setEvents(prev => prev.map(e =>
      e.id === eventId ? { ...e, registered_count: (e.registered_count || 0) + 1 } : e
    ));
    setRegistering(null);
  };

  const unregister = async (eventId: string) => {
    if (!profile) return;
    await supabase.from('event_registrations')
      .delete().eq('event_id', eventId).eq('user_id', profile.id);
    setRegistrations(prev => { const s = new Set(prev); s.delete(eventId); return s; });
    setEvents(prev => prev.map(e =>
      e.id === eventId ? { ...e, registered_count: Math.max(0, (e.registered_count || 0) - 1) } : e
    ));
  };

  const saveEvent = async (formData: EventFormState) => {
    const tags = formData.tags.split(',').map(t => t.trim()).filter(Boolean);
    const payload = {
      title:            formData.title.trim(),
      description:      formData.description.trim(),
      event_type:       formData.event_type,
      scheduled_at:     formData.scheduled_at,
      duration_minutes: formData.duration_minutes,
      meeting_link:     formData.meeting_link.trim(),
      max_participants: formData.max_participants,
      tags,
      image_url:        formData.image_url || null,
      is_published:     true,
    };

    if (editingEvent) {
      const { error } = await supabase.from('events').update(payload).eq('id', editingEvent.id);
      if (error) { console.error(error); return; }
    } else {
      const { error } = await supabase.from('events').insert({ ...payload, organizer_id: profile!.id });
      if (error) { console.error(error); return; }
    }

    setShowForm(false);
    setEditingEvent(null);
    await loadEvents();
  };

  const deleteEvent = async (event: Event) => {
    // Delete image from storage if present
    if (event.image_url) {
      const filename = event.image_url.split('/').pop();
      if (filename) await supabase.storage.from('event-images').remove([filename]);
    }
    await supabase.from('event_registrations').delete().eq('event_id', event.id);
    await supabase.from('events').delete().eq('id', event.id);
    setDeletingEvent(null);
    setEvents(prev => prev.filter(e => e.id !== event.id));
  };

  const openEdit = (event: Event) => {
    setEditingEvent(event);
    setShowForm(true);
  };

  const openCreate = () => {
    setEditingEvent(null);
    setShowForm(true);
  };

  const filtered = events.filter(e =>
    !filterType || e.event_type === filterType
  );

  const eventTypes = [...new Set(events.map(e => e.event_type))];

  return (
    <div className="space-y-6">

      {/* ── Header ── */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200
                      dark:border-slate-700 p-5">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
              {showPast ? 'All Events' : 'Upcoming Events'}
            </h3>
            <p className="text-slate-500 dark:text-slate-400 text-sm mt-0.5">
              Join workshops and webinars hosted by alumni
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={loadEvents}
              className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition">
              <RefreshCw className="w-4 h-4 text-slate-400" />
            </button>
            {canCreate && (
              <button onClick={openCreate}
                className="flex items-center gap-2 px-4 py-2.5 bg-primary-600 hover:bg-primary-700
                           text-white text-sm font-semibold rounded-xl transition">
                <Plus className="w-4 h-4" /> Create Event
              </button>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setFilterType('')}
            className={`px-3 py-1.5 text-sm font-medium rounded-xl border transition
              ${!filterType
                ? 'bg-primary-600 text-white border-primary-600'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-primary-300'
              }`}>
            All
          </button>
          {eventTypes.map(type => (
            <button key={type} onClick={() => setFilterType(filterType === type ? '' : type)}
              className={`px-3 py-1.5 text-sm font-medium rounded-xl border transition capitalize
                ${filterType === type
                  ? 'bg-primary-600 text-white border-primary-600'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-primary-300'
                }`}>
              {type}
            </button>
          ))}
          <button onClick={() => setShowPast(v => !v)}
            className={`ml-auto px-3 py-1.5 text-sm font-medium rounded-xl border transition flex items-center gap-1.5
              ${showPast
                ? 'bg-slate-600 text-white border-slate-600'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-400'
              }`}>
            <Eye className="w-3.5 h-3.5" />
            {showPast ? 'Hide Past' : 'Show Past'}
          </button>
        </div>
      </div>

      {/* ── Grid ── */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="w-10 h-10 text-primary-600 animate-spin mb-4" />
          <p className="text-slate-500 text-sm">Loading events…</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16">
          <Calendar className="w-14 h-14 text-slate-300 dark:text-slate-600 mx-auto mb-4" />
          <p className="text-slate-500 font-medium">No events found</p>
          <p className="text-slate-400 text-sm mt-1">
            {canCreate ? 'Create the first one!' : 'Check back later.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map(event => (
            <EventCard
              key={event.id}
              event={event}
              isRegistered={registrations.has(event.id)}
              canManage={
                event.organizer_id === profile?.id || profile?.role === 'admin'
              }
              onRegister={() => register(event.id)}
              onUnregister={() => unregister(event.id)}
              onEdit={() => openEdit(event)}
              onDelete={() => setDeletingEvent(event)}
            />
          ))}
        </div>
      )}

      {/* ── Create / Edit modal ── */}
      {showForm && (
        <EventFormModal
          initial={
            editingEvent
              ? {
                  id:               editingEvent.id,
                  title:            editingEvent.title,
                  description:      editingEvent.description,
                  event_type:       editingEvent.event_type,
                  scheduled_at:     editingEvent.scheduled_at,
                  duration_minutes: editingEvent.duration_minutes,
                  meeting_link:     editingEvent.meeting_link,
                  max_participants: editingEvent.max_participants,
                  tags:             editingEvent.tags,
                  image_url:        editingEvent.image_url || '',
                }
              : undefined
          }
          onSave={saveEvent}
          onClose={() => { setShowForm(false); setEditingEvent(null); }}
        />
      )}

      {/* ── Confirm delete ── */}
      {deletingEvent && (
        <ConfirmDelete
          title={deletingEvent.title}
          onConfirm={() => deleteEvent(deletingEvent)}
          onCancel={() => setDeletingEvent(null)}
        />
      )}
    </div>
  );
}