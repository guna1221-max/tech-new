import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  Briefcase,
  BarChart3,
  Settings,
  LogOut,
  User,
  CheckCircle,
  XCircle,
  TrendingUp,
  Video,
  Calendar,
  MessageCircle,
  Sun,
  Moon
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import StudentDirectory from '../Student/StudentDirectory';

export default function AdminDashboard() {
  const { profile, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState('overview');
  const [stats, setStats] = useState({
    totalUsers: 0,
    students: 0,
    alumni: 0,
    verifiedAlumni: 0,
    pendingAlumni: 0,
    mentorshipSessions: 0,
    events: 0,
    opportunities: 0,
  });

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    const [profilesRes, alumniRes, studentRes, sessionsRes, eventsRes, oppsRes] = await Promise.all([
      supabase.from('profiles').select('role', { count: 'exact', head: true }),
      supabase.from('profiles').select('status, role').eq('role', 'alumni'),
      supabase.from('student_profiles').select('*', { count: 'exact', head: true }),
      supabase.from('mentorship_sessions').select('*', { count: 'exact', head: true }),
      supabase.from('events').select('*', { count: 'exact', head: true }),
      supabase.from('opportunities').select('*', { count: 'exact', head: true }),
    ]);

    let alumniData = [];
    let verifiedAlumni = 0;
    let pendingAlumni = 0;

    if (alumniRes.error) {
      // If status column doesn't exist, count all alumni as verified
      if (alumniRes.error.message.includes('status')) {
        const { data: fallbackData } = await supabase.from('alumni_profiles').select('*', { count: 'exact' });
        verifiedAlumni = fallbackData?.length || 0;
        pendingAlumni = 0;
      }
    } else {
      alumniData = alumniRes.data || [];
      verifiedAlumni = alumniData.filter((a: any) => a.status === 'active' || !a.status).length;
      pendingAlumni = alumniData.filter((a: any) => a.status === 'pending').length;
    }

    setStats({
      totalUsers: profilesRes.count || 0,
      students: studentRes.count || 0,
      alumni: verifiedAlumni,
      verifiedAlumni: verifiedAlumni,
      pendingAlumni: pendingAlumni,
      mentorshipSessions: sessionsRes.count || 0,
      events: eventsRes.count || 0,
      opportunities: oppsRes.count || 0,
    });
  };

  const navigation = [
    { id: 'overview', name: 'Overview', icon: LayoutDashboard },
    { id: 'users', name: 'All Users', icon: Users },
    { id: 'students', name: 'Students', icon: GraduationCap },
    { id: 'student-directory', name: 'Student Directory', icon: User },
    { id: 'alumni', name: 'Alumni', icon: Users },
    { id: 'mentorship', name: 'Mentorship', icon: Video },
    { id: 'events', name: 'Events', icon: Calendar },
    { id: 'opportunities', name: 'Opportunities', icon: Briefcase },
    { id: 'analytics', name: 'Analytics', icon: BarChart3 },
    { id: 'settings', name: 'Settings', icon: Settings },
  ];

  const renderContent = () => {
    switch (activeTab) {
      case 'overview':
        return <OverviewContent stats={stats} />;
      case 'users':
        return <UsersManagement role="all" />;
      case 'students':
        return <UsersManagement role="student" />;
      case 'student-directory':
        return <StudentDirectory />;
      case 'alumni':
        return <AlumniManagement />;
      case 'mentorship':
        return <MentorshipOverview />;
      case 'events':
        return <EventsManagement />;
      case 'opportunities':
        return <OpportunitiesManagement />;
      case 'analytics':
        return <AnalyticsView />;
      default:
        return <OverviewContent stats={stats} />;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#fff8f3] via-white to-[#fff8f3] flex transition-colors duration-500">
      <aside className="w-64 bg-[#d97706] shadow-xl fixed h-full backdrop-blur-md border-r border-[#fbbf24]/60">
        <div className="p-6 border-b border-[#fbbf24]/70">
          <h1 className="text-2xl font-bold text-[#d97706]">EduConnect</h1>
          <p className="text-sm text-[#fbbf24] mt-1">Admin Portal</p>
        </div>

        <nav className="p-4 space-y-2">
          {navigation.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-semibold transition ${
                  activeTab === item.id
                    ? 'bg-primary text-white shadow-[0_6px_24px_0_rgba(255,179,0,0.25)]'
                    : 'text-text-muted hover:bg-primary/10 hover:text-primary transition'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="font-medium">{item.name}</span>
              </button>
            );
          })}
        </nav>

        <div className="absolute bottom-0 w-64 p-4 border-t border-[#fbbf24]/70 bg-white/70 dark:bg-slate-950/80">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-full bg-[#d97706] flex items-center justify-center text-white font-semibold shadow">
              {profile?.full_name?.charAt(0) || 'A'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-[#d97706] truncate">{profile?.full_name}</p>
              <p className="text-xs text-[#fbbf24] truncate">Administrator</p>
            </div>
            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg bg-bg-tag hover:bg-primary/20 transition text-primary"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
          <button
            onClick={signOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-[#fbbf24]/20 hover:bg-[#fbbf24]/40 text-[#d97706] rounded-lg transition text-sm"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      <main className="flex-1 ml-64 p-8">
        <div className="max-w-7xl mx-auto">
          <div className="mb-8">
            <h2 className="text-3xl font-bold text-gray-900">
              {navigation.find(n => n.id === activeTab)?.name || 'Dashboard'}
            </h2>
            <p className="text-gray-600 mt-1">
              {activeTab === 'overview' && 'Platform overview and key metrics'}
              {activeTab === 'users' && 'View and manage all platform users'}
              {activeTab === 'students' && 'Manage student accounts and profiles'}
              {activeTab === 'alumni' && 'Verify and manage alumni accounts'}
              {activeTab === 'mentorship' && 'Monitor mentorship activities'}
              {activeTab === 'events' && 'Create and manage events and workshops'}
              {activeTab === 'opportunities' && 'Post and manage job/internship opportunities'}
              {activeTab === 'analytics' && 'View detailed platform analytics'}
            </p>
          </div>

          {renderContent()}
        </div>
      </main>
    </div>
  );
}

function OverviewContent({ stats }: { stats: typeof Object }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-md border-l-4 border-custom-navy">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm">Total Users</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{stats.totalUsers}</p>
            </div>
            <Users className="w-12 h-12 text-custom-navy" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-md border-l-4 border-custom-pale">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm">Students</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{stats.students}</p>
            </div>
            <GraduationCap className="w-12 h-12 text-custom-pale" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-md border-l-4 border-orange-600">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm">Active Alumni</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{stats.alumni}</p>
            </div>
            <Briefcase className="w-12 h-12 text-orange-600" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-md border-l-4 border-purple-600">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm">Pending Approvals</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{stats.pendingAlumni}</p>
            </div>
            <CheckCircle className="w-12 h-12 text-purple-600" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-md p-6">
          <h3 className="text-xl font-bold text-gray-900 mb-4">Recent Activity</h3>
          <div className="space-y-3">
            {[
              { type: 'user', text: 'New alumni registration: John Smith', time: '5 min ago' },
              { type: 'session', text: 'Mentorship session completed', time: '1 hour ago' },
              { type: 'event', text: 'Workshop "AI Basics" scheduled', time: '2 hours ago' },
              { type: 'opportunity', text: 'New internship posted by TechCorp', time: '3 hours ago' },
            ].map((activity, i) => (
              <div key={i} className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
                <div className="w-2 h-2 rounded-full bg-red-600 mt-2"></div>
                <div className="flex-1">
                  <p className="text-gray-900">{activity.text}</p>
                  <p className="text-xs text-gray-500 mt-1">{activity.time}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-md p-6">
          <h3 className="text-xl font-bold text-gray-900 mb-4">Platform Health</h3>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between mb-2">
                <span className="text-gray-700">User Engagement</span>
                <span className="text-custom-pale font-semibold">85%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div className="bg-custom-pale h-2 rounded-full" style={{ width: '85%' }}></div>
              </div>
            </div>
            <div>
              <div className="flex justify-between mb-2">
                <span className="text-gray-700">Mentor Participation</span>
                <span className="text-custom-navy font-semibold">72%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div className="bg-custom-navy h-2 rounded-full" style={{ width: '72%' }}></div>
              </div>
            </div>
            <div>
              <div className="flex justify-between mb-2">
                <span className="text-gray-700">Event Attendance</span>
                <span className="text-orange-600 font-semibold">68%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div className="bg-orange-600 h-2 rounded-full" style={{ width: '68%' }}></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function UsersManagement({ role }: { role: string }) {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    loadUsers();
  }, [role]);

  const loadUsers = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('profiles')
        .select(`
          *,
          student_profiles(*),
          alumni_profiles(*)
        `);

      if (role !== 'all') {
        query = query.eq('role', role);
      }

      const { data, error } = await query;
      if (error) throw error;
      setUsers(data || []);
    } catch (error) {
      console.error('Error loading users:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredUsers = users.filter(user =>
    user.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl shadow-md p-6">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-xl font-bold">
            {role === 'all' ? 'All Users' : role === 'student' ? 'Students' : 'Alumni'}
          </h3>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Search users..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent"
            />
            <button
              onClick={loadUsers}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition"
            >
              Refresh
            </button>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600 mx-auto"></div>
            <p className="text-gray-600 mt-4">Loading users...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">User</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Role</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Details</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Joined</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredUsers.map((user) => (
                  <tr key={user.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="w-10 h-10 rounded-full bg-red-600 flex items-center justify-center text-white font-semibold">
                          {user.full_name?.charAt(0) || 'U'}
                        </div>
                        <div className="ml-4">
                          <div className="text-sm font-medium text-gray-900">{user.full_name}</div>
                          <div className="text-sm text-gray-500">{user.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        user.role === 'admin' ? 'bg-red-100 text-red-800' :
                        user.role === 'alumni' ? 'bg-custom-pale text-custom-navy' :
                        'bg-custom-pale text-custom-navy'
                      }`}>
                        {user.role}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {user.role === 'student' && user.student_profiles?.[0] && (
                        <div>
                          <div>Year: {user.student_profiles[0].year_of_study}</div>
                          <div>Department: {user.student_profiles[0].department}</div>
                        </div>
                      )}
                      {user.role === 'alumni' && user.alumni_profiles?.[0] && (
                        <div>
                          <div>Company: {user.alumni_profiles[0].company}</div>
                          <div>Grad Year: {user.alumni_profiles[0].graduation_year}</div>
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {user.role === 'alumni' && user.alumni_profiles?.[0] && (
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          user.alumni_profiles[0].is_verified ? 'bg-custom-pale text-custom-navy' : 'bg-yellow-100 text-yellow-800'
                        }`}>
                          {user.alumni_profiles[0].is_verified ? 'Verified' : 'Pending'}
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Date(user.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function AlumniManagement() {
  const [alumni, setAlumni] = useState<any[]>([]);
  const [pendingAlumni, setPendingAlumni] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAlumni();
    loadPendingAlumni();
  }, []);

  const loadAlumni = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select(`
          *,
          alumni_profiles(*)
        `)
        .eq('role', 'alumni')
        .or('status.eq.active,status.is.null'); // Handle case where status column doesn't exist yet

      if (error) throw error;
      setAlumni(data || []);
    } catch (error) {
      console.error('Error loading alumni:', error);
    }
  };

  const loadPendingAlumni = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select(`
          *,
          alumni_profiles(*)
        `)
        .eq('role', 'alumni')
        .eq('status', 'pending');

      if (error) {
        // If status column doesn't exist, there are no pending alumni
        if (error.message.includes('status')) {
          setPendingAlumni([]);
        } else {
          throw error;
        }
      } else {
        setPendingAlumni(data || []);
      }
    } catch (error) {
      console.error('Error loading pending alumni:', error);
    } finally {
      setLoading(false);
    }
  };

  const approveAlumni = async (userId: string) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ status: 'active' })
        .eq('id', userId);

      if (error) throw error;
      loadPendingAlumni();
      loadAlumni();
    } catch (error) {
      console.error('Error approving alumni:', error);
    }
  };

  const rejectAlumni = async (userId: string) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ status: 'rejected' })
        .eq('id', userId);

      if (error) throw error;
      loadPendingAlumni();
    } catch (error) {
      console.error('Error rejecting alumni:', error);
    }
  };

  const removeAlumni = async (userId: string) => {
    if (!confirm('Are you sure you want to remove this alumni account? This action cannot be undone.')) {
      return;
    }

    try {
      // Delete from alumni_profiles first (due to foreign key constraint)
      await supabase
        .from('alumni_profiles')
        .delete()
        .eq('user_id', userId);

      // Delete from profiles
      const { error } = await supabase
        .from('profiles')
        .delete()
        .eq('id', userId);

      if (error) throw error;

      // Note: The auth.users record will remain, but the profile is deleted
      loadAlumni();
    } catch (error) {
      console.error('Error removing alumni:', error);
    }
  };

  return (
    <div className="space-y-6">
      {/* Pending Alumni Approvals */}
      <div className="bg-white rounded-xl shadow-md p-6">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-xl font-bold">Pending Alumni Approvals</h3>
          <button
            onClick={loadPendingAlumni}
            className="px-4 py-2 bg-custom-navy text-white rounded-lg hover:bg-custom-pale transition"
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600 mx-auto"></div>
            <p className="text-gray-600 mt-4">Loading pending alumni...</p>
          </div>
        ) : pendingAlumni.length === 0 ? (
          <p className="text-gray-500 text-center py-8">No pending alumni approvals</p>
        ) : (
          <div className="space-y-4">
            {pendingAlumni.map((user) => (
              <div key={user.id} className="border border-yellow-200 rounded-lg p-4 bg-yellow-50">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-yellow-600 flex items-center justify-center text-white font-semibold">
                      {user.full_name.charAt(0)}
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900">{user.full_name}</p>
                      <p className="text-sm text-gray-600">{user.email}</p>
                      {user.alumni_profiles?.[0] && (
                        <div className="mt-2 text-sm text-gray-600">
                          <p>Graduation Year: {user.alumni_profiles[0].graduation_year}</p>
                          <p>Company: {user.alumni_profiles[0].company}</p>
                        </div>
                      )}
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full text-sm font-semibold bg-yellow-100 text-yellow-800">
                    Pending Approval
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => approveAlumni(user.id)}
                    className="flex items-center gap-2 px-4 py-2 bg-custom-pale text-white rounded-lg hover:bg-custom-cream transition font-semibold"
                  >
                    <CheckCircle className="w-4 h-4" />
                    Approve
                  </button>
                  <button
                    onClick={() => rejectAlumni(user.id)}
                    className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition font-semibold"
                  >
                    <XCircle className="w-4 h-4" />
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Active Alumni Management */}
      <div className="bg-white rounded-xl shadow-md p-6">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-xl font-bold">Active Alumni</h3>
          <button
            onClick={loadAlumni}
            className="px-4 py-2 bg-custom-navy text-white rounded-lg hover:bg-custom-pale transition"
          >
            Refresh
          </button>
        </div>

        <div className="space-y-4">
          {alumni.map((user) => (
            <div key={user.id} className="border border-gray-200 rounded-lg p-4">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-custom-pale flex items-center justify-center text-white font-semibold">
                    {user.full_name.charAt(0)}
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900">{user.full_name}</p>
                    <p className="text-sm text-gray-600">{user.email}</p>
                    {user.alumni_profiles?.[0] && (
                      <div className="mt-2 text-sm text-gray-600">
                        <p>Company: {user.alumni_profiles[0].company}</p>
                        <p>Grad Year: {user.alumni_profiles[0].graduation_year}</p>
                      </div>
                    )}
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full text-sm font-semibold bg-custom-pale text-custom-navy">
                  Active
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => removeAlumni(user.id)}
                  className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition font-semibold"
                >
                  <XCircle className="w-4 h-4" />
                  Remove Alumni
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function MentorshipOverview() {
  return (
    <div className="bg-white rounded-xl shadow-md p-6">
      <h3 className="text-xl font-bold mb-4">Mentorship Overview</h3>
      <p className="text-gray-600">Mentorship monitoring interface will be displayed here</p>
    </div>
  );
}

function AnalyticsView() {
  return (
    <div className="bg-white rounded-xl shadow-md p-6">
      <h3 className="text-xl font-bold mb-4">Analytics & Reports</h3>
      <p className="text-gray-600">Analytics dashboard will be displayed here</p>
    </div>
  );
}

function EventsManagement() {
  const { profile } = useAuth();
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    event_type: 'workshop',
    scheduled_at: '',
    duration_minutes: 60,
    meeting_link: '',
    max_participants: 50,
    tags: [] as string[]
  });

  useEffect(() => {
    loadEvents();
  }, []);

  const loadEvents = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setEvents(data || []);
    } catch (error) {
      console.error('Error loading events:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { error } = await supabase
        .from('events')
        .insert({
          organizer_id: profile?.id,
          ...formData,
          tags: formData.tags.length > 0 ? formData.tags : null,
          is_published: true
        });

      if (error) throw error;

      setFormData({
        title: '',
        description: '',
        event_type: 'workshop',
        scheduled_at: '',
        duration_minutes: 60,
        meeting_link: '',
        max_participants: 50,
        tags: []
      });
      setShowAddForm(false);
      loadEvents();
    } catch (error) {
      console.error('Error creating event:', error);
    }
  };

  const canAddEvent = profile?.role === 'admin' || profile?.role === 'alumni';

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl shadow-md p-6">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-xl font-bold">Events Management</h3>
          {canAddEvent && (
            <button
              onClick={() => setShowAddForm(!showAddForm)}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition"
            >
              {showAddForm ? 'Cancel' : 'Add Event'}
            </button>
          )}
        </div>

        {showAddForm && canAddEvent && (
          <form onSubmit={handleSubmit} className="mb-6 p-4 border border-gray-200 rounded-lg bg-gray-50">
            <h4 className="font-semibold mb-4">Create New Event</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({...formData, title: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Event Type</label>
                <select
                  value={formData.event_type}
                  onChange={(e) => setFormData({...formData, event_type: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent"
                >
                  <option value="workshop">Workshop</option>
                  <option value="webinar">Webinar</option>
                  <option value="talk">Talk</option>
                  <option value="networking">Networking</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Scheduled Date & Time</label>
                <input
                  type="datetime-local"
                  required
                  value={formData.scheduled_at}
                  onChange={(e) => setFormData({...formData, scheduled_at: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Duration (minutes)</label>
                <input
                  type="number"
                  required
                  value={formData.duration_minutes}
                  onChange={(e) => setFormData({...formData, duration_minutes: parseInt(e.target.value)})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Meeting Link</label>
                <input
                  type="url"
                  value={formData.meeting_link}
                  onChange={(e) => setFormData({...formData, meeting_link: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Max Participants</label>
                <input
                  type="number"
                  value={formData.max_participants}
                  onChange={(e) => setFormData({...formData, max_participants: parseInt(e.target.value)})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea
                  required
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent"
                />
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="submit"
                className="px-4 py-2 bg-custom-pale text-white rounded-lg hover:bg-custom-cream transition"
              >
                Create Event
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600 mx-auto"></div>
            <p className="text-gray-600 mt-4">Loading events...</p>
          </div>
        ) : (
          <div className="space-y-4">
            {events.map((event) => (
              <div key={event.id} className="border border-gray-200 rounded-lg p-4">
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-semibold text-gray-900">{event.title}</h4>
                    <p className="text-gray-600 text-sm mt-1">{event.description}</p>
                    <div className="mt-2 text-sm text-gray-500">
                      <p>Type: {event.event_type}</p>
                      <p>Scheduled: {new Date(event.scheduled_at).toLocaleString()}</p>
                      <p>Duration: {event.duration_minutes} minutes</p>
                      <p>Max Participants: {event.max_participants}</p>
                    </div>
                  </div>
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                    event.is_published ? 'bg-custom-pale text-custom-navy' : 'bg-yellow-100 text-yellow-800'
                  }`}>
                    {event.is_published ? 'Published' : 'Draft'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function OpportunitiesManagement() {
  const { profile } = useAuth();
  const [opportunities, setOpportunities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    opportunity_type: 'internship',
    company: '',
    location: '',
    required_skills: [] as string[],
    application_url: '',
    deadline: '',
    is_active: true
  });

  useEffect(() => {
    loadOpportunities();
  }, []);

  const loadOpportunities = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('opportunities')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setOpportunities(data || []);
    } catch (error) {
      console.error('Error loading opportunities:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { error } = await supabase
        .from('opportunities')
        .insert({
          posted_by: profile?.id,
          ...formData,
          required_skills: formData.required_skills.length > 0 ? formData.required_skills : null
        });

      if (error) throw error;

      setFormData({
        title: '',
        description: '',
        opportunity_type: 'internship',
        company: '',
        location: '',
        required_skills: [],
        application_url: '',
        deadline: '',
        is_active: true
      });
      setShowAddForm(false);
      loadOpportunities();
    } catch (error) {
      console.error('Error creating opportunity:', error);
    }
  };

  const canAddOpportunity = profile?.role === 'admin' || profile?.role === 'alumni';

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl shadow-md p-6">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-xl font-bold">Opportunities Management</h3>
          {canAddOpportunity && (
            <button
              onClick={() => setShowAddForm(!showAddForm)}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition"
            >
              {showAddForm ? 'Cancel' : 'Add Opportunity'}
            </button>
          )}
        </div>

        {showAddForm && canAddOpportunity && (
          <form onSubmit={handleSubmit} className="mb-6 p-4 border border-gray-200 rounded-lg bg-gray-50">
            <h4 className="font-semibold mb-4">Create New Opportunity</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({...formData, title: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
                <select
                  value={formData.opportunity_type}
                  onChange={(e) => setFormData({...formData, opportunity_type: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent"
                >
                  <option value="internship">Internship</option>
                  <option value="job">Job</option>
                  <option value="project">Project</option>
                  <option value="research">Research</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Company</label>
                <input
                  type="text"
                  required
                  value={formData.company}
                  onChange={(e) => setFormData({...formData, company: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
                <input
                  type="text"
                  value={formData.location}
                  onChange={(e) => setFormData({...formData, location: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Application URL</label>
                <input
                  type="url"
                  value={formData.application_url}
                  onChange={(e) => setFormData({...formData, application_url: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Deadline</label>
                <input
                  type="datetime-local"
                  value={formData.deadline}
                  onChange={(e) => setFormData({...formData, deadline: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea
                  required
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent"
                />
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="submit"
                className="px-4 py-2 bg-custom-pale text-white rounded-lg hover:bg-custom-cream transition"
              >
                Create Opportunity
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600 mx-auto"></div>
            <p className="text-gray-600 mt-4">Loading opportunities...</p>
          </div>
        ) : (
          <div className="space-y-4">
            {opportunities.map((opportunity) => (
              <div key={opportunity.id} className="border border-gray-200 rounded-lg p-4">
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-semibold text-gray-900">{opportunity.title}</h4>
                    <p className="text-gray-600 text-sm mt-1">{opportunity.description}</p>
                    <div className="mt-2 text-sm text-gray-500">
                      <p>Company: {opportunity.company}</p>
                      <p>Type: {opportunity.opportunity_type}</p>
                      {opportunity.location && <p>Location: {opportunity.location}</p>}
                      {opportunity.deadline && <p>Deadline: {new Date(opportunity.deadline).toLocaleString()}</p>}
                    </div>
                  </div>
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                    opportunity.is_active ? 'bg-custom-pale text-custom-navy' : 'bg-red-100 text-red-800'
                  }`}>
                    {opportunity.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
