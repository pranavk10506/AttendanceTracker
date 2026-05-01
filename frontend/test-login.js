import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://gdlxgrkuxiswbjeunexq.supabase.co';
const supabaseKey = 'sb_publishable_S-E2RJkHmBz4bNtbPN_0SA_Da-EeLZx';

const supabase = createClient(supabaseUrl, supabaseKey);

async function testLogin() {
  console.log('Testing login...');
  const { data, error } = await supabase.auth.signInWithPassword({
    email: '4SH24CS001@forge.local',
    password: '4SH24CS001'
  });

  if (error) {
    console.error('Login Failed:', error.message);
  } else {
    console.log('Login Success:', data.user.email);
  }
}

testLogin();
