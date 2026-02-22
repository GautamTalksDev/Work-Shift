/**
 * Test setup: set minimal env so config loads (API tests use buildApp with real config).
 */
process.env["SUPABASE_URL"] = process.env["SUPABASE_URL"] ?? "https://test.supabase.co";
process.env["SUPABASE_ANON_KEY"] =
  process.env["SUPABASE_ANON_KEY"] ?? "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test";
