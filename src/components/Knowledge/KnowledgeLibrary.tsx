import { useState, useEffect } from 'react';
import { BookOpen, Search, Star, Eye, Plus } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

export default function KnowledgeLibrary() {
  const { profile } = useAuth();
  const [notes, setNotes] = useState<any[]>([]);
  const [selectedNote, setSelectedNote] = useState<any>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [topicFilter, setTopicFilter] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNoteContent, setNewNoteContent] = useState('');
  const [newNoteTopic, setNewNoteTopic] = useState('');
  const [newNoteTags, setNewNoteTags] = useState('');

  useEffect(() => {
    loadNotes();
  }, []);

  const loadNotes = async () => {
    const { data, error } = await supabase
      .from('knowledge_notes')
      .select(`
        *,
        author:author_id (id, full_name, avatar_url)
      `)
      .order('created_at', { ascending: false });

    if (!error && data) {
      setNotes(data);
    }
  };

  const addNote = async () => {
    if (!newNoteTitle.trim() || !newNoteContent.trim()) return;

    const tags = newNoteTags.split(',').map(t => t.trim()).filter(t => t);

    const { error } = await supabase
      .from('knowledge_notes')
      .insert({
        author_id: profile?.id,
        title: newNoteTitle,
        content: newNoteContent,
        topic: newNoteTopic,
        tags,
        source_type: 'manual',
      });

    if (!error) {
      setShowAddModal(false);
      setNewNoteTitle('');
      setNewNoteContent('');
      setNewNoteTopic('');
      setNewNoteTags('');
      loadNotes();
    }
  };

  const viewNote = async (note: any) => {
    setSelectedNote(note);
    await supabase
      .from('knowledge_notes')
      .update({ views: note.views + 1 })
      .eq('id', note.id);
  };

  const filteredNotes = notes.filter(note => {
    const matchesSearch = note.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         note.content.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesTopic = !topicFilter || note.topic?.toLowerCase().includes(topicFilter.toLowerCase());
    return matchesSearch && matchesTopic;
  });

  const topics = Array.from(new Set(notes.map(n => n.topic).filter(Boolean)));

  if (selectedNote) {
    return (
      <div className="space-y-6">
        <button
          onClick={() => setSelectedNote(null)}
          className="text-blue-600 hover:text-blue-700 font-semibold"
        >
          ← Back to Library
        </button>

        <div className="bg-white rounded-xl shadow-md p-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-3xl font-bold text-gray-900 mb-2">{selectedNote.title}</h2>
              <div className="flex items-center gap-4 text-sm text-gray-600">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-semibold">
                    {selectedNote.author.full_name.charAt(0)}
                  </div>
                  <span>{selectedNote.author.full_name}</span>
                </div>
                <span>•</span>
                <span>{new Date(selectedNote.created_at).toLocaleDateString()}</span>
                <span>•</span>
                <div className="flex items-center gap-1">
                  <Eye className="w-4 h-4" />
                  <span>{selectedNote.views} views</span>
                </div>
              </div>
            </div>
            {selectedNote.is_featured && (
              <Star className="w-8 h-8 text-yellow-500 fill-yellow-500" />
            )}
          </div>

          {selectedNote.topic && (
            <div className="mb-4">
              <span className="px-3 py-1 bg-blue-600 text-white text-sm rounded-full">
                {selectedNote.topic}
              </span>
            </div>
          )}

          <div className="prose max-w-none">
            <p className="text-gray-700 whitespace-pre-wrap leading-relaxed">{selectedNote.content}</p>
          </div>

          {selectedNote.tags.length > 0 && (
            <div className="mt-6 pt-6 border-t">
              <p className="text-sm font-medium text-gray-700 mb-2">Tags:</p>
              <div className="flex flex-wrap gap-2">
                {selectedNote.tags.map((tag: string, i: number) => (
                  <span key={i} className="px-3 py-1 bg-gray-100 text-gray-700 text-sm rounded-full">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl shadow-md p-6">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-3 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Search knowledge library..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <select
            value={topicFilter}
            onChange={(e) => setTopicFilter(e.target.value)}
            className="px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Topics</option>
            {topics.map((topic, i) => (
              <option key={i} value={topic}>{topic}</option>
            ))}
          </select>
          {(profile?.role === 'alumni' || profile?.role === 'admin') && (
            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-semibold whitespace-nowrap"
            >
              <Plus className="w-5 h-5" />
              Add Note
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredNotes.map((note) => (
          <div
            key={note.id}
            onClick={() => viewNote(note)}
            className="bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition cursor-pointer"
          >
            <div className="flex items-start justify-between mb-3">
              <BookOpen className="w-8 h-8 text-blue-600" />
              {note.is_featured && <Star className="w-5 h-5 text-yellow-500 fill-yellow-500" />}
            </div>

            <h3 className="text-lg font-bold text-gray-900 mb-2 line-clamp-2">{note.title}</h3>

            {note.topic && (
              <span className="inline-block px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded-full mb-3">
                {note.topic}
              </span>
            )}

            <p className="text-gray-600 text-sm mb-4 line-clamp-3">{note.content}</p>

            <div className="flex items-center justify-between text-sm text-gray-500">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-semibold">
                  {note.author.full_name.charAt(0)}
                </div>
                <span className="truncate">{note.author.full_name}</span>
              </div>
              <div className="flex items-center gap-1">
                <Eye className="w-4 h-4" />
                <span>{note.views}</span>
              </div>
            </div>

            {note.tags.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-3">
                {note.tags.slice(0, 3).map((tag: string, i: number) => (
                  <span key={i} className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded">
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {filteredNotes.length === 0 && (
        <div className="text-center py-12">
          <BookOpen className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-500">No notes found</p>
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <h3 className="text-2xl font-bold text-gray-900 mb-4">Add Knowledge Note</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Title</label>
                <input
                  type="text"
                  value={newNoteTitle}
                  onChange={(e) => setNewNoteTitle(e.target.value)}
                  placeholder="Note title"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Topic</label>
                <input
                  type="text"
                  value={newNoteTopic}
                  onChange={(e) => setNewNoteTopic(e.target.value)}
                  placeholder="e.g., Software Engineering, Data Science"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Content</label>
                <textarea
                  value={newNoteContent}
                  onChange={(e) => setNewNoteContent(e.target.value)}
                  placeholder="Share your knowledge..."
                  rows={10}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Tags (comma-separated)</label>
                <input
                  type="text"
                  value={newNoteTags}
                  onChange={(e) => setNewNoteTags(e.target.value)}
                  placeholder="career, tips, interview"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="flex gap-3">
                <button
                  onClick={addNote}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
                >
                  Add Note
                </button>
                <button
                  onClick={() => setShowAddModal(false)}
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
