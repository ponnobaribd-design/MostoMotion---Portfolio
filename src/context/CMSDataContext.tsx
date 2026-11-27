import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  Project,
  Category,
  ProjectStatus,
  CMSAspectRatio,
  MediaType,
  MediaSourceType,
  WebsiteContentItem,
  SocialLinkItem,
} from '../types/cms';
import {
  supabase,
  isSupabaseConfigured,
  fetchPublishedProjects,
  fetchAllCategories,
  fetchAdminProjects,
  fetchModeratorSubmissions,
  fetchWebsiteContent,
  fetchSocialLinks,
} from '../lib/supabase';
import { useAuth } from './AuthContext';
import { GALLERY_ITEMS } from '../components/galleryData';
import { PERSONAL_INFO, SERVICES, SKILLS, REVIEWS } from '../constants';
import { parseMediaUrl, isValidUrl } from '../lib/mediaAdapter';

interface CMSDataContextType {
  categories: Category[];
  projects: Project[];
  publishedProjects: Project[];
  pendingProjects: Project[];
  archivedProjects: Project[];
  websiteContent: Record<string, WebsiteContentItem>;
  socialLinks: SocialLinkItem[];
  activeSocialLinks: SocialLinkItem[];
  isLoading: boolean;
  isDraftPreviewMode: boolean;
  setIsDraftPreviewMode: (enabled: boolean) => void;
  getSectionContent: <T = Record<string, any>>(key: string) => T;
  refreshData: () => Promise<void>;

  // Project Actions
  createProject: (projectData: Partial<Project>) => Promise<{ success: boolean; error?: string; project?: Project }>;
  updateProject: (id: string, updates: Partial<Project>) => Promise<{ success: boolean; error?: string }>;
  updateModeratorSubmission: (id: string, updates: Partial<Project>) => Promise<{ success: boolean; error?: string }>;
  deleteProject: (id: string) => Promise<{ success: boolean; error?: string }>;
  archiveProject: (id: string) => Promise<{ success: boolean; error?: string }>;
  restoreProject: (id: string) => Promise<{ success: boolean; error?: string }>;
  reorderProject: (id: string, direction: 'up' | 'down') => Promise<{ success: boolean; error?: string }>;
  duplicateProject: (id: string) => Promise<{ success: boolean; error?: string }>;
  approveProject: (id: string) => Promise<{ success: boolean; error?: string }>;
  rejectProject: (id: string, reason?: string) => Promise<{ success: boolean; error?: string }>;
  togglePublish: (id: string) => Promise<{ success: boolean; error?: string }>;
  toggleFeatured: (id: string) => Promise<{ success: boolean; error?: string }>;

  // Category Actions
  createCategory: (catData: Partial<Category>) => Promise<{ success: boolean; error?: string }>;
  updateCategory: (id: string, updates: Partial<Category>) => Promise<{ success: boolean; error?: string }>;
  deleteCategory: (id: string) => Promise<{ success: boolean; error?: string }>;
  reorderCategory: (id: string, direction: 'up' | 'down') => Promise<{ success: boolean; error?: string }>;

  // Website Content Actions (Admin only)
  saveWebsiteContentDraft: (key: string, draftValue: Record<string, any>) => Promise<{ success: boolean; error?: string }>;
  publishWebsiteContent: (key: string, valueToPublish?: Record<string, any>) => Promise<{ success: boolean; error?: string }>;
  revertWebsiteContentDraft: (key: string) => Promise<{ success: boolean; error?: string }>;

  // Social Links Actions (Admin only)
  createSocialLink: (linkData: Partial<SocialLinkItem>) => Promise<{ success: boolean; error?: string }>;
  updateSocialLink: (id: string, updates: Partial<SocialLinkItem>) => Promise<{ success: boolean; error?: string }>;
  deleteSocialLink: (id: string) => Promise<{ success: boolean; error?: string }>;
  reorderSocialLink: (id: string, direction: 'up' | 'down') => Promise<{ success: boolean; error?: string }>;
}

const CMSDataContext = createContext<CMSDataContextType | undefined>(undefined);

// Generate default local fallback categories matching exact prompt requirement
export const SEED_CATEGORIES: Category[] = [
  {
    id: 'cat-motion',
    name: 'Motion Graphics',
    slug: 'motion-graphics',
    parent_id: null,
    description: 'Dynamic 2D/3D animation, commercials, and brand identities.',
    sort_order: 1,
    is_active: true,
    subcategories: [
      { id: 'sub-motion-1', name: 'Restaurant Ads', slug: 'motion-restaurant-ads', parent_id: 'cat-motion', description: null, sort_order: 1, is_active: true },
      { id: 'sub-motion-2', name: 'Promotional / Commercial Video', slug: 'motion-promotional-commercial', parent_id: 'cat-motion', description: null, sort_order: 2, is_active: true },
      { id: 'sub-motion-3', name: 'Before / After', slug: 'motion-before-after', parent_id: 'cat-motion', description: null, sort_order: 3, is_active: true },
      { id: 'sub-motion-4', name: 'Logo & Title Animation', slug: 'motion-logo-title-animation', parent_id: 'cat-motion', description: null, sort_order: 4, is_active: true },
    ],
  },
  {
    id: 'cat-video',
    name: 'Video Editing',
    slug: 'video-editing',
    parent_id: null,
    description: 'High-retention pacing, narrative flow, sound design, and color grading.',
    sort_order: 2,
    is_active: true,
    subcategories: [
      { id: 'sub-video-1', name: 'Podcast Editing', slug: 'video-podcast-editing', parent_id: 'cat-video', description: null, sort_order: 1, is_active: true },
      { id: 'sub-video-2', name: 'Short-form Content', slug: 'video-short-form-content', parent_id: 'cat-video', description: null, sort_order: 2, is_active: true },
      { id: 'sub-video-3', name: 'Before / After', slug: 'video-before-after', parent_id: 'cat-video', description: null, sort_order: 3, is_active: true },
      { id: 'sub-video-4', name: 'Educational Content', slug: 'video-educational-content', parent_id: 'cat-video', description: null, sort_order: 4, is_active: true },
      { id: 'sub-video-5', name: 'Restaurant Ads', slug: 'video-restaurant-ads', parent_id: 'cat-video', description: null, sort_order: 5, is_active: true },
    ],
  },
  {
    id: 'cat-graphic',
    name: 'Graphic Design',
    slug: 'graphic-design',
    parent_id: null,
    description: 'Social creatives, high-CTR YouTube thumbnails, and concept art.',
    sort_order: 3,
    is_active: true,
    subcategories: [
      { id: 'sub-graphic-1', name: 'Social Media Creatives', slug: 'graphic-social-media-creatives', parent_id: 'cat-graphic', description: null, sort_order: 1, is_active: true },
      { id: 'sub-graphic-2', name: 'YouTube Thumbnails', slug: 'graphic-youtube-thumbnails', parent_id: 'cat-graphic', description: null, sort_order: 2, is_active: true },
      { id: 'sub-graphic-3', name: 'AI Generated Concept Art', slug: 'graphic-ai-generated-concept-art', parent_id: 'cat-graphic', description: null, sort_order: 3, is_active: true },
    ],
  },
];

// Map GALLERY_ITEMS to initial Project array
export const SEED_PROJECTS: Project[] = GALLERY_ITEMS.map((item, idx) => {
  let matchedSubId = 'sub-motion-1';
  SEED_CATEGORIES.forEach((cat) => {
    cat.subcategories?.forEach((sub) => {
      if (sub.name === item.subCategory) {
        matchedSubId = sub.id;
      }
    });
  });

  const parsed = parseMediaUrl(item.videoUrl || item.thumbnail);

  return {
    id: item.id,
    title: item.title,
    description: item.description || null,
    category_id: matchedSubId,
    media_type: item.videoUrl ? 'video' : 'image',
    source_type: parsed.sourceType,
    media_url: item.videoUrl || item.thumbnail,
    poster_url: item.thumbnail,
    aspect_ratio: (item.aspectRatio === '9:16' ? '9:16' : '16:9') as CMSAspectRatio,
    is_featured: idx < 6,
    is_published: true,
    status: 'published' as ProjectStatus,
    submitted_by: null,
    approved_by: null,
    approved_at: new Date().toISOString(),
    rejection_reason: null,
    sort_order: idx + 1,
    created_at: new Date(Date.now() - idx * 86400000).toISOString(),
    updated_at: new Date(Date.now() - idx * 86400000).toISOString(),
    archived_at: null,
    client_name: null,
    project_date: null,
    role_deliverables: null,
    project_goal: null,
    tools_used: null,
    outcome: null,
  };
});

export const SEED_WEBSITE_CONTENT: Record<string, WebsiteContentItem> = {
  header: {
    content_key: 'header',
    content_value: {
      brandName: PERSONAL_INFO.brand,
      subtitle: PERSONAL_INFO.subtitle,
      navItems: [
        { id: 'home', label: 'Home', href: '#home', visible: true, order: 1 },
        { id: 'services', label: 'Services', href: '#services', visible: true, order: 2 },
        { id: 'portfolio', label: 'Portfolio', href: '#portfolio', visible: true, order: 3 },
        { id: 'about', label: 'About', href: '#about', visible: true, order: 4 },
        { id: 'contact', label: 'Contact', href: '#contact', visible: true, order: 5 },
      ],
      ctaText: 'ACCESS PORTFOLIO',
      ctaHref: PERSONAL_INFO.mainPortfolio,
    },
    draft_value: null,
    content_type: 'json',
    updated_at: new Date().toISOString(),
  },
  hero: {
    content_key: 'hero',
    content_value: {
      availabilityText: PERSONAL_INFO.tagline,
      availabilityVisible: true,
      headline: 'Advanced motion graphics and cinematic post-production for modern brands.',
      primaryCtaText: 'VIEW WORK',
      primaryCtaHref: PERSONAL_INFO.drivePortfolio,
      secondaryCtaText: 'GET IN TOUCH',
      secondaryCtaHref: '#contact',
      tertiaryCtaText: 'ACCESS PORTFOLIO',
      tertiaryCtaHref: PERSONAL_INFO.mainPortfolio,
    },
    draft_value: null,
    content_type: 'json',
    updated_at: new Date().toISOString(),
  },
  portfolio: {
    content_key: 'portfolio',
    content_value: {
      visible: true,
      eyebrow: 'Selected Work',
      archiveCtaLabel: 'VIEW DRIVE ARCHIVE',
      archiveCtaUrl: PERSONAL_INFO.drivePortfolio,
      emptyStateMessage: 'No projects found in this category.',
    },
    draft_value: null,
    content_type: 'json',
    updated_at: new Date().toISOString(),
  },
  services: {
    content_key: 'services',
    content_value: {
      visible: true,
      eyebrow: 'Expertise',
      heading: 'Core Services',
      items: SERVICES,
    },
    draft_value: null,
    content_type: 'json',
    updated_at: new Date().toISOString(),
  },
  about: {
    content_key: 'about',
    content_value: {
      visible: true,
      badgeText: 'The Producer',
      name: PERSONAL_INFO.name,
      bioParagraph1:
        "I have experience in Graphics Design, Motion Design & Video Editing helping businesses like yours. I'm excited about your project and confident I can deliver high-quality results that exceed your expectations. Let's work together to make this a success!",
      resumeLabel: 'GET CV',
      resumeUrl: PERSONAL_INFO.resumeUrl,
      skillsHeading: 'Skills & Expertise',
      skills: SKILLS,
      testimonialsHeading: 'Testimonials',
      successBadgeText: '100% Project Success Rate',
      reviews: REVIEWS,
    },
    draft_value: null,
    content_type: 'json',
    updated_at: new Date().toISOString(),
  },
  contact: {
    content_key: 'contact',
    content_value: {
      visible: true,
      eyebrow: 'Direct Bridge',
      emailLabel: 'Email Protocol',
      email: PERSONAL_INFO.email,
      whatsappLabel: 'WhatsApp Direct',
      phone: PERSONAL_INFO.phone,
      whatsappNumber: PERSONAL_INFO.whatsappNumber,
      formVisible: true,
      submitButtonText: 'SEND MESSAGE',
    },
    draft_value: null,
    content_type: 'json',
    updated_at: new Date().toISOString(),
  },
  footer: {
    content_key: 'footer',
    content_value: {
      copyrightText: PERSONAL_INFO.brand,
      tagline: '',
    },
    draft_value: null,
    content_type: 'json',
    updated_at: new Date().toISOString(),
  },
  seo: {
    content_key: 'seo',
    content_value: {
      siteTitle: 'MostoMotion - Md. Mostofa Kamal | Motion & Video Expert',
      metaDescription:
        'A high-performance, personalized portfolio for Md. Mostofa Kamal, a motion graphics and video editing professional.',
      ogTitle: 'MostoMotion - Md. Mostofa Kamal | Motion & Video Expert',
      ogDescription: 'Advanced motion graphics and cinematic post-production for modern brands.',
      ogImage: PERSONAL_INFO.photoUrl,
      canonicalUrl: 'https://mostomotion.netlify.app/',
      indexable: true,
    },
    draft_value: null,
    content_type: 'json',
    updated_at: new Date().toISOString(),
  },
};

// Seed social links: Behance removed, Pinterest added as configurable entry (inactive until real URL is provided)
export const SEED_SOCIAL_LINKS: SocialLinkItem[] = [
  {
    id: 'soc-linkedin',
    platform: 'LinkedIn',
    label: 'LinkedIn',
    url: 'https://www.linkedin.com/in/mostomotion/',
    icon_key: 'fa-linkedin-in',
    is_active: true,
    sort_order: 1,
  },
  {
    id: 'soc-youtube',
    platform: 'YouTube',
    label: 'YouTube',
    url: 'https://www.youtube.com/@mosto.motion/videos',
    icon_key: 'fa-youtube',
    is_active: true,
    sort_order: 2,
  },
  {
    id: 'soc-upwork',
    platform: 'Upwork',
    label: 'Upwork',
    url: 'https://www.upwork.com/freelancers/~01f4303787067d6f94',
    icon_key: 'fa-upwork',
    is_active: true,
    sort_order: 3,
  },
  {
    id: 'soc-pinterest',
    platform: 'Pinterest',
    label: 'Pinterest',
    url: '',
    icon_key: 'fa-pinterest-p',
    is_active: false,
    sort_order: 4,
  },
];

export const CMSDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, profile, isAdmin, isModerator } = useAuth();
  const [categories, setCategories] = useState<Category[]>(SEED_CATEGORIES);
  const [projects, setProjects] = useState<Project[]>(SEED_PROJECTS);
  const [websiteContent, setWebsiteContent] = useState<Record<string, WebsiteContentItem>>(SEED_WEBSITE_CONTENT);
  const [socialLinks, setSocialLinks] = useState<SocialLinkItem[]>(SEED_SOCIAL_LINKS);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isDraftPreviewMode, setIsDraftPreviewMode] = useState<boolean>(false);

  const isConfigured = isSupabaseConfigured();

  const getSectionContent = useCallback(
    <T = Record<string, any>>(key: string): T => {
      const seedSection = SEED_WEBSITE_CONTENT[key]?.content_value || {};
      const item = websiteContent[key];
      if (!item) return seedSection as T;
      if (isDraftPreviewMode && item.draft_value) {
        return { ...seedSection, ...item.content_value, ...item.draft_value } as T;
      }
      return { ...seedSection, ...item.content_value } as T;
    },
    [websiteContent, isDraftPreviewMode]
  );

  // Load data from Supabase or fallback
  const refreshData = useCallback(async () => {
    if (!isConfigured) {
      const savedProjects = localStorage.getItem('mostomotion_cms_projects');
      if (savedProjects) {
        try {
          setProjects(JSON.parse(savedProjects));
        } catch {
          setProjects(SEED_PROJECTS);
        }
      }
      const savedCategories = localStorage.getItem('mostomotion_cms_categories');
      if (savedCategories) {
        try {
          setCategories(JSON.parse(savedCategories));
        } catch {
          setCategories(SEED_CATEGORIES);
        }
      }
      const savedContent = localStorage.getItem('mostomotion_cms_website_content');
      if (savedContent) {
        try {
          setWebsiteContent({ ...SEED_WEBSITE_CONTENT, ...JSON.parse(savedContent) });
        } catch {
          setWebsiteContent(SEED_WEBSITE_CONTENT);
        }
      }
      const savedSocials = localStorage.getItem('mostomotion_cms_social_links');
      if (savedSocials) {
        try {
          setSocialLinks(JSON.parse(savedSocials));
        } catch {
          setSocialLinks(SEED_SOCIAL_LINKS);
        }
      }
      return;
    }

    setIsLoading(true);
    try {
      const currentUserId = user?.id || profile?.id;
      const [fetchedCats, fetchedProjects, fetchedModProjects, fetchedContent, fetchedSocials] = await Promise.all([
        fetchAllCategories(isAdmin),
        isAdmin ? fetchAdminProjects() : fetchPublishedProjects(),
        isModerator && currentUserId ? fetchModeratorSubmissions(currentUserId) : Promise.resolve([]),
        fetchWebsiteContent(),
        fetchSocialLinks(isAdmin),
      ]);

      if (fetchedCats.length > 0) {
        setCategories(fetchedCats);
      }

      if (isModerator) {
        // Merge published projects with the moderator's own submissions without duplicates
        const map = new Map<string, Project>();
        fetchedProjects.forEach((p) => map.set(p.id, p));
        fetchedModProjects.forEach((p) => map.set(p.id, p));
        if (map.size > 0) {
          setProjects(Array.from(map.values()));
        }
      } else if (fetchedProjects.length > 0) {
        setProjects(fetchedProjects);
      }

      if (Object.keys(fetchedContent).length > 0) {
        setWebsiteContent((prev) => ({ ...prev, ...fetchedContent }));
      }
      if (fetchedSocials.length > 0) {
        setSocialLinks(fetchedSocials);
      }
    } catch (err) {
      console.warn('[CMSDataContext] Error refreshing data:', err);
    } finally {
      setIsLoading(false);
    }
  }, [isConfigured, isAdmin, isModerator, user?.id, profile?.id]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  // Persist demo changes to localStorage
  const saveLocalProjects = (updated: Project[]) => {
    setProjects(updated);
    if (!isConfigured) {
      localStorage.setItem('mostomotion_cms_projects', JSON.stringify(updated));
    }
  };

  const saveLocalCategories = (updated: Category[]) => {
    setCategories(updated);
    if (!isConfigured) {
      localStorage.setItem('mostomotion_cms_categories', JSON.stringify(updated));
    }
  };

  const saveLocalWebsiteContent = (updated: Record<string, WebsiteContentItem>) => {
    setWebsiteContent(updated);
    if (!isConfigured) {
      localStorage.setItem('mostomotion_cms_website_content', JSON.stringify(updated));
    }
  };

  const saveLocalSocialLinks = (updated: SocialLinkItem[]) => {
    setSocialLinks(updated);
    if (!isConfigured) {
      localStorage.setItem('mostomotion_cms_social_links', JSON.stringify(updated));
    }
  };

  // Create Project
  const createProject = async (
    projectData: Partial<Project>
  ): Promise<{ success: boolean; error?: string; project?: Project }> => {
    if (!isAdmin && !isModerator) {
      return { success: false, error: 'Authentication required to create projects.' };
    }

    if (!projectData.media_url || !isValidUrl(projectData.media_url)) {
      return { success: false, error: 'A valid http/https Media URL is required.' };
    }

    if (projectData.poster_url && !isValidUrl(projectData.poster_url)) {
      return { success: false, error: 'Thumbnail/Poster URL must be a valid http/https URL.' };
    }

    // If moderator, strictly enforce pending status and prevent self-publish
    const status: ProjectStatus = isModerator ? 'pending' : (projectData.status || 'draft');
    const is_published = isModerator ? false : Boolean(projectData.is_published);
    const submitted_by = user?.id || profile?.id || null;

    const parsedMedia = parseMediaUrl(projectData.media_url || '');

    const newProject: Project = {
      id: isConfigured ? '' : `proj-${Date.now()}`,
      title: (projectData.title || 'Untitled Project').trim(),
      description: projectData.description || null,
      category_id: projectData.category_id || '',
      media_type: (projectData.media_type || (parsedMedia.sourceType === 'image' ? 'image' : 'video')) as MediaType,
      source_type: (projectData.source_type || parsedMedia.sourceType) as MediaSourceType,
      media_url: projectData.media_url.trim(),
      poster_url: projectData.poster_url ? projectData.poster_url.trim() : null,
      aspect_ratio: (projectData.aspect_ratio || '16:9') as CMSAspectRatio,
      is_featured: isModerator ? false : Boolean(projectData.is_featured),
      is_published,
      status,
      submitted_by,
      approved_by: isModerator ? null : (status === 'published' ? user?.id || profile?.id || null : null),
      approved_at: !isModerator && status === 'published' ? new Date().toISOString() : null,
      rejection_reason: null,
      sort_order: projects.length + 1,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      archived_at: null,
      client_name: projectData.client_name || null,
      project_date: projectData.project_date || null,
      role_deliverables: projectData.role_deliverables || null,
      project_goal: projectData.project_goal || null,
      tools_used: projectData.tools_used || null,
      outcome: projectData.outcome || null,
    };

    if (!isConfigured) {
      const updated = [newProject, ...projects];
      saveLocalProjects(updated);
      return { success: true, project: newProject };
    }

    try {
      const { data, error } = await supabase
        .from('projects')
        .insert({
          title: newProject.title,
          description: newProject.description,
          category_id: newProject.category_id,
          media_type: newProject.media_type,
          source_type: newProject.source_type,
          media_url: newProject.media_url,
          poster_url: newProject.poster_url,
          aspect_ratio: newProject.aspect_ratio,
          is_featured: newProject.is_featured,
          is_published: newProject.is_published,
          status: newProject.status,
          submitted_by: newProject.submitted_by,
          sort_order: newProject.sort_order,
          client_name: newProject.client_name,
          project_date: newProject.project_date,
          role_deliverables: newProject.role_deliverables,
          project_goal: newProject.project_goal,
          tools_used: newProject.tools_used,
          outcome: newProject.outcome,
        })
        .select(`*, category:categories!projects_category_id_fkey(*)`)
        .single();

      if (error) return { success: false, error: error.message };
      setProjects((prev) => [data as Project, ...prev]);
      return { success: true, project: data as Project };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save project';
      return { success: false, error: msg };
    }
  };

  // Update Moderator's Own Pending or Rejected Submission (and resubmit rejected -> pending)
  const updateModeratorSubmission = async (
    id: string,
    updates: Partial<Project>
  ): Promise<{ success: boolean; error?: string }> => {
    const currentUserId = user?.id || profile?.id;
    if (!isModerator && !isAdmin) {
      return { success: false, error: 'Unauthorized' };
    }

    const existing = projects.find((p) => p.id === id);
    if (!existing) {
      return { success: false, error: 'Submission not found' };
    }

    if (isModerator) {
      if (existing.submitted_by && existing.submitted_by !== currentUserId) {
        return { success: false, error: 'Moderators can only edit their own submissions.' };
      }
      if (existing.status !== 'pending' && existing.status !== 'rejected') {
        return { success: false, error: 'Approved or published projects cannot be modified by moderators.' };
      }
    }

    if (updates.media_url && !isValidUrl(updates.media_url)) {
      return { success: false, error: 'Media URL must be a valid http/https URL.' };
    }

    const parsedMedia = updates.media_url ? parseMediaUrl(updates.media_url) : null;

    // Strictly force pending & unpublished when updated/resubmitted by a moderator
    const safeUpdates: Partial<Project> = {
      title: updates.title !== undefined ? updates.title.trim() : existing.title,
      description: updates.description !== undefined ? updates.description : existing.description,
      category_id: updates.category_id !== undefined ? updates.category_id : existing.category_id,
      media_url: updates.media_url !== undefined ? updates.media_url.trim() : existing.media_url,
      media_type: parsedMedia
        ? ((parsedMedia.sourceType === 'image' ? 'image' : 'video') as MediaType)
        : existing.media_type,
      source_type: parsedMedia ? parsedMedia.sourceType : existing.source_type,
      poster_url: updates.poster_url !== undefined ? updates.poster_url : existing.poster_url,
      aspect_ratio: updates.aspect_ratio !== undefined ? updates.aspect_ratio : existing.aspect_ratio,
      client_name: updates.client_name !== undefined ? updates.client_name : existing.client_name,
      project_date: updates.project_date !== undefined ? updates.project_date : existing.project_date,
      role_deliverables: updates.role_deliverables !== undefined ? updates.role_deliverables : existing.role_deliverables,
      project_goal: updates.project_goal !== undefined ? updates.project_goal : existing.project_goal,
      tools_used: updates.tools_used !== undefined ? updates.tools_used : existing.tools_used,
      outcome: updates.outcome !== undefined ? updates.outcome : existing.outcome,
      status: 'pending',
      is_published: false,
      is_featured: false,
      archived_at: null,
      rejection_reason: null,
      updated_at: new Date().toISOString(),
    };

    if (!isConfigured) {
      const updated = projects.map((p) => (p.id === id ? { ...p, ...safeUpdates } : p));
      saveLocalProjects(updated);
      return { success: true };
    }

    try {
      const { error } = await supabase
        .from('projects')
        .update(safeUpdates)
        .eq('id', id);

      if (error) return { success: false, error: error.message };
      setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, ...safeUpdates } : p)));
      return { success: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update submission';
      return { success: false, error: msg };
    }
  };

  // Update Project (Admin full access; Moderators routed through strict moderator guard)
  const updateProject = async (id: string, updates: Partial<Project>): Promise<{ success: boolean; error?: string }> => {
    if (isModerator && !isAdmin) {
      return updateModeratorSubmission(id, updates);
    }
    if (!isAdmin) {
      return { success: false, error: 'Unauthorized: Admin role required' };
    }

    if (updates.media_url && !isValidUrl(updates.media_url)) {
      return { success: false, error: 'Media URL must be a valid http/https URL.' };
    }

    if (!isConfigured) {
      const updated = projects.map((p) => (p.id === id ? { ...p, ...updates, updated_at: new Date().toISOString() } : p));
      saveLocalProjects(updated);
      return { success: true };
    }

    try {
      const { error } = await supabase
        .from('projects')
        .update({
          ...updates,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id);

      if (error) return { success: false, error: error.message };
      setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, ...updates } : p)));
      return { success: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Update failed';
      return { success: false, error: msg };
    }
  };

  // Soft Archive Project (Admin only)
  const archiveProject = async (id: string): Promise<{ success: boolean; error?: string }> => {
    if (!isAdmin) return { success: false, error: 'Admin role required' };
    return updateProject(id, {
      archived_at: new Date().toISOString(),
      is_published: false,
    });
  };

  // Restore Archived Project (Admin only)
  const restoreProject = async (id: string): Promise<{ success: boolean; error?: string }> => {
    if (!isAdmin) return { success: false, error: 'Admin role required' };
    return updateProject(id, {
      archived_at: null,
    });
  };

  // Reorder Project (Admin only)
  const reorderProject = async (id: string, direction: 'up' | 'down'): Promise<{ success: boolean; error?: string }> => {
    if (!isAdmin) return { success: false, error: 'Admin role required' };
    const sorted = [...projects].sort((a, b) => a.sort_order - b.sort_order);
    const idx = sorted.findIndex((p) => p.id === id);
    if (idx === -1) return { success: false, error: 'Project not found' };
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= sorted.length) return { success: true };

    const current = sorted[idx];
    const target = sorted[swapIdx];
    const currentOrder = current.sort_order;
    const targetOrder = target.sort_order === currentOrder ? swapIdx + 1 : target.sort_order;

    const updated = projects.map((p) => {
      if (p.id === current.id) return { ...p, sort_order: targetOrder };
      if (p.id === target.id) return { ...p, sort_order: currentOrder };
      return p;
    });
    saveLocalProjects(updated);

    if (isConfigured) {
      await Promise.all([
        supabase.from('projects').update({ sort_order: targetOrder }).eq('id', current.id),
        supabase.from('projects').update({ sort_order: currentOrder }).eq('id', target.id),
      ]);
    }
    return { success: true };
  };

  // Delete Project (Admin only)
  const deleteProject = async (id: string): Promise<{ success: boolean; error?: string }> => {
    if (!isAdmin) {
      return { success: false, error: 'Unauthorized: Admin role required' };
    }

    if (!isConfigured) {
      const updated = projects.filter((p) => p.id !== id);
      saveLocalProjects(updated);
      return { success: true };
    }

    try {
      const { error } = await supabase.from('projects').delete().eq('id', id);
      if (error) return { success: false, error: error.message };
      setProjects((prev) => prev.filter((p) => p.id !== id));
      return { success: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Delete failed';
      return { success: false, error: msg };
    }
  };

  // Duplicate Project (Admin only)
  const duplicateProject = async (id: string): Promise<{ success: boolean; error?: string }> => {
    if (!isAdmin) return { success: false, error: 'Admin role required' };
    const original = projects.find((p) => p.id === id);
    if (!original) return { success: false, error: 'Project not found' };

    const duplicateData: Partial<Project> = {
      ...original,
      title: `${original.title} (Copy)`,
      status: 'draft',
      is_published: false,
      archived_at: null,
    };
    return createProject(duplicateData);
  };

  // Approve Project (Admin only)
  const approveProject = async (id: string): Promise<{ success: boolean; error?: string }> => {
    if (!isAdmin) return { success: false, error: 'Admin role required' };
    return updateProject(id, {
      status: 'published',
      is_published: true,
      approved_by: user?.id || profile?.id || null,
      approved_at: new Date().toISOString(),
      rejection_reason: null,
      archived_at: null,
    });
  };

  // Reject Project (Admin only)
  const rejectProject = async (id: string, reason?: string): Promise<{ success: boolean; error?: string }> => {
    if (!isAdmin) return { success: false, error: 'Admin role required' };
    return updateProject(id, {
      status: 'rejected',
      is_published: false,
      rejection_reason: reason || 'Submission did not meet portfolio criteria.',
    });
  };

  // Toggle Publish
  const togglePublish = async (id: string): Promise<{ success: boolean; error?: string }> => {
    if (!isAdmin) return { success: false, error: 'Admin role required' };
    const p = projects.find((x) => x.id === id);
    if (!p) return { success: false, error: 'Project not found' };
    const nextPublished = !p.is_published;
    return updateProject(id, {
      is_published: nextPublished,
      status: nextPublished ? 'published' : 'draft',
      archived_at: nextPublished ? null : p.archived_at,
    });
  };

  // Toggle Featured
  const toggleFeatured = async (id: string): Promise<{ success: boolean; error?: string }> => {
    if (!isAdmin) return { success: false, error: 'Admin role required' };
    const p = projects.find((x) => x.id === id);
    if (!p) return { success: false, error: 'Project not found' };
    return updateProject(id, {
      is_featured: !p.is_featured,
    });
  };

  // Category Actions
  const createCategory = async (catData: Partial<Category>): Promise<{ success: boolean; error?: string }> => {
    if (!isAdmin) return { success: false, error: 'Admin role required' };
    const slug = (catData.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
    const newCat: Category = {
      id: isConfigured ? '' : `cat-${Date.now()}`,
      name: (catData.name || 'New Category').trim(),
      slug: catData.slug || `${slug}-${Date.now().toString().slice(-4)}`,
      parent_id: catData.parent_id || null,
      description: catData.description || null,
      sort_order: catData.sort_order || categories.length + 1,
      is_active: catData.is_active ?? true,
      subcategories: [],
    };

    if (!isConfigured) {
      if (newCat.parent_id) {
        const updated = categories.map((c) => {
          if (c.id === newCat.parent_id) {
            return {
              ...c,
              subcategories: [...(c.subcategories || []), newCat],
            };
          }
          return c;
        });
        saveLocalCategories(updated);
      } else {
        saveLocalCategories([...categories, newCat]);
      }
      return { success: true };
    }

    try {
      const { error } = await supabase.from('categories').insert({
        name: newCat.name,
        slug: newCat.slug,
        parent_id: newCat.parent_id,
        description: newCat.description,
        sort_order: newCat.sort_order,
        is_active: newCat.is_active,
      });
      if (error) return { success: false, error: error.message };
      refreshData();
      return { success: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create category';
      return { success: false, error: msg };
    }
  };

  const updateCategory = async (id: string, updates: Partial<Category>): Promise<{ success: boolean; error?: string }> => {
    if (!isAdmin) return { success: false, error: 'Admin role required' };
    if (!isConfigured) {
      const updateList = (list: Category[]): Category[] => {
        return list.map((item) => {
          if (item.id === id) {
            return { ...item, ...updates };
          }
          if (item.subcategories) {
            return { ...item, subcategories: updateList(item.subcategories) };
          }
          return item;
        });
      };
      saveLocalCategories(updateList(categories));
      return { success: true };
    }

    try {
      const { error } = await supabase.from('categories').update(updates).eq('id', id);
      if (error) return { success: false, error: error.message };
      refreshData();
      return { success: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Category update failed';
      return { success: false, error: msg };
    }
  };

  const deleteCategory = async (id: string): Promise<{ success: boolean; error?: string }> => {
    if (!isAdmin) return { success: false, error: 'Admin role required' };

    // Prevent deleting a category or parent category if projects are assigned to it
    const parentCat = categories.find((c) => c.id === id);
    const childIds = parentCat?.subcategories?.map((s) => s.id) || [];
    const targetIds = new Set([id, ...childIds]);
    const assignedCount = projects.filter((p) => targetIds.has(p.category_id)).length;

    if (assignedCount > 0) {
      return {
        success: false,
        error: `Cannot delete category while ${assignedCount} project(s) are assigned to it. Reassign or delete those projects first.`,
      };
    }

    if (!isConfigured) {
      const filterList = (list: Category[]): Category[] => {
        return list
          .filter((item) => item.id !== id)
          .map((item) => ({
            ...item,
            subcategories: item.subcategories ? filterList(item.subcategories) : [],
          }));
      };
      saveLocalCategories(filterList(categories));
      return { success: true };
    }

    try {
      const { error } = await supabase.from('categories').delete().eq('id', id);
      if (error) return { success: false, error: error.message };
      refreshData();
      return { success: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Delete failed';
      return { success: false, error: msg };
    }
  };

  const reorderCategory = async (id: string, direction: 'up' | 'down'): Promise<{ success: boolean; error?: string }> => {
    if (!isAdmin) return { success: false, error: 'Admin role required' };

    // Check if top-level category
    const topIdx = categories.findIndex((c) => c.id === id);
    if (topIdx !== -1) {
      const swapIdx = direction === 'up' ? topIdx - 1 : topIdx + 1;
      if (swapIdx < 0 || swapIdx >= categories.length) return { success: true };
      const next = [...categories];
      const temp = next[topIdx];
      next[topIdx] = { ...next[swapIdx], sort_order: topIdx + 1 };
      next[swapIdx] = { ...temp, sort_order: swapIdx + 1 };
      saveLocalCategories(next);
      if (isConfigured) {
        await Promise.all([
          supabase.from('categories').update({ sort_order: next[topIdx].sort_order }).eq('id', next[topIdx].id),
          supabase.from('categories').update({ sort_order: next[swapIdx].sort_order }).eq('id', next[swapIdx].id),
        ]);
      }
      return { success: true };
    }

    // Check subcategories
    const updatedParents = categories.map((parent) => {
      if (!parent.subcategories) return parent;
      const subIdx = parent.subcategories.findIndex((s) => s.id === id);
      if (subIdx === -1) return parent;
      const swapIdx = direction === 'up' ? subIdx - 1 : subIdx + 1;
      if (swapIdx < 0 || swapIdx >= parent.subcategories.length) return parent;
      const subs = [...parent.subcategories];
      const temp = subs[subIdx];
      subs[subIdx] = { ...subs[swapIdx], sort_order: subIdx + 1 };
      subs[swapIdx] = { ...temp, sort_order: swapIdx + 1 };
      if (isConfigured) {
        Promise.all([
          supabase.from('categories').update({ sort_order: subs[subIdx].sort_order }).eq('id', subs[subIdx].id),
          supabase.from('categories').update({ sort_order: subs[swapIdx].sort_order }).eq('id', subs[swapIdx].id),
        ]);
      }
      return { ...parent, subcategories: subs };
    });

    saveLocalCategories(updatedParents);
    return { success: true };
  };

  // Website Content Actions (Admin only)
  const saveWebsiteContentDraft = async (
    key: string,
    draftValue: Record<string, any>
  ): Promise<{ success: boolean; error?: string }> => {
    if (!isAdmin) return { success: false, error: 'Admin role required' };
    const existing = websiteContent[key] || {
      content_key: key,
      content_value: draftValue,
      content_type: 'json',
      updated_at: new Date().toISOString(),
    };
    const updatedItem: WebsiteContentItem = {
      ...existing,
      draft_value: draftValue,
      updated_at: new Date().toISOString(),
    };

    const nextMap = { ...websiteContent, [key]: updatedItem };
    saveLocalWebsiteContent(nextMap);

    if (isConfigured) {
      const { error } = await supabase
        .from('website_content')
        .upsert({
          content_key: key,
          content_value: existing.content_value,
          draft_value: draftValue,
          content_type: 'json',
          updated_at: updatedItem.updated_at,
          updated_by: user?.id || null,
        }, { onConflict: 'content_key' });
      if (error) return { success: false, error: error.message };
    }
    return { success: true };
  };

  const publishWebsiteContent = async (
    key: string,
    valueToPublish?: Record<string, any>
  ): Promise<{ success: boolean; error?: string }> => {
    if (!isAdmin) return { success: false, error: 'Admin role required' };
    const existing = websiteContent[key];
    const finalValue = valueToPublish || existing?.draft_value || existing?.content_value || {};
    const updatedItem: WebsiteContentItem = {
      content_key: key,
      content_value: finalValue,
      draft_value: null,
      content_type: 'json',
      updated_at: new Date().toISOString(),
    };

    const nextMap = { ...websiteContent, [key]: updatedItem };
    saveLocalWebsiteContent(nextMap);

    if (isConfigured) {
      const { error } = await supabase
        .from('website_content')
        .upsert({
          content_key: key,
          content_value: finalValue,
          draft_value: null,
          content_type: 'json',
          updated_at: updatedItem.updated_at,
          updated_by: user?.id || null,
        }, { onConflict: 'content_key' });
      if (error) return { success: false, error: error.message };
    }
    return { success: true };
  };

  const revertWebsiteContentDraft = async (key: string): Promise<{ success: boolean; error?: string }> => {
    if (!isAdmin) return { success: false, error: 'Admin role required' };
    const existing = websiteContent[key];
    if (!existing) return { success: true };

    const updatedItem: WebsiteContentItem = {
      ...existing,
      draft_value: null,
      updated_at: new Date().toISOString(),
    };

    const nextMap = { ...websiteContent, [key]: updatedItem };
    saveLocalWebsiteContent(nextMap);

    if (isConfigured) {
      const { error } = await supabase
        .from('website_content')
        .update({ draft_value: null, updated_at: updatedItem.updated_at })
        .eq('content_key', key);
      if (error) return { success: false, error: error.message };
    }
    return { success: true };
  };

  // Social Links Actions (Admin only)
  const createSocialLink = async (linkData: Partial<SocialLinkItem>): Promise<{ success: boolean; error?: string }> => {
    if (!isAdmin) return { success: false, error: 'Admin role required' };
    if (linkData.url && !isValidUrl(linkData.url)) {
      return { success: false, error: 'Social URL must be a valid http/https link.' };
    }

    const newLink: SocialLinkItem = {
      id: isConfigured ? '' : `soc-${Date.now()}`,
      platform: (linkData.platform || 'Custom').trim(),
      label: (linkData.label || linkData.platform || 'Social Link').trim(),
      url: (linkData.url || '').trim(),
      icon_key: linkData.icon_key || (linkData.platform || 'globe').toLowerCase(),
      is_active: Boolean(linkData.url) && (linkData.is_active ?? true),
      sort_order: linkData.sort_order ?? socialLinks.length + 1,
    };

    if (!isConfigured) {
      saveLocalSocialLinks([...socialLinks, newLink]);
      return { success: true };
    }

    try {
      const { data, error } = await supabase
        .from('social_links')
        .insert({
          platform: newLink.platform,
          label: newLink.label,
          url: newLink.url,
          icon_key: newLink.icon_key,
          is_active: newLink.is_active,
          sort_order: newLink.sort_order,
        })
        .select('*')
        .single();
      if (error) return { success: false, error: error.message };
      setSocialLinks((prev) => [...prev, data as SocialLinkItem]);
      return { success: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create social link';
      return { success: false, error: msg };
    }
  };

  const updateSocialLink = async (id: string, updates: Partial<SocialLinkItem>): Promise<{ success: boolean; error?: string }> => {
    if (!isAdmin) return { success: false, error: 'Admin role required' };
    if (updates.url && updates.url.trim() !== '' && !isValidUrl(updates.url)) {
      return { success: false, error: 'Social URL must be a valid http/https link.' };
    }

    const updatedList = socialLinks.map((item) => {
      if (item.id !== id) return item;
      const merged = { ...item, ...updates };
      // If URL is empty, keep inactive on public website so broken links never render
      if (!merged.url || merged.url.trim() === '') {
        merged.is_active = false;
      }
      return merged;
    });

    saveLocalSocialLinks(updatedList);

    if (isConfigured) {
      const target = updatedList.find((x) => x.id === id);
      if (target) {
        const { error } = await supabase
          .from('social_links')
          .update({
            platform: target.platform,
            label: target.label,
            url: target.url,
            icon_key: target.icon_key,
            is_active: target.is_active,
            sort_order: target.sort_order,
          })
          .eq('id', id);
        if (error) return { success: false, error: error.message };
      }
    }
    return { success: true };
  };

  const deleteSocialLink = async (id: string): Promise<{ success: boolean; error?: string }> => {
    if (!isAdmin) return { success: false, error: 'Admin role required' };
    saveLocalSocialLinks(socialLinks.filter((s) => s.id !== id));
    if (isConfigured) {
      const { error } = await supabase.from('social_links').delete().eq('id', id);
      if (error) return { success: false, error: error.message };
    }
    return { success: true };
  };

  const reorderSocialLink = async (id: string, direction: 'up' | 'down'): Promise<{ success: boolean; error?: string }> => {
    if (!isAdmin) return { success: false, error: 'Admin role required' };
    const sorted = [...socialLinks].sort((a, b) => a.sort_order - b.sort_order);
    const idx = sorted.findIndex((s) => s.id === id);
    if (idx === -1) return { success: false, error: 'Social link not found' };
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= sorted.length) return { success: true };

    const temp = sorted[idx];
    sorted[idx] = { ...sorted[swapIdx], sort_order: idx + 1 };
    sorted[swapIdx] = { ...temp, sort_order: swapIdx + 1 };
    saveLocalSocialLinks(sorted);

    if (isConfigured) {
      await Promise.all([
        supabase.from('social_links').update({ sort_order: sorted[idx].sort_order }).eq('id', sorted[idx].id),
        supabase.from('social_links').update({ sort_order: sorted[swapIdx].sort_order }).eq('id', sorted[swapIdx].id),
      ]);
    }
    return { success: true };
  };

  const publishedProjects = projects
    .filter((p) => p.is_published && p.status === 'published' && !p.archived_at)
    .sort((a, b) => a.sort_order - b.sort_order);
  const pendingProjects = projects.filter((p) => p.status === 'pending' && !p.archived_at);
  const archivedProjects = projects.filter((p) => Boolean(p.archived_at));
  const activeSocialLinks = socialLinks
    .filter((s) => s.is_active && Boolean(s.url && s.url.trim()))
    .sort((a, b) => a.sort_order - b.sort_order);

  return (
    <CMSDataContext.Provider
      value={{
        categories,
        projects,
        publishedProjects,
        pendingProjects,
        archivedProjects,
        websiteContent,
        socialLinks,
        activeSocialLinks,
        isLoading,
        isDraftPreviewMode,
        setIsDraftPreviewMode,
        getSectionContent,
        refreshData,
        createProject,
        updateProject,
        updateModeratorSubmission,
        deleteProject,
        archiveProject,
        restoreProject,
        reorderProject,
        duplicateProject,
        approveProject,
        rejectProject,
        togglePublish,
        toggleFeatured,
        createCategory,
        updateCategory,
        deleteCategory,
        reorderCategory,
        saveWebsiteContentDraft,
        publishWebsiteContent,
        revertWebsiteContentDraft,
        createSocialLink,
        updateSocialLink,
        deleteSocialLink,
        reorderSocialLink,
      }}
    >
      {children}
    </CMSDataContext.Provider>
  );
};

export const useCMS = () => {
  const context = useContext(CMSDataContext);
  if (!context) {
    throw new Error('useCMS must be used within a CMSDataProvider');
  }
  return context;
};

