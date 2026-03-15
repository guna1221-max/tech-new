import { useState, useEffect } from 'react';
import { Video, Calendar, Star } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

export default function MentorshipRequests() {
  const { profile } = useAuth();
  const [requests, setRequests] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [showRatingModal, setShowRatingModal] = useState<string | null>(null);
  const [rating, setRating] = useState({
    knowledge: 5,
    clarity: 5,
    helpfulness: 5,
    feedback: '',
  });

  useEffect(() => {
    loadRequests();
    loadSessions();
  }, [profile]);

  const loadRequests = async () => {
    if (!profile) return;

    const { data, error } = await supabase
      .from('mentorship_requests')
      .select(`
        *,
        alumni:alumni_id (id, full_name, avatar_url),
        student:student_id (id, full_name, avatar_url)
      `)
      .eq('student_id', profile.id)
      .order('created_at', { ascending: false });

    if (!error && data) {
      setRequests(data);
    }
  };

  const loadSessions = async () => {
    if (!profile) return;

    const { data, error } = await supabase
      .from('mentorship_sessions')
      .select(`
        *,
        alumni:alumni_id (id, full_name, avatar_url),
        student:student_id (id, full_name, avatar_url)
      `)
      .eq('student_id', profile.id)
      .order('scheduled_at', { ascending: false });

    if (!error && data) {
      setSessions(data);
    }
  };

  const submitRating = async (sessionId: string, alumniId: string) => {
    const overallRating = (rating.knowledge + rating.clarity + rating.helpfulness) / 3;

    const { error } = await supabase
      .from('mentor_ratings')
      .insert({
        session_id: sessionId,
        student_id: profile?.id,
        alumni_id: alumniId,
        knowledge_rating: rating.knowledge,
        clarity_rating: rating.clarity,
        helpfulness_rating: rating.helpfulness,
        overall_rating: overallRating,
        feedback: rating.feedback,
      });

    if (!error) {
      setShowRatingModal(null);
      setRating({ knowledge: 5, clarity: 5, helpfulness: 5, feedback: '' });
      alert('Rating submitted successfully!');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl shadow-md p-6">
        <h3 className="text-xl font-bold text-gray-900 mb-4">Mentorship Requests</h3>
        <div className="space-y-4">
          {requests.length === 0 ? (
            <p className="text-gray-500 text-center py-8">No mentorship requests yet</p>
          ) : (
            requests.map((request) => (
              <div key={request.id} className="p-4 border border-gray-200 rounded-lg">
                <div className="flex items-center gap-4 mb-3">
                  <div className="w-12 h-12 rounded-full bg-green-600 flex items-center justify-center text-white font-semibold">
                    {request.alumni.full_name.charAt(0)}
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-gray-900">{request.alumni.full_name}</p>
                    <p className="text-sm text-gray-600">{request.topic}</p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-sm font-semibold ${
                    request.status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                    request.status === 'accepted' ? 'bg-green-100 text-green-700' :
                    request.status === 'rejected' ? 'bg-red-100 text-red-700' :
                    'bg-gray-100 text-gray-700'
                  }`}>
                    {request.status}
                  </span>
                </div>
                {request.message && (
                  <p className="text-gray-600 text-sm mb-2">{request.message}</p>
                )}
                <p className="text-xs text-gray-500">
                  Requested {new Date(request.created_at).toLocaleDateString()}
                </p>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-md p-6">
        <h3 className="text-xl font-bold text-gray-900 mb-4">Mentorship Sessions</h3>
        <div className="space-y-4">
          {sessions.length === 0 ? (
            <p className="text-gray-500 text-center py-8">No sessions scheduled yet</p>
          ) : (
            sessions.map((session) => {
              const sessionDate = session.scheduled_at ? new Date(session.scheduled_at) : null;
              const isPast = sessionDate && sessionDate < new Date();

              return (
                <div key={session.id} className="p-4 border border-gray-200 rounded-lg">
                  <div className="flex items-center gap-4 mb-3">
                    <div className="w-12 h-12 rounded-full bg-green-600 flex items-center justify-center text-white font-semibold">
                      {session.alumni.full_name.charAt(0)}
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold text-gray-900">{session.alumni.full_name}</p>
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Video className="w-4 h-4" />
                        <span>{session.session_type}</span>
                        {sessionDate && (
                          <>
                            <span>•</span>
                            <Calendar className="w-4 h-4" />
                            <span>{sessionDate.toLocaleDateString()} at {sessionDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-sm font-semibold ${
                      session.status === 'scheduled' ? 'bg-blue-100 text-blue-700' :
                      session.status === 'completed' ? 'bg-green-100 text-green-700' :
                      'bg-red-100 text-red-700'
                    }`}>
                      {session.status}
                    </span>
                  </div>

                  {session.ai_summary && (
                    <div className="mt-3 p-3 bg-blue-50 rounded-lg">
                      <p className="text-sm font-medium text-blue-900 mb-1">AI Summary:</p>
                      <p className="text-sm text-blue-800">{session.ai_summary}</p>
                    </div>
                  )}

                  {session.notes && (
                    <div className="mt-3 p-3 bg-gray-50 rounded-lg">
                      <p className="text-sm text-gray-700">{session.notes}</p>
                    </div>
                  )}

                  <div className="mt-3 flex gap-2">
                    {session.meeting_link && session.status === 'scheduled' && (
                      <a
                        href={session.meeting_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition text-sm font-semibold"
                      >
                        Join Meeting
                      </a>
                    )}
                    {isPast && session.status === 'completed' && (
                      <button
                        onClick={() => setShowRatingModal(session.id)}
                        className="px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition text-sm font-semibold flex items-center gap-2"
                      >
                        <Star className="w-4 h-4" />
                        Rate Session
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {showRatingModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl p-6 max-w-md w-full">
            <h3 className="text-xl font-bold text-gray-900 mb-4">Rate Mentorship Session</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Knowledge (1-5): {rating.knowledge}
                </label>
                <input
                  type="range"
                  min="1"
                  max="5"
                  value={rating.knowledge}
                  onChange={(e) => setRating({ ...rating, knowledge: parseInt(e.target.value) })}
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Clarity (1-5): {rating.clarity}
                </label>
                <input
                  type="range"
                  min="1"
                  max="5"
                  value={rating.clarity}
                  onChange={(e) => setRating({ ...rating, clarity: parseInt(e.target.value) })}
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Helpfulness (1-5): {rating.helpfulness}
                </label>
                <input
                  type="range"
                  min="1"
                  max="5"
                  value={rating.helpfulness}
                  onChange={(e) => setRating({ ...rating, helpfulness: parseInt(e.target.value) })}
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Feedback</label>
                <textarea
                  value={rating.feedback}
                  onChange={(e) => setRating({ ...rating, feedback: e.target.value })}
                  rows={4}
                  placeholder="Share your experience..."
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    const session = sessions.find(s => s.id === showRatingModal);
                    if (session) {
                      submitRating(session.id, session.alumni_id);
                    }
                  }}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
                >
                  Submit Rating
                </button>
                <button
                  onClick={() => setShowRatingModal(null)}
                  className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
