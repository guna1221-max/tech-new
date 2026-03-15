import { useState, useEffect } from 'react';
import { Briefcase, MapPin, Clock, Plus, Send } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

export default function Opportunities() {
  const { profile } = useAuth();
  const [opportunities, setOpportunities] = useState<any[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newOpp, setNewOpp] = useState({
    title: '',
    description: '',
    opportunity_type: 'internship',
    company: '',
    location: '',
    required_skills: '',
    application_url: '',
    deadline: '',
  });

  useEffect(() => {
    loadOpportunities();
  }, []);

  const loadOpportunities = async () => {
    const { data, error } = await supabase
      .from('opportunities')
      .select(`
        *,
        posted_by_profile:posted_by (id, full_name, avatar_url)
      `)
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    if (!error && data) {
      setOpportunities(data);
    }
  };

  const createOpportunity = async () => {
    if (!newOpp.title.trim() || !newOpp.company.trim()) return;

    const skills = newOpp.required_skills.split(',').map(s => s.trim()).filter(s => s);

    const { error } = await supabase
      .from('opportunities')
      .insert({
        posted_by: profile?.id,
        title: newOpp.title,
        description: newOpp.description,
        opportunity_type: newOpp.opportunity_type,
        company: newOpp.company,
        location: newOpp.location,
        required_skills: skills,
        application_url: newOpp.application_url,
        deadline: newOpp.deadline || null,
        is_active: true,
      });

    if (!error) {
      setShowCreateModal(false);
      setNewOpp({
        title: '',
        description: '',
        opportunity_type: 'internship',
        company: '',
        location: '',
        required_skills: '',
        application_url: '',
        deadline: '',
      });
      loadOpportunities();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-2xl font-bold text-gray-900">Opportunities</h3>
          <p className="text-gray-600">Internships, jobs, and projects</p>
        </div>
        {(profile?.role === 'alumni' || profile?.role === 'admin') && (
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-semibold"
          >
            <Plus className="w-5 h-5" />
            Post Opportunity
          </button>
        )}
      </div>

      <div className="space-y-4">
        {opportunities.map((opp) => {
          const deadline = opp.deadline ? new Date(opp.deadline) : null;
          const isExpiringSoon = deadline && (deadline.getTime() - Date.now()) < 7 * 24 * 60 * 60 * 1000;

          return (
            <div key={opp.id} className="bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`px-3 py-1 text-xs font-semibold rounded-full ${
                      opp.opportunity_type === 'internship' ? 'bg-blue-100 text-blue-700' :
                      opp.opportunity_type === 'job' ? 'bg-green-100 text-green-700' :
                      opp.opportunity_type === 'project' ? 'bg-purple-100 text-purple-700' :
                      'bg-orange-100 text-orange-700'
                    }`}>
                      {opp.opportunity_type}
                    </span>
                    {isExpiringSoon && (
                      <span className="px-3 py-1 bg-red-100 text-red-700 text-xs font-semibold rounded-full">
                        Expiring Soon
                      </span>
                    )}
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 mb-1">{opp.title}</h3>
                  <p className="text-lg text-gray-700 font-semibold mb-2">{opp.company}</p>
                </div>
                <Briefcase className="w-12 h-12 text-gray-400" />
              </div>

              <p className="text-gray-600 mb-4">{opp.description}</p>

              <div className="flex flex-wrap gap-4 mb-4 text-sm text-gray-600">
                {opp.location && (
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4" />
                    <span>{opp.location}</span>
                  </div>
                )}
                {deadline && (
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4" />
                    <span>Deadline: {deadline.toLocaleDateString()}</span>
                  </div>
                )}
              </div>

              {opp.required_skills.length > 0 && (
                <div className="mb-4">
                  <p className="text-sm font-medium text-gray-700 mb-2">Required Skills:</p>
                  <div className="flex flex-wrap gap-2">
                    {opp.required_skills.map((skill: string, i: number) => (
                      <span key={i} className="px-3 py-1 bg-blue-100 text-blue-700 text-sm rounded-full">
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-4 border-t">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-sm font-semibold">
                    {opp.posted_by_profile.full_name.charAt(0)}
                  </div>
                  <span className="text-sm text-gray-600">Posted by {opp.posted_by_profile.full_name}</span>
                </div>
                {opp.application_url ? (
                  <a
                    href={opp.application_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-semibold"
                  >
                    Apply Now
                    <Send className="w-4 h-4" />
                  </a>
                ) : (
                  <button className="px-6 py-2 bg-gray-100 text-gray-700 rounded-lg font-semibold cursor-not-allowed">
                    Contact Poster
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {opportunities.length === 0 && (
        <div className="text-center py-12">
          <Briefcase className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-500">No opportunities available</p>
        </div>
      )}

      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <h3 className="text-2xl font-bold text-gray-900 mb-4">Post Opportunity</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Title</label>
                <input
                  type="text"
                  value={newOpp.title}
                  onChange={(e) => setNewOpp({ ...newOpp, title: e.target.value })}
                  placeholder="Software Engineering Intern"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Type</label>
                <select
                  value={newOpp.opportunity_type}
                  onChange={(e) => setNewOpp({ ...newOpp, opportunity_type: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="internship">Internship</option>
                  <option value="job">Full-time Job</option>
                  <option value="project">Project</option>
                  <option value="research">Research</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Company</label>
                <input
                  type="text"
                  value={newOpp.company}
                  onChange={(e) => setNewOpp({ ...newOpp, company: e.target.value })}
                  placeholder="TechCorp Inc."
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
                <textarea
                  value={newOpp.description}
                  onChange={(e) => setNewOpp({ ...newOpp, description: e.target.value })}
                  rows={4}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Location</label>
                <input
                  type="text"
                  value={newOpp.location}
                  onChange={(e) => setNewOpp({ ...newOpp, location: e.target.value })}
                  placeholder="San Francisco, CA / Remote"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Required Skills (comma-separated)</label>
                <input
                  type="text"
                  value={newOpp.required_skills}
                  onChange={(e) => setNewOpp({ ...newOpp, required_skills: e.target.value })}
                  placeholder="Python, React, SQL"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Application URL</label>
                <input
                  type="url"
                  value={newOpp.application_url}
                  onChange={(e) => setNewOpp({ ...newOpp, application_url: e.target.value })}
                  placeholder="https://company.com/apply"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Application Deadline</label>
                <input
                  type="date"
                  value={newOpp.deadline}
                  onChange={(e) => setNewOpp({ ...newOpp, deadline: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="flex gap-3">
                <button
                  onClick={createOpportunity}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
                >
                  Post Opportunity
                </button>
                <button
                  onClick={() => setShowCreateModal(false)}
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
