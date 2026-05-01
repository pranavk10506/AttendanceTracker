-- Fix student_id links for any manually created users
UPDATE public.users u
SET student_id = s.id
FROM public.students s
WHERE u.email = s.email AND u.student_id IS NULL;

-- Fix the auth trigger to automatically find the student_id by email
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
DECLARE
  v_student_id INTEGER;
BEGIN
  -- Try to find a matching student by email
  SELECT id INTO v_student_id FROM public.students WHERE email = new.email;

  INSERT INTO public.users (id, email, role, display_name, student_id)
  VALUES (
    new.id,
    new.email,
    COALESCE(new.raw_user_meta_data->>'role', 'student'),
    COALESCE(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)),
    COALESCE((new.raw_user_meta_data->>'student_id')::integer, v_student_id)
  );
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
