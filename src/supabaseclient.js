import { createClient } from "@supabase/supabase-js";

const supabaseUrl = "https://gdnjyiseaqfjafjxfzku.supabase.co";
const supabaseKey = "sb_publishable_YeAerLM6jg7L76ViQNUw9w_eQPVybg2";

export const supabase = createClient(supabaseUrl, supabaseKey);
