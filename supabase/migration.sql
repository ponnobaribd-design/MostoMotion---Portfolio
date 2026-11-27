-- ==============================================================================
-- MOSTO MOTION — DYNAMIC PORTFOLIO CMS & WEBSITE CONTENT MANAGEMENT
-- Complete PostgreSQL Schema & Row Level Security (RLS) Migration for Supabase
-- ==============================================================================

-- 1. Enable UUID Extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Create Enums & Types
DO $$ BEGIN
    CREATE TYPE user_role_type AS ENUM ('admin', 'moderator');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE project_status_type AS ENUM ('draft', 'pending', 'approved', 'rejected', 'published');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 3. PROFILES Table (Extends auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    role user_role_type NOT NULL DEFAULT 'moderator',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

-- 4. CATEGORIES Table
CREATE TABLE IF NOT EXISTS public.categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    parent_id UUID REFERENCES public.categories(id) ON DELETE CASCADE,
    description TEXT,
    sort_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Safely add updated_at if upgrading from an older schema
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now());

CREATE INDEX IF NOT EXISTS idx_categories_parent_id ON public.categories(parent_id);
CREATE INDEX IF NOT EXISTS idx_categories_slug ON public.categories(slug);
CREATE INDEX IF NOT EXISTS idx_categories_sort_order ON public.categories(sort_order);

-- 5. PROJECTS Table
CREATE TABLE IF NOT EXISTS public.projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    description TEXT,
    category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
    media_type TEXT NOT NULL DEFAULT 'video',
    source_type TEXT NOT NULL DEFAULT 'direct_mp4',
    media_url TEXT NOT NULL,
    poster_url TEXT,
    aspect_ratio TEXT NOT NULL DEFAULT '16:9' CHECK (aspect_ratio IN ('16:9', '9:16', '1:1', '4:5')),
    is_featured BOOLEAN NOT NULL DEFAULT false,
    is_published BOOLEAN NOT NULL DEFAULT false,
    status project_status_type NOT NULL DEFAULT 'draft',
    submitted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    approved_at TIMESTAMPTZ,
    rejection_reason TEXT,
    sort_order INT NOT NULL DEFAULT 0,
    archived_at TIMESTAMPTZ DEFAULT NULL,
    -- Optional Case Study Metadata
    client_name TEXT,
    project_date TEXT,
    role_deliverables TEXT,
    project_goal TEXT,
    tools_used TEXT,
    outcome TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Safely add new columns if upgrading an existing database
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ DEFAULT NULL;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS client_name TEXT;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS project_date TEXT;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS role_deliverables TEXT;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS project_goal TEXT;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS tools_used TEXT;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS outcome TEXT;

CREATE INDEX IF NOT EXISTS idx_projects_category_id ON public.projects(category_id);
CREATE INDEX IF NOT EXISTS idx_projects_status ON public.projects(status);
CREATE INDEX IF NOT EXISTS idx_projects_published ON public.projects(is_published);
CREATE INDEX IF NOT EXISTS idx_projects_featured ON public.projects(is_featured);
CREATE INDEX IF NOT EXISTS idx_projects_submitted_by ON public.projects(submitted_by);
CREATE INDEX IF NOT EXISTS idx_projects_sort_order ON public.projects(sort_order);
CREATE INDEX IF NOT EXISTS idx_projects_archived_at ON public.projects(archived_at);

-- 6. WEBSITE CONTENT Table (Structured CMS Content with Draft/Publish Support)
CREATE TABLE IF NOT EXISTS public.website_content (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    content_key TEXT NOT NULL UNIQUE,
    content_value JSONB NOT NULL DEFAULT '{}'::jsonb,
    draft_value JSONB DEFAULT NULL,
    content_type TEXT NOT NULL DEFAULT 'section',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_website_content_key ON public.website_content(content_key);

-- 7. SOCIAL LINKS Table (Dynamic Header/Hero/Footer Social Links)
CREATE TABLE IF NOT EXISTS public.social_links (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    platform TEXT NOT NULL,
    label TEXT NOT NULL,
    url TEXT NOT NULL DEFAULT '',
    icon_key TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_social_links_sort ON public.social_links(sort_order);
CREATE INDEX IF NOT EXISTS idx_social_links_active ON public.social_links(is_active);

-- 8. SITE SETTINGS Table
CREATE TABLE IF NOT EXISTS public.site_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    setting_key TEXT NOT NULL UNIQUE,
    setting_value JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- ==============================================================================
-- 9. HELPER FUNCTIONS & TRIGGERS
-- ==============================================================================

-- Helper Function: Get User Role securely from public.profiles (never from user_metadata)
CREATE OR REPLACE FUNCTION public.get_user_role(uid UUID)
RETURNS TEXT AS $$
DECLARE
    u_role TEXT;
BEGIN
    SELECT role::text INTO u_role FROM public.profiles WHERE id = uid;
    RETURN u_role;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Trigger Function: Automatic updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_projects_updated_at ON public.projects;
CREATE TRIGGER set_projects_updated_at
BEFORE UPDATE ON public.projects
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_categories_updated_at ON public.categories;
CREATE TRIGGER set_categories_updated_at
BEFORE UPDATE ON public.categories
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_website_content_updated_at ON public.website_content;
CREATE TRIGGER set_website_content_updated_at
BEFORE UPDATE ON public.website_content
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_social_links_updated_at ON public.social_links;
CREATE TRIGGER set_social_links_updated_at
BEFORE UPDATE ON public.social_links
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Trigger Function: Handle New Auth User Profile Creation
-- Automatically assigns 'admin' to the very first user created in an empty project,
-- and 'moderator' to all subsequent invited users. No hardcoded email addresses.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    existing_admin_count INT;
    assigned_role user_role_type;
BEGIN
    SELECT COUNT(*) INTO existing_admin_count FROM public.profiles WHERE role = 'admin';
    
    IF existing_admin_count = 0 THEN
        assigned_role := 'admin'::user_role_type;
    ELSE
        assigned_role := 'moderator'::user_role_type;
    END IF;

    INSERT INTO public.profiles (id, email, role)
    VALUES (NEW.id, COALESCE(NEW.email, ''), assigned_role)
    ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ==============================================================================
-- 10. ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

-- ---------------- PROFILES POLICIES ----------------
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
ON public.profiles FOR SELECT
USING (auth.uid() = id);

DROP POLICY IF EXISTS "Admin can view all profiles" ON public.profiles;
CREATE POLICY "Admin can view all profiles"
ON public.profiles FOR SELECT
USING (public.get_user_role(auth.uid()) = 'admin');

DROP POLICY IF EXISTS "Admin can update profiles" ON public.profiles;
CREATE POLICY "Admin can update profiles"
ON public.profiles FOR UPDATE
USING (public.get_user_role(auth.uid()) = 'admin')
WITH CHECK (public.get_user_role(auth.uid()) = 'admin');

-- ---------------- CATEGORIES POLICIES ----------------
DROP POLICY IF EXISTS "Public can view active categories" ON public.categories;
CREATE POLICY "Public can view active categories"
ON public.categories FOR SELECT
USING (is_active = true);

DROP POLICY IF EXISTS "Staff can view all categories" ON public.categories;
CREATE POLICY "Staff can view all categories"
ON public.categories FOR SELECT
USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Admin can insert categories" ON public.categories;
CREATE POLICY "Admin can insert categories"
ON public.categories FOR INSERT
WITH CHECK (public.get_user_role(auth.uid()) = 'admin');

DROP POLICY IF EXISTS "Admin can update categories" ON public.categories;
CREATE POLICY "Admin can update categories"
ON public.categories FOR UPDATE
USING (public.get_user_role(auth.uid()) = 'admin')
WITH CHECK (public.get_user_role(auth.uid()) = 'admin');

DROP POLICY IF EXISTS "Admin can delete categories" ON public.categories;
CREATE POLICY "Admin can delete categories"
ON public.categories FOR DELETE
USING (public.get_user_role(auth.uid()) = 'admin');

-- ---------------- PROJECTS POLICIES ----------------
DROP POLICY IF EXISTS "Public can view published projects" ON public.projects;
CREATE POLICY "Public can view published projects"
ON public.projects FOR SELECT
USING (is_published = true AND status = 'published' AND archived_at IS NULL);

DROP POLICY IF EXISTS "Admin can view all projects" ON public.projects;
CREATE POLICY "Admin can view all projects"
ON public.projects FOR SELECT
USING (public.get_user_role(auth.uid()) = 'admin');

DROP POLICY IF EXISTS "Moderator can view own submissions" ON public.projects;
CREATE POLICY "Moderator can view own submissions"
ON public.projects FOR SELECT
USING (submitted_by = auth.uid());

DROP POLICY IF EXISTS "Admin can insert projects" ON public.projects;
CREATE POLICY "Admin can insert projects"
ON public.projects FOR INSERT
WITH CHECK (public.get_user_role(auth.uid()) = 'admin');

DROP POLICY IF EXISTS "Admin can update projects" ON public.projects;
CREATE POLICY "Admin can update projects"
ON public.projects FOR UPDATE
USING (public.get_user_role(auth.uid()) = 'admin')
WITH CHECK (public.get_user_role(auth.uid()) = 'admin');

DROP POLICY IF EXISTS "Admin can delete projects" ON public.projects;
CREATE POLICY "Admin can delete projects"
ON public.projects FOR DELETE
USING (public.get_user_role(auth.uid()) = 'admin');

-- Moderator can submit projects STRICTLY with status = 'pending', is_published = false, and archived_at IS NULL
DROP POLICY IF EXISTS "Moderator can submit pending projects" ON public.projects;
CREATE POLICY "Moderator can submit pending projects"
ON public.projects FOR INSERT
WITH CHECK (
    public.get_user_role(auth.uid()) = 'moderator'
    AND status = 'pending'
    AND is_published = false
    AND is_featured = false
    AND approved_by IS NULL
    AND approved_at IS NULL
    AND archived_at IS NULL
    AND submitted_by = auth.uid()
);

-- Moderator can edit own pending or rejected projects and resubmit them as 'pending',
-- but can NEVER self-publish, approve, feature, or archive
DROP POLICY IF EXISTS "Moderator can edit own pending projects" ON public.projects;
DROP POLICY IF EXISTS "Moderator can edit and resubmit own pending or rejected projects" ON public.projects;
CREATE POLICY "Moderator can edit and resubmit own pending or rejected projects"
ON public.projects FOR UPDATE
USING (
    public.get_user_role(auth.uid()) = 'moderator'
    AND submitted_by = auth.uid() 
    AND status IN ('pending', 'rejected')
    AND is_published = false
    AND archived_at IS NULL
)
WITH CHECK (
    public.get_user_role(auth.uid()) = 'moderator'
    AND submitted_by = auth.uid() 
    AND status = 'pending'
    AND is_published = false
    AND is_featured = false
    AND approved_by IS NULL
    AND approved_at IS NULL
    AND archived_at IS NULL
);

-- ---------------- WEBSITE CONTENT POLICIES ----------------
DROP POLICY IF EXISTS "Public can view website content" ON public.website_content;
CREATE POLICY "Public can view website content"
ON public.website_content FOR SELECT
USING (true);

DROP POLICY IF EXISTS "Admin can manage website content" ON public.website_content;
CREATE POLICY "Admin can manage website content"
ON public.website_content FOR ALL
USING (public.get_user_role(auth.uid()) = 'admin')
WITH CHECK (public.get_user_role(auth.uid()) = 'admin');

-- ---------------- SOCIAL LINKS POLICIES ----------------
DROP POLICY IF EXISTS "Public can view active social links" ON public.social_links;
CREATE POLICY "Public can view active social links"
ON public.social_links FOR SELECT
USING (is_active = true);

DROP POLICY IF EXISTS "Admin can view all social links" ON public.social_links;
CREATE POLICY "Admin can view all social links"
ON public.social_links FOR SELECT
USING (public.get_user_role(auth.uid()) = 'admin');

DROP POLICY IF EXISTS "Admin can manage social links" ON public.social_links;
CREATE POLICY "Admin can manage social links"
ON public.social_links FOR ALL
USING (public.get_user_role(auth.uid()) = 'admin')
WITH CHECK (public.get_user_role(auth.uid()) = 'admin');

-- ---------------- SITE SETTINGS POLICIES ----------------
DROP POLICY IF EXISTS "Public can view site settings" ON public.site_settings;
CREATE POLICY "Public can view site settings"
ON public.site_settings FOR SELECT
USING (true);

DROP POLICY IF EXISTS "Admin can manage site settings" ON public.site_settings;
CREATE POLICY "Admin can manage site settings"
ON public.site_settings FOR ALL
USING (public.get_user_role(auth.uid()) = 'admin')
WITH CHECK (public.get_user_role(auth.uid()) = 'admin');

-- ==============================================================================
-- 11. SEED DATA: CATEGORIES, SUBCATEGORIES, SOCIAL LINKS, & WEBSITE CONTENT
-- ==============================================================================

-- Main Categories
INSERT INTO public.categories (id, name, slug, parent_id, sort_order, is_active)
VALUES 
    ('11111111-1111-1111-1111-111111111111', 'Motion Graphics', 'motion-graphics', NULL, 1, true),
    ('22222222-2222-2222-2222-222222222222', 'Video Editing', 'video-editing', NULL, 2, true),
    ('33333333-3333-3333-3333-333333333333', 'Graphic Design', 'graphic-design', NULL, 3, true)
ON CONFLICT (slug) DO NOTHING;

-- Motion Graphics Subcategories
INSERT INTO public.categories (name, slug, parent_id, sort_order, is_active)
VALUES 
    ('Restaurant Ads', 'motion-restaurant-ads', '11111111-1111-1111-1111-111111111111', 1, true),
    ('Promotional / Commercial Video', 'motion-promotional-commercial', '11111111-1111-1111-1111-111111111111', 2, true),
    ('Before / After', 'motion-before-after', '11111111-1111-1111-1111-111111111111', 3, true),
    ('Logo & Title Animation', 'motion-logo-title-animation', '11111111-1111-1111-1111-111111111111', 4, true)
ON CONFLICT (slug) DO NOTHING;

-- Video Editing Subcategories
INSERT INTO public.categories (name, slug, parent_id, sort_order, is_active)
VALUES 
    ('Podcast Editing', 'video-podcast-editing', '22222222-2222-2222-2222-222222222222', 1, true),
    ('Short-form Content', 'video-short-form-content', '22222222-2222-2222-2222-222222222222', 2, true),
    ('Before / After', 'video-before-after', '22222222-2222-2222-2222-222222222222', 3, true),
    ('Educational Content', 'video-educational-content', '22222222-2222-2222-2222-222222222222', 4, true),
    ('Restaurant Ads', 'video-restaurant-ads', '22222222-2222-2222-2222-222222222222', 5, true)
ON CONFLICT (slug) DO NOTHING;

-- Graphic Design Subcategories
INSERT INTO public.categories (name, slug, parent_id, sort_order, is_active)
VALUES 
    ('Social Media Creatives', 'graphic-social-media-creatives', '33333333-3333-3333-3333-333333333333', 1, true),
    ('YouTube Thumbnails', 'graphic-youtube-thumbnails', '33333333-3333-3333-3333-333333333333', 2, true),
    ('AI Generated Concept Art', 'graphic-ai-generated-concept-art', '33333333-3333-3333-3333-333333333333', 3, true)
ON CONFLICT (slug) DO NOTHING;

-- Seed Social Links (Behance removed; Pinterest added as ready-to-configure)
INSERT INTO public.social_links (id, platform, label, url, icon_key, is_active, sort_order)
VALUES
    ('a1111111-1111-1111-1111-111111111111', 'LinkedIn', 'LinkedIn', 'https://www.linkedin.com/in/mostomotion/', 'fa-linkedin-in', true, 1),
    ('a2222222-2222-2222-2222-222222222222', 'YouTube', 'YouTube', 'https://www.youtube.com/@mosto.motion/videos', 'fa-youtube', true, 2),
    ('a3333333-3333-3333-3333-333333333333', 'Upwork', 'Upwork', 'https://www.upwork.com/freelancers/~01f4303787067d6f94', 'fa-upwork', true, 3),
    ('a4444444-4444-4444-4444-444444444444', 'Pinterest', 'Pinterest (Configure URL in Admin)', '', 'fa-pinterest-p', false, 4)
ON CONFLICT (id) DO NOTHING;

-- Seed Initial Website Content Sections
INSERT INTO public.website_content (content_key, content_type, content_value)
VALUES
    ('header', 'section', '{"brandText": "Mosto.Motion", "subtitle": "Motion & Video Expert", "ctaLabel": "ACCESS PORTFOLIO", "ctaUrl": "https://graphicsdesignermishat.my.canva.site/mosto", "navItems": [{"id": "home", "label": "Home", "visible": true, "order": 1}, {"id": "services", "label": "Services", "visible": true, "order": 2}, {"id": "portfolio", "label": "Portfolio", "visible": true, "order": 3}, {"id": "about", "label": "About", "visible": true, "order": 4}, {"id": "contact", "label": "Contact", "visible": true, "order": 5}]}'::jsonb),
    ('hero', 'section', '{"tagline": "Lucrative Visual Experiences", "headline": "Advanced motion graphics and cinematic post-production for modern brands.", "primaryCtaLabel": "VIEW WORK", "primaryCtaUrl": "https://drive.google.com/drive/folders/1NAQGoB7lrkkut_tndw7UYL_ZvYgcDwza?usp=drive_link", "secondaryCtaLabel": "GET IN TOUCH", "secondaryCtaUrl": "#contact"}'::jsonb),
    ('portfolio', 'section', '{"eyebrow": "Selected Work", "title": "The Gallery", "introText": "", "archiveCtaLabel": "VIEW DRIVE ARCHIVE", "archiveCtaUrl": "https://drive.google.com/drive/folders/1NAQGoB7lrkkut_tndw7UYL_ZvYgcDwza?usp=drive_link", "visible": true}'::jsonb),
    ('about', 'section', '{"eyebrow": "The Producer", "name": "Md. Mostofa Kamal", "bio": "I have experience in Graphics Design, Motion Design & Video Editing helping businesses like yours. I''m excited about your project and confident I can deliver high-quality results that exceed your expectations. Let''s work together to make this a success!", "photoUrl": "/mostoprofile.png", "resumeLabel": "GET CV", "resumeUrl": "https://drive.google.com/file/d/1wSz8vaayl4VWAkxdot2R4tyBx18udOQt/view?usp=drive_link"}'::jsonb),
    ('contact', 'section', '{"eyebrow": "Direct Bridge", "heading": "START PROJECT", "description": "", "email": "mostofaeeiubat1@gmail.com", "phone": "+880 1723 918351", "whatsappNumber": "8801723918351", "ctaLabel": "SEND MESSAGE", "formVisible": true}'::jsonb),
    ('footer', 'section', '{"footerText": "Mosto.Motion", "copyrightText": "Mosto.Motion"}'::jsonb),
    ('seo', 'section', '{"siteTitle": "MostoMotion - Md. Mostofa Kamal | Motion & Video Expert", "metaDescription": "A high-performance, personalized portfolio for Md. Mostofa Kamal, a motion graphics and video editing professional.", "ogImage": "/mostoprofile.png"}'::jsonb)
ON CONFLICT (content_key) DO NOTHING;

-- Initial Site Settings
INSERT INTO public.site_settings (setting_key, setting_value)
VALUES 
    ('gallery_config', '{"default_view": "featured", "autoplay_in_view": true, "enable_hover_portal": true}'::jsonb)
ON CONFLICT (setting_key) DO NOTHING;
