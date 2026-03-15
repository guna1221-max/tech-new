import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import {
  Mic, MicOff, Video, VideoOff, Phone, Monitor, MonitorOff,
  MessageCircle, X, Send, Shield, Bot, AlertTriangle,
  CheckCircle, Maximize2, Minimize2, Users, Clock,
  Volume2, VolumeX, Settings, Star,
} from 'lucide-react';

interface Participant {
  id: string;
  name: string;
  role: 'student' | 'alumni' | 'mentor';
  stream?: MediaStream;
  isOnline?: boolean;
}

interface CallMessage {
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
}

interface VideoCallProps {
  participant: {
    id: string;
    name: string;
    role?: string;
  };
  roomId?: string;
  onClose: () => void;
  onEnd: (duration: number) => void;
}

// ── AI Call Monitor ───────────────────────────────────────────────────────────

async function analyzeCallContext(messages: CallMessage[], duration: number): Promise<AIInsight> {
  const recent = messages.slice(-5).map(m => `${m.sender}: ${m.content}`).join('\n');
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 150,
        messages: [{
          role: 'user',
          content: `You are an AI assistant monitoring a mentorship video call.
Call duration: ${Math.floor(duration / 60)} minutes.
Recent chat messages: ${recent || '(no messages yet)'}

Provide a short, helpful insight (1-2 sentences) for the student. 
Be encouraging and constructive. Focus on making the most of mentorship time.
Type should be "tip" for suggestions, "summary" for summaries, "warning" only if genuinely needed.

Return ONLY JSON: {"type": "tip", "content": "Your insight here"}`
        }],
      }),
    });
    const data = await res.json();
    const text = (data.content as any[])?.map((b: any) => b.text || '').join('') || '';
    const clean = text.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(clean);
    return { ...parsed, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) };
  } catch {
    return {
      type: 'tip',
      content: 'Great session! Remember to take notes and follow up with action items.',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
  }
}

async function moderateMessage(content: string): Promise<{ safe: boolean; flag?: string }> {
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 80,
        messages: [{
          role: 'user',
          content: `Is this message appropriate for a student-mentor educational platform? Message: "${content}"
Return ONLY JSON: {"safe": true} or {"safe": false, "flag": "brief reason"}`
        }],
      }),
    });
    const data = await res.json();
    const text = (data.content as any[])?.map((b: any) => b.text || '').join('') || '';
    return JSON.parse(text.replace(/```json|```/g, '').trim());
  } catch { return { safe: true }; }
}

// ─────────────────────────────────────────────────────────────────────────────

export default function VideoCall({ participant, roomId, onClose, onEnd }: VideoCallProps) {
  const { profile } = useAuth();

  // Media state
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);

  // Call state
  const [duration, setDuration] = useState(0);
  const [callStatus, setCallStatus] = useState<'connecting' | 'connected' | 'ended'>('connecting');

  // Chat sidebar
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<CallMessage[]>([]);

  // AI
  const [aiInsights, setAiInsights] = useState<AIInsight[]>([]);
  const [aiLoading, setAiLoading] = useState(false);

  // Rating
  const [showRating, setShowRating] = useState(false);
  const [rating, setRating] = useState(0);
  const [ratingComment, setRatingComment] = useState('');

  // Refs
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const fmt = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  // ── Init local media ──────────────────────────────────────────────────────
  useEffect(() => {
    initMedia();
    return () => cleanup();
  }, []);

  // ── Timer ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (callStatus !== 'connected') return;
    const t = setInterval(() => setDuration(d => d + 1), 1000);
    return () => clearInterval(t);
  }, [callStatus]);

  // ── AI insights every 3 min ───────────────────────────────────────────────
  useEffect(() => {
    if (callStatus !== 'connected') return;
    if (duration > 0 && duration % 180 === 0) {
      fetchAIInsight();
    }
  }, [duration, callStatus]);

  // ── Auto-scroll chat ──────────────────────────────────────────────────────
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const initMedia = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720 },
        audio: true,
      });
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      // Simulate connection after 2s
      setTimeout(() => setCallStatus('connected'), 2000);
      initWebRTC(stream);
    } catch (err) {
      console.warn('Media access denied, using mock mode:', err);
      setTimeout(() => setCallStatus('connected'), 2000);
    }
  };

  const initWebRTC = (stream: MediaStream) => {
    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
      ],
    });

    stream.getTracks().forEach(track => pc.addTrack(track, stream));

    pc.ontrack = (event) => {
      if (remoteVideoRef.current && event.streams[0]) {
        remoteVideoRef.current.srcObject = event.streams[0];
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        // In production: send candidate to signaling server
        // supabase.from('signaling').insert({ room: roomId, candidate: event.candidate })
      }
    };

    peerConnectionRef.current = pc;
  };

  const toggleMic = () => {
    localStreamRef.current?.getAudioTracks().forEach(t => {
      t.enabled = !micOn;
    });
    setMicOn(v => !v);
  };

  const toggleCam = () => {
    localStreamRef.current?.getVideoTracks().forEach(t => {
      t.enabled = !camOn;
    });
    setCamOn(v => !v);
  };

  const toggleScreenShare = async () => {
    if (screenSharing) {
      screenStreamRef.current?.getTracks().forEach(t => t.stop());
      screenStreamRef.current = null;
      // Revert to camera
      if (localStreamRef.current && localVideoRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
      setScreenSharing(false);
    } else {
      try {
        const screenStream = await (navigator.mediaDevices as any).getDisplayMedia({
          video: { cursor: 'always' },
          audio: true,
        });
        screenStreamRef.current = screenStream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = screenStream;
        }
        // Replace track in WebRTC
        const videoTrack = screenStream.getVideoTracks()[0];
        const sender = peerConnectionRef.current?.getSenders().find(s => s.track?.kind === 'video');
        sender?.replaceTrack(videoTrack);

        videoTrack.onended = () => setScreenSharing(false);
        setScreenSharing(true);
      } catch (err) {
        console.warn('Screen share denied:', err);
      }
    }
  };

  const sendChatMessage = async () => {
    if (!chatInput.trim()) return;
    const content = chatInput.trim();
    setChatInput('');

    const moderation = await moderateMessage(content);
    const msg: CallMessage = {
      id: Date.now().toString(),
      sender: profile?.full_name || 'You',
      content,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      aiFlag: moderation.safe ? undefined : moderation.flag,
    };
    setMessages(prev => [...prev, msg]);
  };

  const fetchAIInsight = async () => {
    setAiLoading(true);
    const insight = await analyzeCallContext(messages, duration);
    setAiInsights(prev => [...prev.slice(-2), insight]);
    setAiLoading(false);
  };

  const handleEndCall = () => {
    setCallStatus('ended');
    setShowRating(true);
  };

  const submitRating = () => {
    console.log('Rating submitted:', { rating, ratingComment, duration });
    cleanup();
    onEnd(duration);
    onClose();
  };

  const cleanup = () => {
    localStreamRef.current?.getTracks().forEach(t => t.stop());
    screenStreamRef.current?.getTracks().forEach(t => t.stop());
    peerConnectionRef.current?.close();
  };

  const toggleFullscreen = () => {
    if (!fullscreen) {
      containerRef.current?.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
    setFullscreen(v => !v);
  };

  // ── Rating overlay ────────────────────────────────────────────────────────
  if (showRating) {
    return (
      <div className="fixed inset-0 bg-slate-950/95 z-[60] flex items-center justify-center p-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-md p-6
                        border border-slate-200 dark:border-slate-700">
          <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-1 text-center">
            Session Complete 🎉
          </h3>
          <p className="text-slate-500 text-sm text-center mb-5">
            {fmt(duration)} with {participant.name}
          </p>
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3 text-center">
            How was your session?
          </p>
          <div className="flex justify-center gap-2 mb-4">
            {[1, 2, 3, 4, 5].map(v => (
              <button key={v} onClick={() => setRating(v)}>
                <Star className={`w-8 h-8 transition ${v <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
              </button>
            ))}
          </div>
          {aiInsights.length > 0 && (
            <div className="bg-primary-50 dark:bg-primary-900/20 rounded-xl p-3 mb-4 border
                            border-primary-100 dark:border-primary-800">
              <p className="text-xs font-semibold text-primary-700 dark:text-primary-400 mb-1 flex items-center gap-1">
                <Bot className="w-3 h-3" /> AI Session Summary
              </p>
              <p className="text-xs text-primary-700 dark:text-primary-300">
                {aiInsights[aiInsights.length - 1]?.content}
              </p>
            </div>
          )}
          <textarea
            value={ratingComment}
            onChange={e => setRatingComment(e.target.value)}
            placeholder="Share your experience (optional)…"
            rows={3}
            className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700
                       bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-900 dark:text-white
                       placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
          />
          <button
            onClick={submitRating}
            disabled={rating === 0}
            className="mt-4 w-full py-3 bg-primary-600 hover:bg-primary-700 disabled:opacity-40
                       text-white font-semibold rounded-xl transition"
          >
            Submit & Close
          </button>
        </div>
      </div>
    );
  }

  // ── Main call UI ──────────────────────────────────────────────────────────
  return (
    <div ref={containerRef} className="fixed inset-0 bg-slate-950 z-50 flex flex-col select-none">

      {/* ── Top bar ── */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-slate-800 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-primary-600 flex items-center justify-center
                          text-white text-sm font-bold">
            {participant.name?.charAt(0)}
          </div>
          <div>
            <p className="text-white text-sm font-semibold">{participant.name}</p>
            <p className="text-slate-400 text-xs capitalize">{participant.role || 'mentor'}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {callStatus === 'connected' && (
            <div className="flex items-center gap-1.5 bg-red-500/20 text-red-400 px-3 py-1
                            rounded-full text-xs font-mono border border-red-500/30">
              <span className="w-1.5 h-1.5 bg-red-400 rounded-full animate-pulse" />
              {fmt(duration)}
            </div>
          )}
          {callStatus === 'connecting' && (
            <div className="text-slate-400 text-xs animate-pulse">Connecting…</div>
          )}
          <div className="flex items-center gap-1.5 bg-emerald-500/20 text-emerald-400 px-2.5 py-1
                          rounded-full text-xs border border-emerald-500/30">
            <Shield className="w-3 h-3" />
            AI Monitored
          </div>
          <button
            onClick={toggleFullscreen}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
          >
            {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* ── Video area ── */}
      <div className="flex-1 flex min-h-0">
        <div className="flex-1 relative bg-slate-950 flex items-center justify-center p-4">

          {/* Remote video */}
          <div className="w-full max-w-4xl aspect-video bg-slate-900 rounded-2xl border border-slate-800
                          relative overflow-hidden shadow-2xl">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover"
            />
            {callStatus === 'connecting' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900">
                <div className="w-20 h-20 rounded-full bg-primary-600/20 border-2 border-primary-500/30
                                flex items-center justify-center mb-4 animate-pulse">
                  <span className="text-4xl text-primary-400 font-bold">
                    {participant.name?.charAt(0)}
                  </span>
                </div>
                <p className="text-slate-400 text-sm">Connecting to {participant.name}…</p>
                <div className="flex gap-1 mt-3">
                  {[0, 1, 2].map(i => (
                    <span key={i} className="w-2 h-2 bg-primary-500 rounded-full animate-bounce"
                          style={{ animationDelay: `${i * 0.15}s` }} />
                  ))}
                </div>
              </div>
            )}
            {callStatus === 'connected' && (
              <div className="absolute top-3 left-3 bg-black/50 backdrop-blur-sm text-white text-xs
                              px-2.5 py-1 rounded-full">
                {participant.name}
              </div>
            )}
            {screenSharing && (
              <div className="absolute top-3 right-3 bg-blue-500/80 text-white text-xs px-2.5 py-1
                              rounded-full flex items-center gap-1">
                <Monitor className="w-3 h-3" />
                Screen sharing
              </div>
            )}
          </div>

          {/* Local video (PiP) */}
          <div className="absolute bottom-6 right-6 w-44 aspect-video bg-slate-800 rounded-xl
                          border border-slate-700 overflow-hidden shadow-xl">
            {camOn ? (
              <video ref={localVideoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-slate-800">
                <VideoOff className="w-6 h-6 text-slate-500" />
              </div>
            )}
            <div className="absolute bottom-1 left-2 text-white text-xs opacity-70">You</div>
          </div>

          {/* AI Insight floating card */}
          {aiInsights.length > 0 && (
            <div className="absolute top-4 left-4 max-w-xs">
              <div className="bg-black/70 backdrop-blur-sm rounded-xl border border-primary-500/30 p-3">
                <div className="flex items-center gap-1.5 mb-1.5">
                  <Bot className="w-3.5 h-3.5 text-primary-400" />
                  <span className="text-xs text-primary-400 font-semibold">AI Insight</span>
                  <span className="text-xs text-slate-500 ml-auto">
                    {aiInsights[aiInsights.length - 1]?.time}
                  </span>
                </div>
                <p className="text-xs text-white/90 leading-relaxed">
                  {aiInsights[aiInsights.length - 1]?.content}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* ── Chat sidebar ── */}
        {showChat && (
          <div className="w-72 border-l border-slate-800 flex flex-col bg-slate-950 flex-shrink-0">
            <div className="px-4 py-3 border-b border-slate-800">
              <p className="text-white text-sm font-semibold">In-call Chat</p>
              <p className="text-slate-500 text-xs flex items-center gap-1 mt-0.5">
                <Shield className="w-3 h-3 text-primary-500" />
                AI moderated
              </p>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-0">
              {messages.length === 0 && (
                <p className="text-slate-600 text-xs text-center py-6">
                  Chat is visible to all participants
                </p>
              )}
              {messages.map(msg => (
                <div key={msg.id} className="text-sm">
                  <div className="flex items-baseline gap-1.5 mb-0.5">
                    <span className="text-primary-400 text-xs font-semibold">{msg.sender}</span>
                    <span className="text-slate-600 text-xs">{msg.time}</span>
                  </div>
                  <p className={`text-sm rounded-xl px-3 py-2 ${
                    msg.sender === (profile?.full_name || 'You')
                      ? 'bg-primary-600 text-white'
                      : 'bg-slate-800 text-slate-200'
                  }`}>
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
                onKeyDown={e => e.key === 'Enter' && sendChatMessage()}
                placeholder="Message…"
                className="flex-1 px-3 py-2 text-sm bg-slate-800 border border-slate-700 rounded-xl
                           text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
              <button
                onClick={sendChatMessage}
                disabled={!chatInput.trim()}
                className="w-9 h-9 bg-primary-600 hover:bg-primary-700 disabled:opacity-40
                           text-white rounded-xl flex items-center justify-center transition"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Control bar ── */}
      <div className="flex items-center justify-center gap-3 py-5 border-t border-slate-800 flex-shrink-0 bg-slate-950/80 backdrop-blur-sm">
        {/* Mic */}
        <button
          onClick={toggleMic}
          className={`flex flex-col items-center gap-1 group`}
        >
          <div className={`w-12 h-12 rounded-full flex items-center justify-center transition
            ${micOn ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-red-600 hover:bg-red-700 text-white'}`}>
            {micOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
          </div>
          <span className="text-xs text-slate-500">{micOn ? 'Mute' : 'Unmute'}</span>
        </button>

        {/* Camera */}
        <button onClick={toggleCam} className="flex flex-col items-center gap-1">
          <div className={`w-12 h-12 rounded-full flex items-center justify-center transition
            ${camOn ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-red-600 hover:bg-red-700 text-white'}`}>
            {camOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
          </div>
          <span className="text-xs text-slate-500">{camOn ? 'Stop Video' : 'Start Video'}</span>
        </button>

        {/* Screen share */}
        <button onClick={toggleScreenShare} className="flex flex-col items-center gap-1">
          <div className={`w-12 h-12 rounded-full flex items-center justify-center transition
            ${screenSharing ? 'bg-blue-600 hover:bg-blue-700 text-white' : 'bg-slate-800 hover:bg-slate-700 text-white'}`}>
            {screenSharing ? <MonitorOff className="w-5 h-5" /> : <Monitor className="w-5 h-5" />}
          </div>
          <span className="text-xs text-slate-500">{screenSharing ? 'Stop Share' : 'Share Screen'}</span>
        </button>

        {/* Speaker */}
        <button onClick={() => setSpeakerOn(v => !v)} className="flex flex-col items-center gap-1">
          <div className={`w-12 h-12 rounded-full flex items-center justify-center transition
            ${speakerOn ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-red-600 text-white'}`}>
            {speakerOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </div>
          <span className="text-xs text-slate-500">Audio</span>
        </button>

        {/* AI Insight */}
        <button
          onClick={fetchAIInsight}
          className="flex flex-col items-center gap-1"
        >
          <div className={`w-12 h-12 rounded-full flex items-center justify-center transition
            bg-primary-700 hover:bg-primary-600 text-white ${aiLoading ? 'animate-pulse' : ''}`}>
            <Bot className="w-5 h-5" />
          </div>
          <span className="text-xs text-slate-500">AI Tip</span>
        </button>

        {/* Chat toggle */}
        <button onClick={() => setShowChat(v => !v)} className="flex flex-col items-center gap-1">
          <div className={`w-12 h-12 rounded-full flex items-center justify-center transition relative
            ${showChat ? 'bg-primary-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-white'}`}>
            <MessageCircle className="w-5 h-5" />
            {messages.length > 0 && !showChat && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full text-white
                               text-xs flex items-center justify-center font-bold">
                {messages.length}
              </span>
            )}
          </div>
          <span className="text-xs text-slate-500">Chat</span>
        </button>

        {/* End call */}
        <button onClick={handleEndCall} className="flex flex-col items-center gap-1 ml-4">
          <div className="w-14 h-14 rounded-full bg-red-600 hover:bg-red-700 flex items-center
                          justify-center text-white transition shadow-lg shadow-red-900/40">
            <Phone className="w-6 h-6 rotate-[135deg]" />
          </div>
          <span className="text-xs text-red-500">End Call</span>
        </button>
      </div>
    </div>
  );
}
