import { useState, useEffect } from 'react';
import { CheckCircle, XCircle, Calendar } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

export default function MentorshipManagement() {
  const { profile } = useAuth();
  const [requests, setRequests] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [showScheduleModal, setShowScheduleModal] = useState<string | null>(null);
  const [scheduleData, setScheduleData] = useState({
    scheduled_at: '',
    duration_minutes: 30,
    meeting_link: '',
    session_type: 'chat',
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
        student:student_id (id, full_name, avatar_url, email)
      `)
      .eq('alumni_id', profile.id)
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
        student:student_id (id, full_name, avatar_url, email)
      `)
      .eq('alumni_id', profile.id)
      .order('scheduled_at', { ascending: false });

    if (!error && data) {
      setSessions(data);
    }
  };

  const handleRequest = async (requestId: string, status: 'accepted' | 'rejected') => {
    const { error } = await supabase
      .from('mentorship_requests')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', requestId);

    if (!error && status === 'accepted') {
      // Create a chat conversation between alumni and student
      const request = requests.find(r => r.id === requestId);
      if (request) {
        await supabase
          .from('chat_conversations')
          .insert({
            participant_1: request.alumni_id,
            participant_2: request.student_id,
          });
      }
    }

    if (!error) {
      loadRequests();
    }
  };

  const scheduleSession = async (requestId: string) => {
    const request = requests.find(r => r.id === requestId);
    if (!request) return;

    const { error } = await supabase
      .from('mentorship_sessions')
      .insert({
        request_id: requestId,
        student_id: request.student_id,
        alumni_id: request.alumni_id,
        scheduled_at: scheduleData.scheduled_at,
        duration_minutes: scheduleData.duration_minutes,
        meeting_link: scheduleData.meeting_link,
        session_type: scheduleData.session_type,
        status: 'scheduled',
      });

    if (!error) {
      // Update request status to completed since session is scheduled
      await supabase
        .from('mentorship_requests')
        .update({ status: 'completed', updated_at: new Date().toISOString() })
        .eq('id', requestId);

      setShowScheduleModal(null);
      setScheduleData({
        scheduled_at: '',
        duration_minutes: 30,
        meeting_link: '',
        session_type: 'chat',
      });
      loadRequests();
      loadSessions();
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl shadow-md p-6">
        <h3 className="text-xl font-bold text-gray-900 mb-4">Pending Requests</h3>
        <div className="space-y-4">
          {requests.filter(r => r.status === 'pending').length === 0 ? (
            <p className="text-gray-500 text-center py-8">No pending requests</p>
          ) : (
            requests.filter(r => r.status === 'pending').map((request) => (
              <div key={request.id} className="p-4 border border-gray-200 rounded-lg">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-blue-600 flex items-center justify-center text-white font-semibold">
                      {request.student.full_name.charAt(0)}
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900">{request.student.full_name}</p>
                      <p className="text-sm text-gray-600">{request.student.email}</p>
                      <p className="text-sm font-medium text-blue-600 mt-1">{request.topic}</p>
                    </div>
                  </div>
                </div>
                {request.message && (
                  <p className="text-gray-700 mb-3 p-3 bg-gray-50 rounded">{request.message}</p>
                )}
                <div className="flex gap-2">
                  <button
                    onClick={() => handleRequest(request.id, 'accepted')}
                    className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition font-semibold"
                  >
                    <CheckCircle className="w-4 h-4" />
                    Accept
                  </button>
                  <button
                    onClick={() => setShowScheduleModal(request.id)}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-semibold"
                  >
                    <Calendar className="w-4 h-4" />
                    Schedule Session
                  </button>
                  <button
                    onClick={() => handleRequest(request.id, 'rejected')}
                    className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition font-semibold"
                  >
                    <XCircle className="w-4 h-4" />
                    Decline
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-md p-6">
        <h3 className="text-xl font-bold text-gray-900 mb-4">My Mentees</h3>
        <div className="space-y-4">
          {requests.filter(r => r.status === 'accepted').length === 0 ? (
            <p className="text-gray-500 text-center py-8">No active mentees</p>
          ) : (
            requests.filter(r => r.status === 'accepted').map((request) => (
              <div key={request.id} className="p-4 border border-green-200 bg-green-50 rounded-lg">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-green-600 flex items-center justify-center text-white font-semibold">
                    {request.student.full_name.charAt(0)}
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-gray-900">{request.student.full_name}</p>
                    <p className="text-sm text-gray-600">{request.topic}</p>
                  </div>
                  <button className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition font-semibold text-sm">
                    Schedule Session
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-md p-6">
        <h3 className="text-xl font-bold text-gray-900 mb-4">Upcoming Sessions</h3>
        <div className="space-y-4">
          {sessions.filter(s => s.status === 'scheduled').length === 0 ? (
            <p className="text-gray-500 text-center py-8">No upcoming sessions</p>
          ) : (
            sessions.filter(s => s.status === 'scheduled').map((session) => {
              const sessionDate = session.scheduled_at ? new Date(session.scheduled_at) : null;
              return (
                <div key={session.id} className="p-4 border border-blue-200 bg-blue-50 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full bg-blue-600 flex items-center justify-center text-white font-semibold">
                        {session.student.full_name.charAt(0)}
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900">{session.student.full_name}</p>
                        {sessionDate && (
                          <div className="flex items-center gap-2 text-sm text-gray-600">
                            <Calendar className="w-4 h-4" />
                            <span>{sessionDate.toLocaleDateString()} at {sessionDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                          </div>
                        )}
                      </div>
                    </div>
                    {session.meeting_link && (
                      <a
                        href={session.meeting_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-semibold text-sm"
                      >
                        Join Meeting
                      </a>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Schedule Session Modal */}
      {showScheduleModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md mx-4">
            <h3 className="text-xl font-bold text-gray-900 mb-4">Schedule Mentorship Session</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Session Type</label>
                <select
                  value={scheduleData.session_type}
                  onChange={(e) => setScheduleData({...scheduleData, session_type: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="chat">Chat Session</option>
                  <option value="video">Video Call</option>
                  <option value="workshop">Workshop</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Date & Time</label>
                <input
                  type="datetime-local"
                  value={scheduleData.scheduled_at}
                  onChange={(e) => setScheduleData({...scheduleData, scheduled_at: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Duration (minutes)</label>
                <input
                  type="number"
                  value={scheduleData.duration_minutes}
                  onChange={(e) => setScheduleData({...scheduleData, duration_minutes: parseInt(e.target.value)})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  min="15"
                  max="120"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Meeting Link (optional)</label>
                <input
                  type="url"
                  value={scheduleData.meeting_link}
                  onChange={(e) => setScheduleData({...scheduleData, meeting_link: e.target.value})}
                  placeholder="https://meet.google.com/..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => scheduleSession(showScheduleModal)}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-semibold"
              >
                Schedule Session
              </button>
              <button
                onClick={() => setShowScheduleModal(null)}
                className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition font-semibold"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
