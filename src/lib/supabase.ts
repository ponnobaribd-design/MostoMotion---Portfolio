import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Project, Category, UserProfile, WebsiteContentItem, SocialLinkItem } from '../types/cms';

const supabaseUrl = (
  import.meta.env.VITE_SUPABASE_URL || 'https://emoobsjcwvpsoiwebkawp.supabase.co'
).trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured = (): boolean => {
  return Boolean(
    supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('https://') &&
    supabaseUrl.includes('.supabase.co') &&
    supabaseUrl !== 'https://your-project-id.supabase.co' &&
    supabaseAnonKey !== 'your-anon-public-key' &&
    supabaseAnonKey.length > 20
  );
};

// Create client or fallback safe client
export const supabase: SupabaseClient = isSupabaseConfigured()
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : createClient('https://placeholder-project.supabase.co', 'placeholder-anon-key-01234567890123456789012345', {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

/**
 * Data access helpers with fallback handling
 */
export async function fetchPublishedProjects(): Promise<Project[]> {
  if (!isSupabaseConfigured()) {
    return [];
  }

  const { data, error } = await supabase
    .from('projects')
    .select(`
      *,
      category:categories!projects_category_id_fkey(*)
    `)
    .eq('is_published', true)
    .eq('status', 'published')
    .is('archived_at', null)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) {
    console.warn('[Supabase] fetchPublishedProjects error:', error.message);
    return [];
  }

  return (data as Project[]) || [];
}

export async function fetchAllCategories(includeInactive = false): Promise<Category[]> {
  if (!isSupabaseConfigured()) {
    return [];
  }

  let query = supabase
    .from('categories')
    .select('*')
    .order('sort_order', { ascending: true });

  if (!includeInactive) {
    query = query.eq('is_active', true);
  }

  const { data, error } = await query;

  if (error) {
    console.warn('[Supabase] fetchAllCategories error:', error.message);
    return [];
  }

  // Build hierarchical category tree (parent -> subcategories)
  const allCategories = (data as Category[]) || [];
  const parents = allCategories.filter((c) => !c.parent_id);
  const children = allCategories.filter((c) => c.parent_id);

  parents.forEach((p) => {
    p.subcategories = children
      .filter((c) => c.parent_id === p.id)
      .sort((a, b) => a.sort_order - b.sort_order);
  });

  return parents;
}

export async function fetchAdminProjects(): Promise<Project[]> {
  if (!isSupabaseConfigured()) return [];

  const { data, error } = await supabase
    .from('projects')
    .select(`
      *,
      category:categories!projects_category_id_fkey(*)
    `)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data as Project[]) || [];
}

export async function fetchModeratorSubmissions(userId: string): Promise<Project[]> {
  if (!isSupabaseConfigured()) return [];

  const { data, error } = await supabase
    .from('projects')
    .select(`
      *,
      category:categories!projects_category_id_fkey(*)
    `)
    .eq('submitted_by', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data as Project[]) || [];
}

export async function fetchWebsiteContent(): Promise<Record<string, WebsiteContentItem>> {
  if (!isSupabaseConfigured()) return {};

  const { data, error } = await supabase
    .from('website_content')
    .select('*');

  if (error) {
    console.warn('[Supabase] fetchWebsiteContent error:', error.message);
    return {};
  }

  const map: Record<string, WebsiteContentItem> = {};
  (data as WebsiteContentItem[] || []).forEach((item) => {
    map[item.content_key] = item;
  });
  return map;
}

export async function fetchSocialLinks(includeInactive = false): Promise<SocialLinkItem[]> {
  if (!isSupabaseConfigured()) return [];

  let query = supabase
    .from('social_links')
    .select('*')
    .order('sort_order', { ascending: true });

  if (!includeInactive) {
    query = query.eq('is_active', true);
  }

  const { data, error } = await query;

  if (error) {
    console.warn('[Supabase] fetchSocialLinks error:', error.message);
    return [];
  }

  return (data as SocialLinkItem[]) || [];
}

export async function getUserProfile(userId: string): Promise<UserProfile | null> {
  if (!isSupabaseConfigured()) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error) {
    console.warn('[Supabase] getUserProfile error:', error.message);
    return null;
  }

  return data as UserProfile;
}

