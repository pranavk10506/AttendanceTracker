-- 1. Create public.users if it doesn't exist
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id),
  email TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('mentor', 'student')),
  student_id INTEGER REFERENCES public.students(id),
  display_name TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

-- 2. Enable RLS
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- 3. Fix auth trigger
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
DECLARE
  v_student_id INTEGER;
BEGIN
  SELECT id INTO v_student_id FROM public.students WHERE email = new.email;

  INSERT INTO public.users (id, email, role, display_name, student_id)
  VALUES (
    new.id,
    new.email,
    COALESCE(new.raw_user_meta_data->>'role', 'student'),
    COALESCE(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)),
    COALESCE((new.raw_user_meta_data->>'student_id')::integer, v_student_id)
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    student_id = EXCLUDED.student_id;
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Recreate the trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 5. Fix any existing auth.users that don't have a public.users row
INSERT INTO public.users (id, email, role, display_name, student_id)
SELECT 
  au.id, 
  au.email, 
  'student', 
  split_part(au.email, '@', 1),
  s.id
FROM auth.users au
LEFT JOIN public.students s ON s.email = au.email
WHERE NOT EXISTS (
  SELECT 1 FROM public.users pu WHERE pu.id = au.id
);

-- 6. Update existing rows if student_id is null
UPDATE public.users u
SET student_id = s.id
FROM public.students s
WHERE u.email = s.email AND u.student_id IS NULL;

