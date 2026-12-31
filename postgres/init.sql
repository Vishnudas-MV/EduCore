CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS analytics_student_snapshots (
  id SERIAL PRIMARY KEY,
  institution_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  student_name TEXT NOT NULL,
  class_name TEXT,
  attendance_rate NUMERIC(5,2) NOT NULL DEFAULT 100,
  average_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  missing_assignments INT NOT NULL DEFAULT 0,
  risk_level TEXT NOT NULL DEFAULT 'low',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (institution_id, student_id)
);

CREATE TABLE IF NOT EXISTS rag_chunks (
  id SERIAL PRIMARY KEY,
  institution_id TEXT NOT NULL,
  doc_id TEXT NOT NULL,
  title TEXT NOT NULL,
  visibility TEXT NOT NULL DEFAULT 'all',
  chunk_index INT NOT NULL,
  content TEXT NOT NULL,
  embedding vector(768),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rag_chunks_inst ON rag_chunks (institution_id, visibility);
CREATE INDEX IF NOT EXISTS idx_analytics_inst ON analytics_student_snapshots (institution_id, risk_level);
