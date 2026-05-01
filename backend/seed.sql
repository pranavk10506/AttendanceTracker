-- Clear existing data
TRUNCATE public.attendance, public.materials, public.sessions, public.students, public.users, public.import_log CASCADE;

-- Insert 10 students (Realistic Indian Names & USNs)
INSERT INTO students (id, name, usn, email, branch_code, batch) VALUES
(1, 'Alice Sharma', '4SH24CS001', '4SH24CS001@forge.local', 'CS', '2024-2028'),
(2, 'Bob Deshmukh', '4SH24CS002', '4SH24CS002@forge.local', 'AI', '2024-2028'),
(3, 'Charlie Iyer', '4SH24CS003', '4SH24CS003@forge.local', 'IS', '2024-2028'),
(4, 'David Gounder', '4SH24CS004', '4SH24CS004@forge.local', 'CS', '2024-2028'),
(5, 'Eva Kulkarni', '4SH24CS005', '4SH24CS005@forge.local', 'AI', '2024-2028'),
(6, 'Frank Reddy', '4SH24CS006', '4SH24CS006@forge.local', 'IS', '2024-2028'),
(7, 'Grace Patil', '4SH24CS007', '4SH24CS007@forge.local', 'CS', '2024-2028'),
(8, 'Henry Menon', '4SH24CS008', '4SH24CS008@forge.local', 'AI', '2024-2028'),
(9, 'Ivy Singh', '4SH24CS009', '4SH24CS009@forge.local', 'IS', '2024-2028'),
(10, 'Jack Rao', '4SH24CS010', '4SH24CS010@forge.local', 'CS', '2024-2028');

-- Reset identity sequences
SELECT setval('students_id_seq', (SELECT max(id) FROM students));

-- Insert 5 sessions (Month 4-6 topics)
INSERT INTO sessions (id, date, topic, month_number, duration_hours, session_type) VALUES
(1, '2025-08-04', '8-Layer AI Stack', 4, 2.0, 'offline'),
(2, '2025-08-11', 'ReAct Agent Pattern', 4, 2.0, 'offline'),
(3, '2025-08-18', 'pgvector RAG', 4, 2.0, 'offline'),
(4, '2025-08-25', 'Tiered Autonomy Multi-Agent', 4, 2.0, 'offline'),
(5, '2025-09-01', 'LLM Fine-tuning Basics', 5, 2.0, 'offline');

SELECT setval('sessions_id_seq', (SELECT max(id) FROM sessions));

-- Insert attendance data (Realistic distribution: 70-90%)
INSERT INTO attendance (student_id, session_id, present, marked_by) VALUES
(1, 1, true, 'nischay@theboringpeople.in'), (2, 1, true, 'nischay@theboringpeople.in'), (3, 1, false, 'nischay@theboringpeople.in'), (4, 1, true, 'nischay@theboringpeople.in'), (5, 1, true, 'nischay@theboringpeople.in'),
(1, 2, true, 'nischay@theboringpeople.in'), (2, 2, false, 'nischay@theboringpeople.in'), (3, 2, true, 'nischay@theboringpeople.in'), (4, 2, true, 'nischay@theboringpeople.in'), (5, 2, true, 'nischay@theboringpeople.in'),
(1, 3, true, 'nischay@theboringpeople.in'), (2, 3, true, 'nischay@theboringpeople.in'), (3, 3, true, 'nischay@theboringpeople.in'), (4, 3, false, 'nischay@theboringpeople.in'), (5, 3, true, 'nischay@theboringpeople.in'),
(1, 4, false, 'nischay@theboringpeople.in'), (2, 4, true, 'nischay@theboringpeople.in'), (3, 4, true, 'nischay@theboringpeople.in'), (4, 4, true, 'nischay@theboringpeople.in'), (5, 4, true, 'nischay@theboringpeople.in'),
(1, 5, true, 'nischay@theboringpeople.in'), (2, 5, true, 'nischay@theboringpeople.in'), (3, 5, true, 'nischay@theboringpeople.in'), (4, 5, true, 'nischay@theboringpeople.in'), (5, 5, true, 'nischay@theboringpeople.in');

-- Insert 2 materials
INSERT INTO materials (session_id, title, type, url) VALUES
(1, 'AI Stack Overview Slides', 'slides', 'https://example.com/ai-stack-slides'),
(1, 'Session Recording', 'recording', 'https://youtube.com/ai-stack-recording');

-- Insert past import_log entries
INSERT INTO import_log (filename, uploaded_by, total_rows, imported_rows, skipped_rows, status) VALUES
('month4_initial.csv', 'nischay@theboringpeople.in', 50, 48, 2, 'completed'),
('legacy_data.csv', 'varun@theboringpeople.in', 100, 100, 0, 'completed');
