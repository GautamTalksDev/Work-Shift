/**
 * Project spec shape (from founder pipeline / launched_projects.payload).
 */
export interface ProjectSpec {
  name: string;
  tagline?: string;
  problem?: string;
  audience?: string;
  features?: string[];
  pricing_tier?: string;
  launch_copy?: string;
}

export interface ProjectWithSpec {
  id: string;
  session_id: string;
  name: string;
  payload: ProjectSpec & { status?: string; social_metrics?: unknown };
  created_at: string;
}
