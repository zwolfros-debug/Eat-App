// Public values only. The publishable key is designed to be used in the browser;
// all data access is protected by Row Level Security in the database.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://nvvofnrsjfqmwxnhwxns.supabase.co';
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_ldK13I-NhXVMyRNyX3FfRg_TCCDYQ8q';
export const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || 'BP6iSWiDz1jeWWW3rdpfJuzOswrx2LNkTuSmO6FuHyKc6hJ_5ICdZ1ZYhuB-IAb-X2oC50pW9I2rYZzGTdfWHcM';
export const TIMEZONE = 'Europe/Vienna';
