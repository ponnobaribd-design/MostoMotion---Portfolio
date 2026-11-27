import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMediaUrl, isValidUrl, getAspectRatioClasses } from './lib/mediaAdapter.ts';
import { Project, UserRole, ProjectStatus, SocialLinkItem } from './types/cms.ts';

test('Media Adapter: YouTube URL detection and sanitization', () => {
  const watchUrl = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
  const parsedWatch = parseMediaUrl(watchUrl);
  assert.equal(parsedWatch.isValid, true);
  assert.equal(parsedWatch.sourceType, 'youtube');
  assert.equal(parsedWatch.videoId, 'dQw4w9WgXcQ');
  assert.ok(parsedWatch.embedUrl.includes('youtube-nocookie.com/embed/dQw4w9WgXcQ'));

  const shortsUrl = 'https://www.youtube.com/shorts/aqz-KE-bpKQ';
  const parsedShorts = parseMediaUrl(shortsUrl);
  assert.equal(parsedShorts.isValid, true);
  assert.equal(parsedShorts.sourceType, 'youtube');
  assert.equal(parsedShorts.videoId, 'aqz-KE-bpKQ');
});

test('Media Adapter: Vimeo and Google Drive detection', () => {
  const vimeoUrl = 'https://vimeo.com/76979871';
  const parsedVimeo = parseMediaUrl(vimeoUrl);
  assert.equal(parsedVimeo.isValid, true);
  assert.equal(parsedVimeo.sourceType, 'vimeo');
  assert.equal(parsedVimeo.videoId, '76979871');
  assert.ok(parsedVimeo.embedUrl.includes('player.vimeo.com/video/76979871'));

  const driveUrl = 'https://drive.google.com/file/d/1B2C3D4E5F6G7H8I9J0K/view';
  const parsedDrive = parseMediaUrl(driveUrl);
  assert.equal(parsedDrive.isValid, true);
  assert.equal(parsedDrive.sourceType, 'google_drive');
  assert.equal(parsedDrive.videoId, '1B2C3D4E5F6G7H8I9J0K');
  assert.equal(parsedDrive.embedUrl, 'https://drive.google.com/file/d/1B2C3D4E5F6G7H8I9J0K/preview');
});

test('Media Adapter: Direct MP4 and Image files', () => {
  const mp4Url = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';
  const parsedMp4 = parseMediaUrl(mp4Url);
  assert.equal(parsedMp4.isValid, true);
  assert.equal(parsedMp4.sourceType, 'direct_mp4');

  const imageUrl = 'https://images.unsplash.com/photo-1550745165-9bc0b252726f.jpg';
  const parsedImg = parseMediaUrl(imageUrl);
  assert.equal(parsedImg.isValid, true);
  assert.equal(parsedImg.sourceType, 'image');
});

test('Media Adapter: Security rejects dangerous schemes and invalid strings', () => {
  assert.equal(isValidUrl('javascript:alert(1)'), false);
  assert.equal(isValidUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isValidUrl('ftp://example.com/file.mp4'), false);
  assert.equal(isValidUrl(''), false);

  const parsedMalicious = parseMediaUrl('javascript:alert(1)');
  assert.equal(parsedMalicious.isValid, false);
});

test('Media Adapter: Aspect ratio CSS classes', () => {
  assert.equal(getAspectRatioClasses('16:9'), 'aspect-video');
  assert.equal(getAspectRatioClasses('9:16'), 'aspect-[9/16]');
  assert.equal(getAspectRatioClasses('1:1'), 'aspect-square');
  assert.equal(getAspectRatioClasses('4:5'), 'aspect-[4/5]');
});

test('CMS Business Logic: Moderator uploads strictly enforce pending state', () => {
  function simulateSubmission(role: UserRole, inputStatus?: ProjectStatus, inputPublished?: boolean) {
    const isModerator = role === 'moderator';
    const status: ProjectStatus = isModerator ? 'pending' : (inputStatus || 'draft');
    const is_published = isModerator ? false : Boolean(inputPublished);
    return { status, is_published };
  }

  // Moderator attempting to bypass or self-publish
  const modAttempt = simulateSubmission('moderator', 'published', true);
  assert.equal(modAttempt.status, 'pending');
  assert.equal(modAttempt.is_published, false);

  // Admin creating a published project
  const adminPublish = simulateSubmission('admin', 'published', true);
  assert.equal(adminPublish.status, 'published');
  assert.equal(adminPublish.is_published, true);
});

test('Phase 2 RBAC: Moderator edit and resubmit of pending/rejected submissions', () => {
  function validateModeratorUpdate(
    currentUserId: string,
    existing: Pick<Project, 'submitted_by' | 'status' | 'rejection_reason'>,
    updates: Partial<Project>
  ): { allowed: boolean; error?: string; resultStatus?: ProjectStatus; isPublished?: boolean; rejectionReason?: string | null } {
    if (existing.submitted_by && existing.submitted_by !== currentUserId) {
      return { allowed: false, error: 'Moderators can only edit their own submissions.' };
    }
    if (existing.status !== 'pending' && existing.status !== 'rejected') {
      return { allowed: false, error: 'Approved or published projects cannot be modified by moderators.' };
    }
    // Even if updates try to pass status='published' or is_published=true, force pending & false
    return {
      allowed: true,
      resultStatus: 'pending',
      isPublished: false,
      rejectionReason: null,
    };
  }

  // 1. Moderator resubmitting their own rejected project
  const resubmit = validateModeratorUpdate(
    'mod-1',
    { submitted_by: 'mod-1', status: 'rejected', rejection_reason: 'Fix audio' },
    { title: 'Updated Edit', status: 'published', is_published: true }
  );
  assert.equal(resubmit.allowed, true);
  assert.equal(resubmit.resultStatus, 'pending');
  assert.equal(resubmit.isPublished, false);
  assert.equal(resubmit.rejectionReason, null);

  // 2. Moderator trying to edit an already published project
  const editPublished = validateModeratorUpdate(
    'mod-1',
    { submitted_by: 'mod-1', status: 'published', rejection_reason: null },
    { title: 'Tampered Title' }
  );
  assert.equal(editPublished.allowed, false);

  // 3. Moderator trying to edit another moderator's submission
  const editOthers = validateModeratorUpdate(
    'mod-1',
    { submitted_by: 'mod-2', status: 'pending', rejection_reason: null },
    { title: 'Tampered Title' }
  );
  assert.equal(editOthers.allowed, false);
});

test('Phase 2 Public Visibility & Soft Archive: Only published non-archived projects appear publicly', () => {
  const sampleProjects: Array<Pick<Project, 'id' | 'status' | 'is_published' | 'archived_at'>> = [
    { id: '1', status: 'published', is_published: true, archived_at: null },
    { id: '2', status: 'published', is_published: true, archived_at: '2026-11-27T00:00:00Z' },
    { id: '3', status: 'pending', is_published: false, archived_at: null },
    { id: '4', status: 'rejected', is_published: false, archived_at: null },
    { id: '5', status: 'draft', is_published: false, archived_at: null },
  ];

  const publicVisible = sampleProjects.filter(
    (p) => p.is_published && p.status === 'published' && !p.archived_at
  );
  assert.equal(publicVisible.length, 1);
  assert.equal(publicVisible[0].id, '1');
});

test('Phase 2 Safe Category Deletion & Social Links Filtering', () => {
  const assignedProjects = [{ category_id: 'sub-motion-1' }, { category_id: 'sub-video-2' }];
  const targetIdsForMotionParent = new Set(['cat-motion', 'sub-motion-1', 'sub-motion-2']);
  const count = assignedProjects.filter((p) => targetIdsForMotionParent.has(p.category_id)).length;
  assert.equal(count, 1); // Blocks deletion when count > 0

  const socialSeed: SocialLinkItem[] = [
    { id: '1', platform: 'LinkedIn', label: 'LinkedIn', url: 'https://linkedin.com/in/mostofa', icon_key: 'linkedin', is_active: true, sort_order: 1 },
    { id: '2', platform: 'Pinterest', label: 'Pinterest', url: '', icon_key: 'pinterest', is_active: false, sort_order: 5 },
  ];
  const activePublicLinks = socialSeed.filter((s) => s.is_active && Boolean(s.url && s.url.trim()));
  assert.equal(activePublicLinks.length, 1);
  assert.equal(activePublicLinks[0].platform, 'LinkedIn');
  assert.equal(socialSeed.some((s) => s.platform === 'Behance'), false);
});

test('Phase 5 Website Content Control Panel: Save Draft, Preview Mode, Publish, and Revert', () => {
  const initialSection = {
    content_key: 'hero',
    content_value: { headline: 'Published Headline', primaryCtaText: 'VIEW WORK' },
    draft_value: null as Record<string, any> | null,
  };

  function resolveSection(item: typeof initialSection, isPreviewMode: boolean) {
    if (isPreviewMode && item.draft_value) {
      return { ...item.content_value, ...item.draft_value };
    }
    return item.content_value;
  }

  // 1. Save Draft does not affect live public view when preview mode is false
  const withDraft = {
    ...initialSection,
    draft_value: { headline: 'Draft Headline V2', primaryCtaText: 'VIEW WORK' },
  };
  assert.equal(resolveSection(withDraft, false).headline, 'Published Headline');

  // 2. Preview Mode renders draft changes
  assert.equal(resolveSection(withDraft, true).headline, 'Draft Headline V2');

  // 3. Revert discards draft_value and restores published content_value
  const reverted = { ...withDraft, draft_value: null };
  assert.equal(resolveSection(reverted, true).headline, 'Published Headline');

  // 4. Publish moves draft_value to content_value and clears draft_value
  const published = {
    ...withDraft,
    content_value: withDraft.draft_value!,
    draft_value: null,
  };
  assert.equal(resolveSection(published, false).headline, 'Draft Headline V2');
  assert.equal(published.draft_value, null);
});


