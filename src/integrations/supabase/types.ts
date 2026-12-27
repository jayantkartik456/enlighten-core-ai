export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      ai_twins: {
        Row: {
          bio: string | null
          created_at: string
          energy: number
          id: string
          name: string
          persona: string
          stage: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          created_at?: string
          energy?: number
          id?: string
          name?: string
          persona?: string
          stage?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          bio?: string | null
          created_at?: string
          energy?: number
          id?: string
          name?: string
          persona?: string
          stage?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      announcements: {
        Row: {
          author_id: string
          body: string
          classroom_id: string | null
          created_at: string
          id: string
          school_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          classroom_id?: string | null
          created_at?: string
          id?: string
          school_id?: string | null
          title: string
        }
        Update: {
          author_id?: string
          body?: string
          classroom_id?: string | null
          created_at?: string
          id?: string
          school_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance: {
        Row: {
          classroom_id: string
          created_at: string
          day: string
          id: string
          marked_by: string | null
          note: string | null
          status: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          classroom_id: string
          created_at?: string
          day?: string
          id?: string
          marked_by?: string | null
          note?: string | null
          status?: string
          student_id: string
        }
        Update: {
          classroom_id?: string
          created_at?: string
          day?: string
          id?: string
          marked_by?: string | null
          note?: string | null
          status?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
        ]
      }
      badges: {
        Row: {
          code: string
          description: string
          emoji: string
          id: string
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          code: string
          description: string
          emoji?: string
          id?: string
          name: string
          sort_order?: number
        }
        Update: {
          code?: string
          description?: string
          emoji?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      calendar_events: {
        Row: {
          classroom_id: string
          created_at: string
          created_by: string
          description: string | null
          ends_at: string | null
          id: string
          kind: string
          meeting_url: string | null
          starts_at: string
          title: string
        }
        ComputedFields: never
        Insert: {
          classroom_id: string
          created_at?: string
          created_by: string
          description?: string | null
          ends_at?: string | null
          id?: string
          kind?: string
          meeting_url?: string | null
          starts_at: string
          title: string
        }
        Update: {
          classroom_id?: string
          created_at?: string
          created_by?: string
          description?: string | null
          ends_at?: string | null
          id?: string
          kind?: string
          meeting_url?: string | null
          starts_at?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_events_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
        ]
      }
      certificates: {
        Row: {
          classroom_id: string | null
          detail: string | null
          id: string
          issued_at: string
          score: number | null
          subject_id: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          classroom_id?: string | null
          detail?: string | null
          id?: string
          issued_at?: string
          score?: number | null
          subject_id?: string | null
          title: string
          user_id: string
        }
        Update: {
          classroom_id?: string | null
          detail?: string | null
          id?: string
          issued_at?: string
          score?: number | null
          subject_id?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "certificates_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "certificates_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      chapter_progress: {
        Row: {
          chapter_id: string
          completed_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chapter_id: string
          completed_at?: string
          id?: string
          user_id: string
        }
        Update: {
          chapter_id?: string
          completed_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chapter_progress_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
        ]
      }
      chapters: {
        Row: {
          book_url: string | null
          chapter_number: number
          content: string | null
          created_at: string
          id: string
          school_id: string
          subject_id: string
          summary: string | null
          title: string
          updated_at: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          book_url?: string | null
          chapter_number?: number
          content?: string | null
          created_at?: string
          id?: string
          school_id: string
          subject_id: string
          summary?: string | null
          title: string
          updated_at?: string
          video_url?: string | null
        }
        Update: {
          book_url?: string | null
          chapter_number?: number
          content?: string | null
          created_at?: string
          id?: string
          school_id?: string
          subject_id?: string
          summary?: string | null
          title?: string
          updated_at?: string
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chapters_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chapters_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      classroom_assignments: {
        Row: {
          classroom_id: string
          course_id: string | null
          created_at: string
          created_by: string
          description: string | null
          due_at: string | null
          id: string
          quiz_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          classroom_id: string
          course_id?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          due_at?: string | null
          id?: string
          quiz_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          classroom_id?: string
          course_id?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          due_at?: string | null
          id?: string
          quiz_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classroom_assignments_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_assignments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_assignments_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      classroom_members: {
        Row: {
          approved: boolean
          class_xp: number
          classroom_id: string
          house: string | null
          id: string
          joined_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          class_xp?: number
          classroom_id: string
          house?: string | null
          id?: string
          joined_at?: string
          role?: string
          user_id: string
        }
        Update: {
          approved?: boolean
          class_xp?: number
          classroom_id?: string
          house?: string | null
          id?: string
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "classroom_members_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
        ]
      }
      classroom_resources: {
        Row: {
          chapter_id: string | null
          classroom_id: string
          created_at: string
          description: string | null
          file_path: string | null
          id: string
          resource_type: string
          title: string
          uploaded_by: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          chapter_id?: string | null
          classroom_id: string
          created_at?: string
          description?: string | null
          file_path?: string | null
          id?: string
          resource_type?: string
          title: string
          uploaded_by: string
          url?: string | null
        }
        Update: {
          chapter_id?: string | null
          classroom_id?: string
          created_at?: string
          description?: string | null
          file_path?: string | null
          id?: string
          resource_type?: string
          title?: string
          uploaded_by?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "classroom_resources_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_resources_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
        ]
      }
      classrooms: {
        Row: {
          created_at: string
          description: string | null
          grade_id: string | null
          house: string | null
          id: string
          join_code: string
          name: string
          owner_id: string
          school_id: string | null
          section: string | null
          subject: string | null
          subject_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          grade_id?: string | null
          house?: string | null
          id?: string
          join_code: string
          name: string
          owner_id: string
          school_id?: string | null
          section?: string | null
          subject?: string | null
          subject_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          grade_id?: string | null
          house?: string | null
          id?: string
          join_code?: string
          name?: string
          owner_id?: string
          school_id?: string | null
          section?: string | null
          subject?: string | null
          subject_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classrooms_grade_id_fkey"
            columns: ["grade_id"]
            isOneToOne: false
            referencedRelation: "school_grades"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classrooms_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classrooms_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          category: string
          color: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string
          duration_hours: number | null
          emoji: string | null
          id: string
          is_featured: boolean
          level: string
          slug: string
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          category: string
          color?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description: string
          duration_hours?: number | null
          emoji?: string | null
          id?: string
          is_featured?: boolean
          level?: string
          slug: string
          sort_order?: number
          title: string
        }
        Update: {
          category?: string
          color?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string
          duration_hours?: number | null
          emoji?: string | null
          id?: string
          is_featured?: boolean
          level?: string
          slug?: string
          sort_order?: number
          title?: string
        }
        Relationships: []
      }
      discussion_posts: {
        Row: {
          author_id: string
          body: string
          classroom_id: string
          created_at: string
          id: string
          parent_id: string | null
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          classroom_id: string
          created_at?: string
          id?: string
          parent_id?: string | null
        }
        Update: {
          author_id?: string
          body?: string
          classroom_id?: string
          created_at?: string
          id?: string
          parent_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "discussion_posts_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discussion_posts_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "discussion_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollments: {
        Row: {
          course_id: string
          enrolled_at: string
          id: string
          progress_percent: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          enrolled_at?: string
          id?: string
          progress_percent?: number
          user_id: string
        }
        Update: {
          course_id?: string
          enrolled_at?: string
          id?: string
          progress_percent?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_results: {
        Row: {
          created_at: string
          exam_id: string
          grade: string | null
          id: string
          marks: number
          remarks: string | null
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          exam_id: string
          grade?: string | null
          id?: string
          marks?: number
          remarks?: string | null
          student_id: string
        }
        Update: {
          created_at?: string
          exam_id?: string
          grade?: string | null
          id?: string
          marks?: number
          remarks?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_results_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
        ]
      }
      exams: {
        Row: {
          classroom_id: string
          created_at: string
          created_by: string
          description: string | null
          duration_minutes: number
          exam_type: string
          id: string
          negative_marking: number
          quiz_id: string | null
          scheduled_at: string | null
          subject_id: string | null
          title: string
          total_marks: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          classroom_id: string
          created_at?: string
          created_by: string
          description?: string | null
          duration_minutes?: number
          exam_type?: string
          id?: string
          negative_marking?: number
          quiz_id?: string | null
          scheduled_at?: string | null
          subject_id?: string | null
          title: string
          total_marks?: number
          updated_at?: string
        }
        Update: {
          classroom_id?: string
          created_at?: string
          created_by?: string
          description?: string | null
          duration_minutes?: number
          exam_type?: string
          id?: string
          negative_marking?: number
          quiz_id?: string | null
          scheduled_at?: string | null
          subject_id?: string | null
          title?: string
          total_marks?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exams_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exams_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exams_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      explanations: {
        Row: {
          content: string
          created_at: string
          id: string
          lesson_id: string | null
          style: string
          topic: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          id?: string
          lesson_id?: string | null
          style: string
          topic: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          lesson_id?: string | null
          style?: string
          topic?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "explanations_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      flashcard_decks: {
        Row: {
          course_id: string | null
          created_at: string
          id: string
          lesson_id: string | null
          note_id: string | null
          source: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          course_id?: string | null
          created_at?: string
          id?: string
          lesson_id?: string | null
          note_id?: string | null
          source?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          course_id?: string | null
          created_at?: string
          id?: string
          lesson_id?: string | null
          note_id?: string | null
          source?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "flashcard_decks_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flashcard_decks_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flashcard_decks_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "notebook_notes"
            referencedColumns: ["id"]
          },
        ]
      }
      flashcards: {
        Row: {
          back: string
          correct_count: number
          created_at: string
          deck_id: string
          due_date: string
          ease: number
          front: string
          hint: string | null
          id: string
          interval_days: number
          last_reviewed_at: string | null
          sort_order: number
          user_id: string
          wrong_count: number
        }
        ComputedFields: never
        Insert: {
          back: string
          correct_count?: number
          created_at?: string
          deck_id: string
          due_date?: string
          ease?: number
          front: string
          hint?: string | null
          id?: string
          interval_days?: number
          last_reviewed_at?: string | null
          sort_order?: number
          user_id: string
          wrong_count?: number
        }
        Update: {
          back?: string
          correct_count?: number
          created_at?: string
          deck_id?: string
          due_date?: string
          ease?: number
          front?: string
          hint?: string | null
          id?: string
          interval_days?: number
          last_reviewed_at?: string | null
          sort_order?: number
          user_id?: string
          wrong_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "flashcards_deck_id_fkey"
            columns: ["deck_id"]
            isOneToOne: false
            referencedRelation: "flashcard_decks"
            referencedColumns: ["id"]
          },
        ]
      }
      homework: {
        Row: {
          attachments: NonNullable<Json>
          chapter_id: string | null
          classroom_id: string
          created_at: string
          created_by: string
          due_at: string | null
          id: string
          instructions: string | null
          max_marks: number
          subject_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attachments?: NonNullable<Json>
          chapter_id?: string | null
          classroom_id: string
          created_at?: string
          created_by: string
          due_at?: string | null
          id?: string
          instructions?: string | null
          max_marks?: number
          subject_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          attachments?: NonNullable<Json>
          chapter_id?: string | null
          classroom_id?: string
          created_at?: string
          created_by?: string
          due_at?: string | null
          id?: string
          instructions?: string | null
          max_marks?: number
          subject_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "homework_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homework_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homework_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      homework_solutions: {
        Row: {
          created_at: string
          file_path: string | null
          file_type: string | null
          final_answer: string | null
          id: string
          question_text: string | null
          solution_markdown: string
          subject: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_path?: string | null
          file_type?: string | null
          final_answer?: string | null
          id?: string
          question_text?: string | null
          solution_markdown?: string
          subject?: string | null
          title?: string
          user_id: string
        }
        Update: {
          created_at?: string
          file_path?: string | null
          file_type?: string | null
          final_answer?: string | null
          id?: string
          question_text?: string | null
          solution_markdown?: string
          subject?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      homework_submissions: {
        Row: {
          ai_feedback: string | null
          content: string | null
          feedback: string | null
          file_path: string | null
          graded_at: string | null
          homework_id: string
          id: string
          marks: number | null
          student_id: string
          submitted_at: string
        }
        ComputedFields: never
        Insert: {
          ai_feedback?: string | null
          content?: string | null
          feedback?: string | null
          file_path?: string | null
          graded_at?: string | null
          homework_id: string
          id?: string
          marks?: number | null
          student_id: string
          submitted_at?: string
        }
        Update: {
          ai_feedback?: string | null
          content?: string | null
          feedback?: string | null
          file_path?: string | null
          graded_at?: string | null
          homework_id?: string
          id?: string
          marks?: number | null
          student_id?: string
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "homework_submissions_homework_id_fkey"
            columns: ["homework_id"]
            isOneToOne: false
            referencedRelation: "homework"
            referencedColumns: ["id"]
          },
        ]
      }
      house_challenges: {
        Row: {
          code: string
          coin_reward: number
          created_at: string
          description: string | null
          id: string
          metric: string
          school_id: string
          target: number
          title: string
          week_start: string
          xp_reward: number
        }
        ComputedFields: never
        Insert: {
          code: string
          coin_reward?: number
          created_at?: string
          description?: string | null
          id?: string
          metric: string
          school_id: string
          target?: number
          title: string
          week_start: string
          xp_reward?: number
        }
        Update: {
          code?: string
          coin_reward?: number
          created_at?: string
          description?: string | null
          id?: string
          metric?: string
          school_id?: string
          target?: number
          title?: string
          week_start?: string
          xp_reward?: number
        }
        Relationships: [
          {
            foreignKeyName: "house_challenges_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      house_points: {
        Row: {
          classroom_id: string | null
          created_at: string
          house: string
          id: string
          points: number
          reason: string
          ref: string | null
          school_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          classroom_id?: string | null
          created_at?: string
          house: string
          id?: string
          points?: number
          reason: string
          ref?: string | null
          school_id: string
          user_id?: string | null
        }
        Update: {
          classroom_id?: string | null
          created_at?: string
          house?: string
          id?: string
          points?: number
          reason?: string
          ref?: string | null
          school_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "house_points_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "house_points_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_bookmarks: {
        Row: {
          created_at: string
          id: string
          label: string
          lesson_id: string
          time_seconds: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label?: string
          lesson_id: string
          time_seconds?: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          lesson_id?: string
          time_seconds?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_bookmarks_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_notes: {
        Row: {
          content: string
          created_at: string
          id: string
          lesson_id: string
          time_seconds: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          id?: string
          lesson_id: string
          time_seconds?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          lesson_id?: string
          time_seconds?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_notes_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_progress: {
        Row: {
          completed_at: string
          id: string
          lesson_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          id?: string
          lesson_id: string
          user_id: string
        }
        Update: {
          completed_at?: string
          id?: string
          lesson_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lessons: {
        Row: {
          content: string
          course_id: string
          created_at: string
          duration_minutes: number | null
          id: string
          sort_order: number
          title: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          content?: string
          course_id: string
          created_at?: string
          duration_minutes?: number | null
          id?: string
          sort_order?: number
          title: string
          video_url?: string | null
        }
        Update: {
          content?: string
          course_id?: string
          created_at?: string
          duration_minutes?: number | null
          id?: string
          sort_order?: number
          title?: string
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lessons_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      library_items: {
        Row: {
          author: string | null
          category: string
          cover_url: string | null
          created_at: string
          description: string | null
          featured: boolean
          id: string
          resource_type: string
          resource_url: string
          school_id: string | null
          tags: string[] | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author?: string | null
          category?: string
          cover_url?: string | null
          created_at?: string
          description?: string | null
          featured?: boolean
          id?: string
          resource_type?: string
          resource_url: string
          school_id?: string | null
          tags?: string[] | null
          title: string
          updated_at?: string
        }
        Update: {
          author?: string | null
          category?: string
          cover_url?: string | null
          created_at?: string
          description?: string | null
          featured?: boolean
          id?: string
          resource_type?: string
          resource_url?: string
          school_id?: string | null
          tags?: string[] | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "library_items_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          }
        ]
      }
      library_saves: {
        Row: {
          created_at: string
          id: string
          item_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "library_saves_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "library_items"
            referencedColumns: ["id"]
          },
        ]
      }
      live_class_messages: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          session_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_class_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      live_class_sessions: {
        Row: {
          classroom_id: string
          created_by: string
          ended_at: string | null
          id: string
          started_at: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          classroom_id: string
          created_by: string
          ended_at?: string | null
          id?: string
          started_at?: string
          status?: string
          title: string
        }
        Update: {
          classroom_id?: string
          created_by?: string
          ended_at?: string | null
          id?: string
          started_at?: string
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_class_sessions_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
        ]
      }
      mind_maps: {
        Row: {
          course_id: string | null
          created_at: string
          data: NonNullable<Json>
          id: string
          lesson_id: string | null
          title: string
          topic: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          course_id?: string | null
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          lesson_id?: string | null
          title: string
          topic: string
          updated_at?: string
          user_id: string
        }
        Update: {
          course_id?: string | null
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          lesson_id?: string | null
          title?: string
          topic?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mind_maps_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mind_maps_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      notebook_notes: {
        Row: {
          color: string
          content: string
          created_at: string
          id: string
          is_pinned: boolean
          tags: string[]
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          content?: string
          created_at?: string
          id?: string
          is_pinned?: boolean
          tags?: string[]
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          color?: string
          content?: string
          created_at?: string
          id?: string
          is_pinned?: boolean
          tags?: string[]
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          link: string | null
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      parent_links: {
        Row: {
          created_at: string
          id: string
          parent_id: string
          status: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          parent_id: string
          status?: string
          student_id: string
        }
        Update: {
          created_at?: string
          id?: string
          parent_id?: string
          status?: string
          student_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          age: number | null
          avatar_url: string | null
          coins: number
          created_at: string
          display_name: string | null
          grade: number | null
          id: string
          last_active_date: string | null
          notify_announcements: boolean
          notify_assignments: boolean
          notify_attendance: boolean
          notify_exams: boolean
          notify_grading: boolean
          preferred_language: string
          streak: number
          time_zone: string
          updated_at: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          age?: number | null
          avatar_url?: string | null
          coins?: number
          created_at?: string
          display_name?: string | null
          grade?: number | null
          id: string
          last_active_date?: string | null
          notify_announcements?: boolean
          notify_assignments?: boolean
          notify_attendance?: boolean
          notify_exams?: boolean
          notify_grading?: boolean
          preferred_language?: string
          streak?: number
          time_zone?: string
          updated_at?: string
          xp?: number
        }
        Update: {
          age?: number | null
          avatar_url?: string | null
          coins?: number
          created_at?: string
          display_name?: string | null
          grade?: number | null
          id?: string
          last_active_date?: string | null
          notify_announcements?: boolean
          notify_assignments?: boolean
          notify_attendance?: boolean
          notify_exams?: boolean
          notify_grading?: boolean
          preferred_language?: string
          streak?: number
          time_zone?: string
          updated_at?: string
          xp?: number
        }
        Relationships: []
      }
      push_tokens: {
        Row: {
          created_at: string
          id: string
          platform: string
          token: string
          updated_at: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          platform?: string
          token: string
          updated_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          platform?: string
          token?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      quiz_attempts: {
        Row: {
          answers: Json | null
          created_at: string
          id: string
          quiz_id: string
          score: number
          time_taken_seconds: number | null
          total: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: Json | null
          created_at?: string
          id?: string
          quiz_id: string
          score: number
          time_taken_seconds?: number | null
          total: number
          user_id: string
        }
        Update: {
          answers?: Json | null
          created_at?: string
          id?: string
          quiz_id?: string
          score?: number
          time_taken_seconds?: number | null
          total?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_attempts_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_questions: {
        Row: {
          blanks: Json | null
          correct_answer: Json | null
          correct_index: number | null
          explanation: string | null
          id: string
          language: string | null
          options: Json | null
          pairs: Json | null
          question: string
          question_type: string
          quiz_id: string
          sort_order: number
          starter_code: string | null
        }
        ComputedFields: never
        Insert: {
          blanks?: Json | null
          correct_answer?: Json | null
          correct_index?: number | null
          explanation?: string | null
          id?: string
          language?: string | null
          options?: Json | null
          pairs?: Json | null
          question: string
          question_type?: string
          quiz_id: string
          sort_order?: number
          starter_code?: string | null
        }
        Update: {
          blanks?: Json | null
          correct_answer?: Json | null
          correct_index?: number | null
          explanation?: string | null
          id?: string
          language?: string | null
          options?: Json | null
          pairs?: Json | null
          question?: string
          question_type?: string
          quiz_id?: string
          sort_order?: number
          starter_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quiz_questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quizzes: {
        Row: {
          coin_reward: number
          course_id: string
          created_at: string
          description: string | null
          id: string
          sort_order: number
          time_limit_seconds: number
          title: string
          xp_reward: number
        }
        ComputedFields: never
        Insert: {
          coin_reward?: number
          course_id: string
          created_at?: string
          description?: string | null
          id?: string
          sort_order?: number
          time_limit_seconds?: number
          title: string
          xp_reward?: number
        }
        Update: {
          coin_reward?: number
          course_id?: string
          created_at?: string
          description?: string | null
          id?: string
          sort_order?: number
          time_limit_seconds?: number
          title?: string
          xp_reward?: number
        }
        Relationships: [
          {
            foreignKeyName: "quizzes_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      revision_notes: {
        Row: {
          course_id: string | null
          created_at: string
          exam_notes: string
          formulas: NonNullable<Json>
          id: string
          key_points: NonNullable<Json>
          lesson_id: string | null
          summary: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          course_id?: string | null
          created_at?: string
          exam_notes?: string
          formulas?: NonNullable<Json>
          id?: string
          key_points?: NonNullable<Json>
          lesson_id?: string | null
          summary?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          course_id?: string | null
          created_at?: string
          exam_notes?: string
          formulas?: NonNullable<Json>
          id?: string
          key_points?: NonNullable<Json>
          lesson_id?: string | null
          summary?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "revision_notes_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revision_notes_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      reward_claims: {
        Row: {
          created_at: string
          day: string
          id: string
          kind: string
          result: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day?: string
          id?: string
          kind: string
          result?: NonNullable<Json>
          user_id: string
        }
        Update: {
          created_at?: string
          day?: string
          id?: string
          kind?: string
          result?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      reward_events: {
        Row: {
          action: string
          coins: number
          created_at: string
          id: string
          meta: NonNullable<Json>
          ref: string | null
          user_id: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          action: string
          coins?: number
          created_at?: string
          id?: string
          meta?: NonNullable<Json>
          ref?: string | null
          user_id: string
          xp?: number
        }
        Update: {
          action?: string
          coins?: number
          created_at?: string
          id?: string
          meta?: NonNullable<Json>
          ref?: string | null
          user_id?: string
          xp?: number
        }
        Relationships: []
      }
      school_achievements: {
        Row: {
          classroom_id: string | null
          created_at: string
          detail: string | null
          emoji: string
          house: string | null
          id: string
          kind: string
          ref: string | null
          school_id: string
          title: string
          user_id: string | null
          xp: number
        }
        ComputedFields: never
        Insert: {
          classroom_id?: string | null
          created_at?: string
          detail?: string | null
          emoji?: string
          house?: string | null
          id?: string
          kind: string
          ref?: string | null
          school_id: string
          title: string
          user_id?: string | null
          xp?: number
        }
        Update: {
          classroom_id?: string | null
          created_at?: string
          detail?: string | null
          emoji?: string
          house?: string | null
          id?: string
          kind?: string
          ref?: string | null
          school_id?: string
          title?: string
          user_id?: string | null
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "school_achievements_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_achievements_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_grades: {
        Row: {
          created_at: string
          grade_level: number
          id: string
          school_id: string
          stream: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grade_level: number
          id?: string
          school_id: string
          stream?: string | null
        }
        Update: {
          created_at?: string
          grade_level?: number
          id?: string
          school_id?: string
          stream?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_grades_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_members: {
        Row: {
          approved: boolean
          created_at: string
          id: string
          role: string
          school_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          created_at?: string
          id?: string
          role?: string
          school_id: string
          user_id: string
        }
        Update: {
          approved?: boolean
          created_at?: string
          id?: string
          role?: string
          school_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_members_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      schools: {
        Row: {
          academic_year: string
          board: string
          city: string | null
          country: string | null
          created_at: string
          id: string
          logo_url: string | null
          motto: string | null
          name: string
          owner_id: string
          state: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_year?: string
          board?: string
          city?: string | null
          country?: string | null
          created_at?: string
          id?: string
          logo_url?: string | null
          motto?: string | null
          name: string
          owner_id: string
          state?: string | null
          updated_at?: string
        }
        Update: {
          academic_year?: string
          board?: string
          city?: string | null
          country?: string | null
          created_at?: string
          id?: string
          logo_url?: string | null
          motto?: string | null
          name?: string
          owner_id?: string
          state?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      shop_items: {
        Row: {
          code: string
          created_at: string
          description: string | null
          emoji: string | null
          id: string
          kind: string
          min_level: number
          name: string
          payload: NonNullable<Json>
          price_coins: number
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          description?: string | null
          emoji?: string | null
          id?: string
          kind: string
          min_level?: number
          name: string
          payload?: NonNullable<Json>
          price_coins?: number
          sort_order?: number
        }
        Update: {
          code?: string
          created_at?: string
          description?: string | null
          emoji?: string | null
          id?: string
          kind?: string
          min_level?: number
          name?: string
          payload?: NonNullable<Json>
          price_coins?: number
          sort_order?: number
        }
        Relationships: []
      }
      study_plans: {
        Row: {
          created_at: string
          daily_minutes: number
          exam_date: string | null
          goal: string | null
          id: string
          is_active: boolean
          study_days: number[]
          subject: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          daily_minutes?: number
          exam_date?: string | null
          goal?: string | null
          id?: string
          is_active?: boolean
          study_days?: number[]
          subject?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          daily_minutes?: number
          exam_date?: string | null
          goal?: string | null
          id?: string
          is_active?: boolean
          study_days?: number[]
          subject?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      study_tasks: {
        Row: {
          completed_at: string | null
          created_at: string
          detail: string | null
          estimated_minutes: number
          id: string
          plan_id: string
          rescheduled_count: number
          scheduled_date: string
          sort_order: number
          title: string
          topic: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          detail?: string | null
          estimated_minutes?: number
          id?: string
          plan_id: string
          rescheduled_count?: number
          scheduled_date: string
          sort_order?: number
          title: string
          topic?: string | null
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          detail?: string | null
          estimated_minutes?: number
          id?: string
          plan_id?: string
          rescheduled_count?: number
          scheduled_date?: string
          sort_order?: number
          title?: string
          topic?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_tasks_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "study_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      subjects: {
        Row: {
          book_title: string | null
          book_url: string | null
          created_at: string
          emoji: string | null
          grade_id: string
          id: string
          is_custom: boolean
          is_enabled: boolean
          name: string
          school_id: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          book_title?: string | null
          book_url?: string | null
          created_at?: string
          emoji?: string | null
          grade_id: string
          id?: string
          is_custom?: boolean
          is_enabled?: boolean
          name: string
          school_id: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          book_title?: string | null
          book_url?: string | null
          created_at?: string
          emoji?: string | null
          grade_id?: string
          id?: string
          is_custom?: boolean
          is_enabled?: boolean
          name?: string
          school_id?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subjects_grade_id_fkey"
            columns: ["grade_id"]
            isOneToOne: false
            referencedRelation: "school_grades"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subjects_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      twin_insights: {
        Row: {
          confidence: number
          created_at: string
          focus: number
          forgetting_risks: NonNullable<Json>
          headline: string
          id: string
          memory: number
          next_actions: NonNullable<Json>
          project_ideas: NonNullable<Json>
          signals: NonNullable<Json>
          speed: number
          strengths: NonNullable<Json>
          summary: string
          user_id: string
          weaknesses: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          confidence?: number
          created_at?: string
          focus?: number
          forgetting_risks?: NonNullable<Json>
          headline: string
          id?: string
          memory?: number
          next_actions?: NonNullable<Json>
          project_ideas?: NonNullable<Json>
          signals?: NonNullable<Json>
          speed?: number
          strengths?: NonNullable<Json>
          summary: string
          user_id: string
          weaknesses?: NonNullable<Json>
        }
        Update: {
          confidence?: number
          created_at?: string
          focus?: number
          forgetting_risks?: NonNullable<Json>
          headline?: string
          id?: string
          memory?: number
          next_actions?: NonNullable<Json>
          project_ideas?: NonNullable<Json>
          signals?: NonNullable<Json>
          speed?: number
          strengths?: NonNullable<Json>
          summary?: string
          user_id?: string
          weaknesses?: NonNullable<Json>
        }
        Relationships: []
      }
      twin_memories: {
        Row: {
          content: string
          created_at: string
          id: string
          kind: string
          topic: string | null
          user_id: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          kind?: string
          topic?: string | null
          user_id: string
          weight?: number
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          kind?: string
          topic?: string | null
          user_id?: string
          weight?: number
        }
        Relationships: []
      }
      user_badges: {
        Row: {
          badge_code: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          badge_code: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          badge_code?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      user_challenges: {
        Row: {
          claimed_at: string | null
          code: string
          coin_reward: number
          created_at: string
          day: string
          id: string
          metric: string
          progress: number
          target: number
          title: string
          user_id: string
          xp_reward: number
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string | null
          code: string
          coin_reward?: number
          created_at?: string
          day?: string
          id?: string
          metric: string
          progress?: number
          target?: number
          title: string
          user_id: string
          xp_reward?: number
        }
        Update: {
          claimed_at?: string | null
          code?: string
          coin_reward?: number
          created_at?: string
          day?: string
          id?: string
          metric?: string
          progress?: number
          target?: number
          title?: string
          user_id?: string
          xp_reward?: number
        }
        Relationships: []
      }
      user_items: {
        Row: {
          created_at: string
          id: string
          item_id: string
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_id: string
          source?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string
          source?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "shop_items"
            referencedColumns: ["id"]
          },
        ]
      }
      user_loadout: {
        Row: {
          avatar: string | null
          effect: string | null
          frame: string | null
          pet: string | null
          theme: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar?: string | null
          effect?: string | null
          frame?: string | null
          pet?: string | null
          theme?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar?: string | null
          effect?: string | null
          frame?: string | null
          pet?: string | null
          theme?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      whiteboards: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          id: string
          thumbnail: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          thumbnail?: string | null
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          thumbnail?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      quiz_questions_safe: {
        Row: {
          id: string | null
          language: string | null
          match_options: Json | null
          options: Json | null
          pairs: Json | null
          question: string | null
          question_type: string | null
          quiz_id: string | null
          sort_order: number | null
          starter_code: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string | null
          language?: string | null
          match_options?: never
          options?: Json | null
          pairs?: never
          question?: string | null
          question_type?: string | null
          quiz_id?: string | null
          sort_order?: number | null
          starter_code?: string | null
        }
        Update: {
          id?: string | null
          language?: string | null
          match_options?: never
          options?: Json | null
          pairs?: never
          question?: string | null
          question_type?: string | null
          quiz_id?: string | null
          sort_order?: number | null
          starter_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quiz_questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      audience_for_student: { Args: { _student_id: string }; Returns: string[] }
      delete_my_trashed_course: {
        Args: { _course_id: string }
        Returns: undefined
      }
      ensure_house_challenges: {
        Args: { _school_id: string }
        Returns: {
          code: string
          coin_reward: number
          created_at: string
          description: string | null
          id: string
          metric: string
          school_id: string
          target: number
          title: string
          week_start: string
          xp_reward: number
        }[]
        SetofOptions: {
          from: "*"
          to: "house_challenges"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_house_standings: {
        Args: { _school_id: string; _week_start?: string }
        Returns: {
          house: string
          members: number
          points: number
          week_points: number
        }[]
      }
      get_leaderboard: {
        Args: { _limit?: number; _quiz_id?: string }
        Returns: {
          attempts_count: number
          avatar_url: string
          best_score_pct: number
          display_name: string
          streak: number
          total_xp: number
          user_id: string
        }[]
      }
      get_school_leaderboard: {
        Args: { _limit?: number; _school_id: string }
        Returns: {
          avatar_url: string
          class_xp: number
          classrooms: number
          display_name: string
          house: string
          streak: number
          total_xp: number
          user_id: string
        }[]
      }
      has_school_role: {
        Args: { _role: string; _school_id: string; _user_id: string }
        Returns: boolean
      }
      house_challenge_progress: {
        Args: { _school_id: string; _week_start?: string }
        Returns: {
          code: string
          house: string
          progress: number
        }[]
      }
      is_classroom_member: {
        Args: { _classroom_id: string; _user_id: string }
        Returns: boolean
      }
      is_classroom_owner: {
        Args: { _classroom_id: string; _user_id: string }
        Returns: boolean
      }
      is_classroom_teacher: {
        Args: { _classroom_id: string; _user_id: string }
        Returns: boolean
      }
      is_parent_of: {
        Args: { _parent_id: string; _student_id: string }
        Returns: boolean
      }
      is_school_member: {
        Args: { _school_id: string; _user_id: string }
        Returns: boolean
      }
      lookup_classroom_by_join_code: {
        Args: { _join_code: string }
        Returns: {
          id: string
          school_id: string
        }[]
      }
      purge_expired_courses: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      push_notify: {
        Args: {
          _body: string
          _link: string
          _title: string
          _user_ids: string[]
        }
        Returns: undefined
      }
      reset_course_progress: { Args: { _course_id: string }; Returns: number }
      submit_quiz_attempt: {
        Args: {
          _answers: Json
          _quiz_id: string
          _time_taken_seconds: number
          _user_id: string
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
