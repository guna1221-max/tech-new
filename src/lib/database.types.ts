export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          email: string
          full_name: string
          role: 'student' | 'alumni' | 'admin'
          status: 'active' | 'pending' | 'rejected'
          avatar_url: string | null
          bio: string | null
          linkedin_url: string | null
          phone: string | null
          location: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email: string
          full_name: string
          role: 'student' | 'alumni' | 'admin'
          status?: 'active' | 'pending' | 'rejected'
          avatar_url?: string | null
          bio?: string | null
          linkedin_url?: string | null
          phone?: string | null
          location?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string
          full_name?: string
          role?: 'student' | 'alumni' | 'admin'
          status?: 'active' | 'pending' | 'rejected'
          avatar_url?: string | null
          bio?: string | null
          linkedin_url?: string | null
          phone?: string | null
          location?: string | null
          updated_at?: string
        }
      }
      student_profiles: {
        Row: {
          id: string
          user_id: string
          department: string | null
          year_of_study: number | null
          enrollment_year: number | null
          skills: string[]
          interests: string[]
          career_goals: string | null
          resume_url: string | null
          cgpa: number | null
          created_at: string
        }
      }
      alumni_profiles: {
        Row: {
          id: string
          user_id: string
          graduation_year: number | null
          degree: string | null
          department: string | null
          company: string | null
          job_title: string | null
          industry: string | null
          skills: string[]
          experience_years: number
          is_verified: boolean
          mentor_availability: boolean
          mentorship_hours: number
          reputation_score: number
          created_at: string
        }
      }
      mentorship_requests: {
        Row: {
          id: string
          student_id: string
          alumni_id: string
          status: 'pending' | 'accepted' | 'rejected' | 'completed'
          message: string | null
          topic: string | null
          created_at: string
          updated_at: string
        }
      }
      mentorship_sessions: {
        Row: {
          id: string
          request_id: string | null
          student_id: string
          alumni_id: string
          session_type: 'chat' | 'video' | 'workshop'
          scheduled_at: string | null
          duration_minutes: number
          status: 'scheduled' | 'completed' | 'cancelled'
          meeting_link: string | null
          notes: string | null
          transcript: string | null
          ai_summary: string | null
          created_at: string
        }
      }
      chat_conversations: {
        Row: {
          id: string
          participant_1: string
          participant_2: string
          last_message_at: string
          created_at: string
        }
      }
      chat_messages: {
        Row: {
          id: string
          conversation_id: string
          sender_id: string
          message: string
          message_type: 'text' | 'file' | 'voice'
          file_url: string | null
          is_read: boolean
          created_at: string
        }
      }
      forum_questions: {
        Row: {
          id: string
          author_id: string
          title: string
          content: string
          tags: string[]
          views: number
          upvotes: number
          created_at: string
          updated_at: string
        }
      }
      forum_answers: {
        Row: {
          id: string
          question_id: string
          author_id: string
          content: string
          upvotes: number
          is_accepted: boolean
          created_at: string
          updated_at: string
        }
      }
      forum_votes: {
        Row: {
          id: string
          user_id: string
          item_type: 'question' | 'answer'
          item_id: string
          created_at: string
        }
      }
      knowledge_notes: {
        Row: {
          id: string
          author_id: string
          title: string
          content: string
          topic: string | null
          tags: string[]
          source_type: 'manual' | 'ai_generated' | 'meeting_summary'
          source_session_id: string | null
          views: number
          is_featured: boolean
          created_at: string
          updated_at: string
        }
      }
      events: {
        Row: {
          id: string
          organizer_id: string
          title: string
          description: string
          event_type: 'workshop' | 'webinar' | 'talk' | 'networking'
          scheduled_at: string
          duration_minutes: number
          meeting_link: string | null
          max_participants: number | null
          tags: string[]
          is_published: boolean
          created_at: string
        }
      }
      event_registrations: {
        Row: {
          id: string
          event_id: string
          user_id: string
          status: 'registered' | 'attended' | 'cancelled'
          registered_at: string
        }
      }
      opportunities: {
        Row: {
          id: string
          posted_by: string
          title: string
          description: string
          opportunity_type: 'internship' | 'job' | 'project' | 'research'
          company: string
          location: string | null
          required_skills: string[]
          application_url: string | null
          deadline: string | null
          is_active: boolean
          created_at: string
        }
      }
      opportunity_applications: {
        Row: {
          id: string
          opportunity_id: string
          user_id: string
          status: 'applied' | 'reviewing' | 'accepted' | 'rejected'
          cover_letter: string | null
          applied_at: string
        }
      }
      mentor_ratings: {
        Row: {
          id: string
          session_id: string
          student_id: string
          alumni_id: string
          knowledge_rating: number
          clarity_rating: number
          helpfulness_rating: number
          overall_rating: number
          feedback: string | null
          created_at: string
        }
      }
      ai_interaction_scores: {
        Row: {
          id: string
          session_id: string | null
          student_id: string
          alumni_id: string
          mentor_score: number
          student_engagement_score: number
          communication_quality: number
          ai_analysis: Json
          created_at: string
        }
      }
      badges: {
        Row: {
          id: string
          name: string
          description: string
          icon: string | null
          criteria: string | null
          created_at: string
        }
      }
      user_badges: {
        Row: {
          id: string
          user_id: string
          badge_id: string
          earned_at: string
        }
      }
      platform_analytics: {
        Row: {
          id: string
          metric_name: string
          metric_value: number
          metric_data: Json
          recorded_at: string
        }
      }
    }
  }
}
