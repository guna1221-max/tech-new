import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

interface ProfileSetupProps {
  onClose: () => void;
}

export default function ProfileSetup({ onClose }: ProfileSetupProps) {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(false);
  const [profileData, setProfileData] = useState({
    full_name: '',
    bio: '',
    location: '',
    linkedin_url: '',
    phone: '',
  });
  const [roleSpecificData, setRoleSpecificData] = useState<any>({});

  useEffect(() => {
    if (profile) {
      setProfileData({
        full_name: profile.full_name || '',
        bio: profile.bio || '',
        location: profile.location || '',
        linkedin_url: profile.linkedin_url || '',
        phone: profile.phone || '',
      });
      loadRoleSpecificData();
    }
  }, [profile]);

  const loadRoleSpecificData = async () => {
    if (!profile) return;

    if (profile.role === 'student') {
      const { data } = await supabase
        .from('student_profiles')
        .select('*')
        .eq('user_id', profile.id)
        .maybeSingle();

      if (data) {
        setRoleSpecificData(data);
      }
    } else if (profile.role === 'alumni') {
      const { data } = await supabase
        .from('alumni_profiles')
        .select('*')
        .eq('user_id', profile.id)
        .maybeSingle();

      if (data) {
        setRoleSpecificData(data);
      }
    }
  };

  const fetchFromLinkedIn = async () => {
    setLoading(true);
    try {
      const linkedin_access_token = import.meta.env.VITE_LINKEDIN_ACCESS_TOKEN;
      if (!linkedin_access_token) {
        alert('LinkedIn access token not configured. Add VITE_LINKEDIN_ACCESS_TOKEN to .env');
        setLoading(false);
        return;
      }
      const res = await fetch('/api/linkedin/fetch-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ linkedin_access_token }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data?.error || data?.details || `Request failed (${res.status}). Is the backend running? Run: npm run server`;
        alert(msg);
        setLoading(false);
        return;
      }
      setProfileData((prev) => ({
        ...prev,
        full_name: data.full_name ?? prev.full_name,
        bio: data.bio ?? prev.bio,
        location: data.location ?? prev.location,
        linkedin_url: data.linkedin_url ?? prev.linkedin_url,
        phone: data.phone ?? prev.phone,
      }));
      setRoleSpecificData((prev) => ({
        ...prev,
        ...(data.roleSpecificData || {}),
      }));
      alert('Profile data fetched from LinkedIn! Click Save to update your profile.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not fetch data from LinkedIn.';
      alert(message.includes('Failed to fetch') ? 'Cannot reach backend. Start it with: npm run server' : message);
    } finally {
      setLoading(false);
    }
  };

  const saveProfile = async () => {
    if (!profile) return;
    setLoading(true);

    try {
      await supabase
        .from('profiles')
        .update({
          full_name: profileData.full_name,
          bio: profileData.bio,
          location: profileData.location,
          linkedin_url: profileData.linkedin_url,
          phone: profileData.phone,
          updated_at: new Date().toISOString(),
        })
        .eq('id', profile.id);

      if (profile.role === 'student') {
        await supabase
          .from('student_profiles')
          .update({
            department: roleSpecificData.department,
            year_of_study: roleSpecificData.year_of_study,
            skills: roleSpecificData.skills || [],
            interests: roleSpecificData.interests || [],
            career_goals: roleSpecificData.career_goals,
          })
          .eq('user_id', profile.id);
      } else if (profile.role === 'alumni') {
        await supabase
          .from('alumni_profiles')
          .update({
            graduation_year: roleSpecificData.graduation_year,
            degree: roleSpecificData.degree,
            department: roleSpecificData.department,
            company: roleSpecificData.company,
            job_title: roleSpecificData.job_title,
            industry: roleSpecificData.industry,
            skills: roleSpecificData.skills || [],
            experience_years: roleSpecificData.experience_years,
            mentor_availability: roleSpecificData.mentor_availability,
          })
          .eq('user_id', profile.id);
      }

      alert('Profile updated successfully!');
      onClose();
    } catch (error) {
      console.error('Error updating profile:', error);
      alert('Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
      <div className="bg-dark-card border border-white/10 rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-dark-card border-b border-white/10 p-6 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-white">Edit Profile</h2>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition text-gray-400 hover:text-white">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div>
            <button
              type="button"
              onClick={fetchFromLinkedIn}
              className="mb-4 px-4 py-2 bg-primary-500 text-white rounded-lg hover:bg-primary-600 hover:shadow-accent hover:scale-[1.02] transition font-semibold"
              disabled={loading}
            >
              {loading ? 'Fetching...' : 'Fetch from LinkedIn'}
            </button>
            <h3 className="text-lg font-semibold text-white mb-4">Basic Information</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Full Name</label>
                <input
                  type="text"
                  value={profileData.full_name}
                  onChange={(e) => setProfileData({ ...profileData, full_name: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Bio</label>
                <textarea
                  value={profileData.bio}
                  onChange={(e) => setProfileData({ ...profileData, bio: e.target.value })}
                  rows={3}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Location</label>
                <input
                  type="text"
                  value={profileData.location}
                  onChange={(e) => setProfileData({ ...profileData, location: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">LinkedIn URL</label>
                <input
                  type="url"
                  value={profileData.linkedin_url}
                  onChange={(e) => setProfileData({ ...profileData, linkedin_url: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Phone</label>
                <input
                  type="tel"
                  value={profileData.phone}
                  onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                />
              </div>
            </div>
          </div>

          {profile?.role === 'student' && (
            <div>
              <h3 className="text-lg font-semibold text-slate-900 mb-4">Student Information</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Department</label>
                  <input
                    type="text"
                    value={roleSpecificData.department || ''}
                    onChange={(e) => setRoleSpecificData({ ...roleSpecificData, department: e.target.value })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Year of Study</label>
                  <input
                    type="number"
                    value={roleSpecificData.year_of_study || ''}
                    onChange={(e) => setRoleSpecificData({ ...roleSpecificData, year_of_study: parseInt(e.target.value) })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Skills (comma-separated)</label>
                  <input
                    type="text"
                    value={(roleSpecificData.skills || []).join(', ')}
                    onChange={(e) => setRoleSpecificData({ ...roleSpecificData, skills: e.target.value.split(',').map((s: string) => s.trim()) })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Career Goals</label>
                  <textarea
                    value={roleSpecificData.career_goals || ''}
                    onChange={(e) => setRoleSpecificData({ ...roleSpecificData, career_goals: e.target.value })}
                    rows={3}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  />
                </div>
              </div>
            </div>
          )}

          {profile?.role === 'alumni' && (
            <div>
              <h3 className="text-lg font-semibold text-slate-900 mb-4">Alumni Information</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Graduation Year</label>
                  <input
                    type="number"
                    value={roleSpecificData.graduation_year || ''}
                    onChange={(e) => setRoleSpecificData({ ...roleSpecificData, graduation_year: parseInt(e.target.value) })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Degree</label>
                  <input
                    type="text"
                    value={roleSpecificData.degree || ''}
                    onChange={(e) => setRoleSpecificData({ ...roleSpecificData, degree: e.target.value })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Company</label>
                  <input
                    type="text"
                    value={roleSpecificData.company || ''}
                    onChange={(e) => setRoleSpecificData({ ...roleSpecificData, company: e.target.value })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Job Title</label>
                  <input
                    type="text"
                    value={roleSpecificData.job_title || ''}
                    onChange={(e) => setRoleSpecificData({ ...roleSpecificData, job_title: e.target.value })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Industry</label>
                  <input
                    type="text"
                    value={roleSpecificData.industry || ''}
                    onChange={(e) => setRoleSpecificData({ ...roleSpecificData, industry: e.target.value })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Skills (comma-separated)</label>
                  <input
                    type="text"
                    value={(roleSpecificData.skills || []).join(', ')}
                    onChange={(e) => setRoleSpecificData({ ...roleSpecificData, skills: e.target.value.split(',').map((s: string) => s.trim()) })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Years of Experience</label>
                  <input
                    type="number"
                    value={roleSpecificData.experience_years || 0}
                    onChange={(e) => setRoleSpecificData({ ...roleSpecificData, experience_years: parseInt(e.target.value) })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={roleSpecificData.mentor_availability || false}
                    onChange={(e) => setRoleSpecificData({ ...roleSpecificData, mentor_availability: e.target.checked })}
                    className="w-4 h-4 text-primary-600 border-slate-300 rounded focus:ring-primary-500"
                  />
                  <label className="text-sm font-medium text-slate-700">Available for mentorship</label>
                </div>
              </div>
            </div>
          )}

          <div className="flex gap-3 pt-4 border-t">
            <button
              onClick={saveProfile}
              disabled={loading}
              className="flex-1 px-6 py-3 bg-primary-500 text-white rounded-lg hover:bg-primary-600 hover:shadow-accent hover:scale-[1.01] transition font-semibold disabled:opacity-50 disabled:hover:scale-100"
            >
              {loading ? 'Saving...' : 'Save Profile'}
            </button>
            <button
              onClick={onClose}
              className="px-6 py-3 bg-white/10 text-gray-300 rounded-lg hover:bg-white/20 transition font-semibold"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
