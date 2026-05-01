-- 1. Mentors have full access to everything
-- We assume mentors are users with role = 'mentor' in public.users

-- Policy helper: is_mentor()
CREATE OR REPLACE FUNCTION public.is_mentor()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid() AND role = 'mentor'
  );
$$ LANGUAGE sql SECURITY DEFINER;

-- STUDENTS TABLE
CREATE POLICY "Mentors have full access to students"
  ON public.students FOR ALL
  TO authenticated
  USING (is_mentor())
  WITH CHECK (is_mentor());

CREATE POLICY "Students can view their own record"
  ON public.students FOR SELECT
  TO authenticated
  USING (
    id = (SELECT student_id FROM public.users WHERE id = auth.uid())
  );

-- SESSIONS TABLE
CREATE POLICY "Mentors have full access to sessions"
  ON public.sessions FOR ALL
  TO authenticated
  USING (is_mentor())
  WITH CHECK (is_mentor());

CREATE POLICY "Students can view all sessions"
  ON public.sessions FOR SELECT
  TO authenticated
  USING (true);

-- ATTENDANCE TABLE
CREATE POLICY "Mentors have full access to attendance"
  ON public.attendance FOR ALL
  TO authenticated
  USING (is_mentor())
  WITH CHECK (is_mentor());

CREATE POLICY "Students can view their own attendance"
  ON public.attendance FOR SELECT
  TO authenticated
  USING (
    student_id = (SELECT student_id FROM public.users WHERE id = auth.uid())
  );

-- MATERIALS TABLE
CREATE POLICY "Mentors have full access to materials"
  ON public.materials FOR ALL
  TO authenticated
  USING (is_mentor())
  WITH CHECK (is_mentor());

CREATE POLICY "Students can view all materials"
  ON public.materials FOR SELECT
  TO authenticated
  USING (true);

-- IMPORT_LOG TABLE
CREATE POLICY "Mentors have full access to import_log"
  ON public.import_log FOR ALL
  TO authenticated
  USING (is_mentor())
  WITH CHECK (is_mentor());

-- USERS TABLE
CREATE POLICY "Users can view their own profile"
  ON public.users FOR SELECT
  TO authenticated
  USING (id = auth.uid());

CREATE POLICY "Mentors can view all user profiles"
  ON public.users FOR SELECT
  TO authenticated
  USING (is_mentor());

-- AUTH TRIGGER (Standard Supabase Auth -> Public Users)
-- Note: This creates a public.users row when a user signs up via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.users (id, email, role, display_name, student_id)
  VALUES (
    new.id,
    new.email,
    COALESCE(new.raw_user_meta_data->>'role', 'student'),
    COALESCE(new.raw_user_meta_data->>'display_name', new.email),
    (new.raw_user_meta_data->>'student_id')::integer
  );
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
