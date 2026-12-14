import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://hsknxbdppbhiawxhmwbg.supabase.co.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_snSc3D...';

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);
