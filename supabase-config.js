
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://hsknxbdppbhiawxhmwbg.supabase.co';

const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_snSc3Ddo4rp6Jxlq-SnrKw_oJs-0QAu';

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  }
);

