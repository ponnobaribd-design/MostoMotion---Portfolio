import React, { useState, useEffect } from 'react';
import { useCMS, SEED_WEBSITE_CONTENT } from '../../context/CMSDataContext';

interface WebsiteContentTabProps {
  onPreviewLiveSite?: () => void;
}

type SectionKey = 'header' | 'hero' | 'portfolio' | 'services' | 'about' | 'contact' | 'footer' | 'seo';

const SECTION_META: { key: SectionKey; label: string; icon: string; description: string }[] = [
  {
    key: 'header',
    label: 'Header & Nav',
    icon: 'fa-compass',
    description: 'Manage brand subtitle, navigation links, visibility, ordering, and header CTA.',
  },
  {
    key: 'hero',
    label: 'Hero Section',
    icon: 'fa-bolt',
    description: 'Edit hero tagline badge, main description, and primary/secondary call-to-action buttons.',
  },
  {
    key: 'portfolio',
    label: 'Portfolio Section',
    icon: 'fa-film',
    description: 'Configure portfolio eyebrow heading, Drive archive link, and empty state message.',
  },
  {
    key: 'services',
    label: 'Services Section',
    icon: 'fa-layer-group',
    description: 'Manage core capabilities section headings and service cards.',
  },
  {
    key: 'about',
    label: 'About & Skills',
    icon: 'fa-user-astronaut',
    description: 'Edit producer bio, resume/CV link, skills proficiency bars, and client testimonials.',
  },
  {
    key: 'contact',
    label: 'Contact Section',
    icon: 'fa-paper-plane',
    description: 'Update direct email, WhatsApp phone details, and contact form settings.',
  },
  {
    key: 'footer',
    label: 'Footer',
    icon: 'fa-shoe-prints',
    description: 'Manage footer copyright brand text and optional tagline.',
  },
  {
    key: 'seo',
    label: 'SEO & OpenGraph',
    icon: 'fa-magnifying-glass-chart',
    description: 'Configure page title, meta description, OpenGraph share cards, and indexing settings.',
  },
];

export const WebsiteContentTab: React.FC<WebsiteContentTabProps> = ({ onPreviewLiveSite }) => {
  const {
    websiteContent,
    saveWebsiteContentDraft,
    publishWebsiteContent,
    revertWebsiteContentDraft,
    isDraftPreviewMode,
    setIsDraftPreviewMode,
  } = useCMS();

  const [activeSection, setActiveSection] = useState<SectionKey>('header');
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [hasUnsavedEdits, setHasUnsavedEdits] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  // Load section content (preferring draft_value if a saved draft exists, else content_value, merged with seed defaults)
  useEffect(() => {
    const seedVal = SEED_WEBSITE_CONTENT[activeSection]?.content_value || {};
    const currentItem = websiteContent[activeSection];
    const baseVal = currentItem?.draft_value
      ? { ...seedVal, ...currentItem.content_value, ...currentItem.draft_value }
      : { ...seedVal, ...(currentItem?.content_value || {}) };
    setFormData(JSON.parse(JSON.stringify(baseVal)));
    setHasUnsavedEdits(false);
    setFeedback(null);
  }, [activeSection, websiteContent]);

  const currentItem = websiteContent[activeSection];
  const hasSavedDraft = Boolean(currentItem?.draft_value);

  const updateField = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setHasUnsavedEdits(true);
  };

  const handleSaveDraft = async () => {
    setIsSaving(true);
    setFeedback(null);
    const res = await saveWebsiteContentDraft(activeSection, formData);
    setIsSaving(false);
    if (res.success) {
      setHasUnsavedEdits(false);
      setFeedback({
        type: 'info',
        message: `Draft saved for "${SECTION_META.find((s) => s.key === activeSection)?.label}". Click "Preview Changes" or "Publish Changes" when ready.`,
      });
    } else {
      setFeedback({ type: 'error', message: res.error || 'Failed to save draft.' });
    }
  };

  const handlePublish = async () => {
    setIsSaving(true);
    setFeedback(null);
    const res = await publishWebsiteContent(activeSection, formData);
    setIsSaving(false);
    if (res.success) {
      setHasUnsavedEdits(false);
      setFeedback({
        type: 'success',
        message: `Published "${SECTION_META.find((s) => s.key === activeSection)?.label}" to the live public website!`,
      });
    } else {
      setFeedback({ type: 'error', message: res.error || 'Failed to publish changes.' });
    }
  };

  const handleRevert = async () => {
    setIsSaving(true);
    setFeedback(null);
    const res = await revertWebsiteContentDraft(activeSection);
    setIsSaving(false);
    if (res.success) {
      const seedVal = SEED_WEBSITE_CONTENT[activeSection]?.content_value || {};
      const publishedVal = { ...seedVal, ...(websiteContent[activeSection]?.content_value || {}) };
      setFormData(JSON.parse(JSON.stringify(publishedVal)));
      setHasUnsavedEdits(false);
      setFeedback({
        type: 'info',
        message: 'Reverted draft and unsaved edits back to the currently published version.',
      });
    } else {
      setFeedback({ type: 'error', message: res.error || 'Failed to revert draft.' });
    }
  };

  const handlePreviewChanges = async () => {
    if (hasUnsavedEdits) {
      await saveWebsiteContentDraft(activeSection, formData);
      setHasUnsavedEdits(false);
    }
    setIsDraftPreviewMode(true);
    if (onPreviewLiveSite) {
      onPreviewLiveSite();
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header Banner */}
      <div className="glass p-6 rounded-2xl border border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <i className="fas fa-sliders text-[#00ff9d]"></i>
            <h2 className="header-font text-lg font-black tracking-wider uppercase text-white">
              Website Content Control Panel
            </h2>
          </div>
          <p className="text-xs font-mono text-white/60 mt-1">
            Edit any website section, save drafts, preview changes on the live layout, or publish immediately without touching source code.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsDraftPreviewMode(!isDraftPreviewMode)}
            className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold border transition-all cursor-pointer flex items-center gap-2 ${
              isDraftPreviewMode
                ? 'bg-amber-400/20 text-amber-300 border-amber-400/40'
                : 'bg-white/5 text-white/60 border-white/10 hover:text-white'
            }`}
          >
            <i className={`fas ${isDraftPreviewMode ? 'fa-eye' : 'fa-eye-slash'}`}></i>
            <span>Draft Mode: {isDraftPreviewMode ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={handlePreviewChanges}
            className="px-4 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 text-xs font-mono font-bold transition-all cursor-pointer flex items-center gap-2"
          >
            <i className="fas fa-up-right-from-square text-[11px]"></i>
            <span>Preview Changes on Site</span>
          </button>
        </div>
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar: Section Selector */}
        <div className="lg:col-span-3 glass p-3 rounded-2xl border border-white/10 space-y-1.5">
          <div className="px-3 py-2 text-[10px] font-mono uppercase tracking-widest text-white/40 font-bold">
            Website Sections
          </div>
          {SECTION_META.map((sec) => {
            const isSelected = activeSection === sec.key;
            const itemHasDraft = Boolean(websiteContent[sec.key]?.draft_value);
            return (
              <button
                key={sec.key}
                type="button"
                onClick={() => setActiveSection(sec.key)}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-left text-xs font-mono transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#00ff9d]/15 text-[#00ff9d] border border-[#00ff9d]/40 font-bold'
                    : 'text-white/70 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-2.5 truncate">
                  <i className={`fas ${sec.icon} w-4 text-center text-xs`}></i>
                  <span className="truncate">{sec.label}</span>
                </div>
                {itemHasDraft && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/30 text-[9px] font-mono uppercase">
                    Draft
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Right Editor Area */}
        <div className="lg:col-span-9 glass p-6 rounded-2xl border border-white/10 space-y-6">
          {/* Section Header & Status Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/10">
            <div>
              <div className="flex items-center gap-2.5">
                <h3 className="header-font text-base font-black uppercase tracking-wider text-white">
                  {SECTION_META.find((s) => s.key === activeSection)?.label}
                </h3>
                {hasSavedDraft && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30 text-[10px] font-mono font-bold">
                    Unpublished Draft Saved
                  </span>
                )}
                {hasUnsavedEdits && (
                  <span className="px-2 py-0.5 rounded-full bg-cyan-400/20 text-cyan-300 border border-cyan-400/30 text-[10px] font-mono font-bold">
                    Unsaved Edits
                  </span>
                )}
              </div>
              <p className="text-xs font-mono text-white/50 mt-1">
                {SECTION_META.find((s) => s.key === activeSection)?.description}
              </p>
            </div>

            {/* Action Buttons: Revert, Save Draft, Publish */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isSaving || (!hasUnsavedEdits && !hasSavedDraft)}
                onClick={handleRevert}
                className="px-3 py-2 rounded-xl bg-white/5 hover:bg-red-500/15 text-white/60 hover:text-red-300 border border-white/10 hover:border-red-500/30 text-xs font-mono transition-all disabled:opacity-40 cursor-pointer"
                title="Discard draft and revert to published content"
              >
                <i className="fas fa-rotate-left mr-1.5"></i>
                Revert
              </button>

              <button
                type="button"
                disabled={isSaving}
                onClick={handleSaveDraft}
                className="px-3.5 py-2 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border border-amber-400/30 text-xs font-mono font-bold transition-all disabled:opacity-40 cursor-pointer"
              >
                <i className="fas fa-floppy-disk mr-1.5"></i>
                Save Draft
              </button>

              <button
                type="button"
                disabled={isSaving}
                onClick={handlePublish}
                className="px-4 py-2 rounded-xl bg-[#00ff9d] hover:bg-[#00ff9d]/90 text-black text-xs font-mono font-black uppercase tracking-wider transition-all disabled:opacity-40 cursor-pointer shadow-[0_0_15px_rgba(0,255,157,0.3)]"
              >
                <i className="fas fa-cloud-arrow-up mr-1.5"></i>
                Publish Changes
              </button>
            </div>
          </div>

          {/* Feedback Alert */}
          {feedback && (
            <div
              className={`p-3.5 rounded-xl border text-xs font-mono flex items-center justify-between ${
                feedback.type === 'success'
                  ? 'bg-[#00ff9d]/10 border-[#00ff9d]/30 text-[#00ff9d]'
                  : feedback.type === 'error'
                  ? 'bg-red-500/10 border-red-500/30 text-red-300'
                  : 'bg-cyan-500/10 border-cyan-500/30 text-cyan-300'
              }`}
            >
              <div className="flex items-center gap-2">
                <i
                  className={`fas ${
                    feedback.type === 'success'
                      ? 'fa-circle-check'
                      : feedback.type === 'error'
                      ? 'fa-triangle-exclamation'
                      : 'fa-circle-info'
                  }`}
                ></i>
                <span>{feedback.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="text-white/50 hover:text-white ml-4 cursor-pointer"
              >
                <i className="fas fa-xmark"></i>
              </button>
            </div>
          )}

          {/* SECTION 1: HEADER & NAVIGATION */}
          {activeSection === 'header' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Brand Name (Copyright & Aria)
                  </label>
                  <input
                    type="text"
                    value={formData.brandName || ''}
                    onChange={(e) => updateField('brandName', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Logo Subtitle Text
                  </label>
                  <input
                    type="text"
                    value={formData.subtitle || ''}
                    onChange={(e) => updateField('subtitle', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Header CTA Button Label
                  </label>
                  <input
                    type="text"
                    value={formData.ctaText || ''}
                    onChange={(e) => updateField('ctaText', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Header CTA Destination URL
                  </label>
                  <input
                    type="text"
                    value={formData.ctaHref || ''}
                    onChange={(e) => updateField('ctaHref', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
              </div>

              {/* Navigation Menu Items */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-mono uppercase text-white/60">
                    Navigation Menu Items (Order, Labels & Visibility)
                  </label>
                </div>

                <div className="space-y-2">
                  {(Array.isArray(formData.navItems) ? formData.navItems : []).map((navItem: any, idx: number, arr: any[]) => (
                    <div
                      key={navItem.id || idx}
                      className="flex flex-wrap sm:flex-nowrap items-center gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/10"
                    >
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => {
                            const copy = [...arr];
                            const temp = copy[idx - 1];
                            copy[idx - 1] = copy[idx];
                            copy[idx] = temp;
                            updateField('navItems', copy);
                          }}
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 disabled:opacity-30 cursor-pointer"
                          title="Move Up"
                        >
                          <i className="fas fa-arrow-up text-[10px]"></i>
                        </button>
                        <button
                          type="button"
                          disabled={idx === arr.length - 1}
                          onClick={() => {
                            const copy = [...arr];
                            const temp = copy[idx + 1];
                            copy[idx + 1] = copy[idx];
                            copy[idx] = temp;
                            updateField('navItems', copy);
                          }}
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 disabled:opacity-30 cursor-pointer"
                          title="Move Down"
                        >
                          <i className="fas fa-arrow-down text-[10px]"></i>
                        </button>
                      </div>

                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={navItem.label || ''}
                          onChange={(e) => {
                            const copy = [...arr];
                            copy[idx] = { ...copy[idx], label: e.target.value };
                            updateField('navItems', copy);
                          }}
                          placeholder="Label (e.g. Home)"
                          className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                        />
                        <input
                          type="text"
                          value={navItem.href || `#${navItem.id || ''}`}
                          onChange={(e) => {
                            const copy = [...arr];
                            copy[idx] = { ...copy[idx], href: e.target.value };
                            updateField('navItems', copy);
                          }}
                          placeholder="Anchor (e.g. #home)"
                          className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-xs font-mono text-white/70 focus:outline-none focus:border-[#00ff9d]"
                        />
                      </div>

                      <label className="flex items-center gap-2 text-xs font-mono text-white/70 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={navItem.visible !== false}
                          onChange={(e) => {
                            const copy = [...arr];
                            copy[idx] = { ...copy[idx], visible: e.target.checked };
                            updateField('navItems', copy);
                          }}
                          className="accent-[#00ff9d]"
                        />
                        <span>Visible</span>
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* SECTION 2: HERO SECTION */}
          {activeSection === 'hero' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-white/[0.03] border border-white/10">
                <div className="flex-1">
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Hero Tagline / Availability Badge Text
                  </label>
                  <input
                    type="text"
                    value={formData.availabilityText || ''}
                    onChange={(e) => updateField('availabilityText', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
                <label className="flex items-center gap-2.5 text-xs font-mono text-white/80 cursor-pointer pt-4">
                  <input
                    type="checkbox"
                    checked={formData.availabilityVisible !== false}
                    onChange={(e) => updateField('availabilityVisible', e.target.checked)}
                    className="accent-[#00ff9d] w-4 h-4"
                  />
                  <span>Show Tagline Badge</span>
                </label>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                  Hero Main Headline / Value Proposition
                </label>
                <textarea
                  rows={2}
                  value={formData.headline || ''}
                  onChange={(e) => updateField('headline', e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Primary CTA Button Text
                  </label>
                  <input
                    type="text"
                    value={formData.primaryCtaText || ''}
                    onChange={(e) => updateField('primaryCtaText', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Primary CTA Target URL
                  </label>
                  <input
                    type="text"
                    value={formData.primaryCtaHref || ''}
                    onChange={(e) => updateField('primaryCtaHref', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Secondary CTA Button Text
                  </label>
                  <input
                    type="text"
                    value={formData.secondaryCtaText || ''}
                    onChange={(e) => updateField('secondaryCtaText', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Secondary CTA Target URL
                  </label>
                  <input
                    type="text"
                    value={formData.secondaryCtaHref || ''}
                    onChange={(e) => updateField('secondaryCtaHref', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Bottom Portfolio Button Text
                  </label>
                  <input
                    type="text"
                    value={formData.tertiaryCtaText || ''}
                    onChange={(e) => updateField('tertiaryCtaText', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Bottom Portfolio Target URL
                  </label>
                  <input
                    type="text"
                    value={formData.tertiaryCtaHref || ''}
                    onChange={(e) => updateField('tertiaryCtaHref', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* SECTION 3: PORTFOLIO SECTION */}
          {activeSection === 'portfolio' && (
            <div className="space-y-5">
              <label className="flex items-center gap-2.5 text-xs font-mono text-white/80 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.visible !== false}
                  onChange={(e) => updateField('visible', e.target.checked)}
                  className="accent-[#00ff9d] w-4 h-4"
                />
                <span>Show Portfolio Section on Public Website</span>
              </label>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Section Eyebrow Label
                  </label>
                  <input
                    type="text"
                    value={formData.eyebrow || ''}
                    onChange={(e) => updateField('eyebrow', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Empty Category Fallback Message
                  </label>
                  <input
                    type="text"
                    value={formData.emptyStateMessage || ''}
                    onChange={(e) => updateField('emptyStateMessage', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Archive Link Label
                  </label>
                  <input
                    type="text"
                    value={formData.archiveCtaLabel || ''}
                    onChange={(e) => updateField('archiveCtaLabel', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Archive Link URL
                  </label>
                  <input
                    type="text"
                    value={formData.archiveCtaUrl || ''}
                    onChange={(e) => updateField('archiveCtaUrl', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* SECTION 4: SERVICES SECTION */}
          {activeSection === 'services' && (
            <div className="space-y-6">
              <label className="flex items-center gap-2.5 text-xs font-mono text-white/80 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.visible !== false}
                  onChange={(e) => updateField('visible', e.target.checked)}
                  className="accent-[#00ff9d] w-4 h-4"
                />
                <span>Show Services Section on Public Website</span>
              </label>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Section Eyebrow Label
                  </label>
                  <input
                    type="text"
                    value={formData.eyebrow || ''}
                    onChange={(e) => updateField('eyebrow', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Section Main Heading
                  </label>
                  <input
                    type="text"
                    value={formData.heading || ''}
                    onChange={(e) => updateField('heading', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
              </div>

              {/* Service Cards Editor */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-mono uppercase text-white/60">
                    Service Cards ({Array.isArray(formData.items) ? formData.items.length : 0})
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const current = Array.isArray(formData.items) ? formData.items : [];
                      updateField('items', [
                        ...current,
                        {
                          id: `srv-${Date.now()}`,
                          title: 'New Service',
                          description: 'Describe this service offering.',
                          icon: 'fa-bolt-lightning',
                          features: ['Deliverable 1', 'Deliverable 2'],
                        },
                      ]);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#00ff9d]/15 text-[#00ff9d] border border-[#00ff9d]/30 text-xs font-mono font-bold hover:bg-[#00ff9d]/25 cursor-pointer"
                  >
                    <i className="fas fa-plus mr-1.5"></i>
                    Add Service Card
                  </button>
                </div>

                <div className="space-y-4">
                  {(Array.isArray(formData.items) ? formData.items : []).map((srv: any, idx: number, arr: any[]) => (
                    <div
                      key={srv.id || idx}
                      className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono font-bold text-[#00ff9d]">
                          #{idx + 1} — {srv.title}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => {
                              const copy = [...arr];
                              const temp = copy[idx - 1];
                              copy[idx - 1] = copy[idx];
                              copy[idx] = temp;
                              updateField('items', copy);
                            }}
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 disabled:opacity-30 cursor-pointer"
                          >
                            <i className="fas fa-arrow-up text-[10px]"></i>
                          </button>
                          <button
                            type="button"
                            disabled={idx === arr.length - 1}
                            onClick={() => {
                              const copy = [...arr];
                              const temp = copy[idx + 1];
                              copy[idx + 1] = copy[idx];
                              copy[idx] = temp;
                              updateField('items', copy);
                            }}
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 disabled:opacity-30 cursor-pointer"
                          >
                            <i className="fas fa-arrow-down text-[10px]"></i>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              updateField(
                                'items',
                                arr.filter((_, i) => i !== idx)
                              );
                            }}
                            className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 cursor-pointer"
                            title="Remove Service Card"
                          >
                            <i className="fas fa-trash text-[10px]"></i>
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[10px] font-mono uppercase text-white/40 mb-1">
                            Service Title
                          </label>
                          <input
                            type="text"
                            value={srv.title || ''}
                            onChange={(e) => {
                              const copy = [...arr];
                              copy[idx] = { ...copy[idx], title: e.target.value };
                              updateField('items', copy);
                            }}
                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs font-mono text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-mono uppercase text-white/40 mb-1">
                            FontAwesome Icon Class
                          </label>
                          <input
                            type="text"
                            value={srv.icon || ''}
                            onChange={(e) => {
                              const copy = [...arr];
                              copy[idx] = { ...copy[idx], icon: e.target.value };
                              updateField('items', copy);
                            }}
                            placeholder="fa-bolt-lightning"
                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs font-mono text-white"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-mono uppercase text-white/40 mb-1">
                          Description
                        </label>
                        <textarea
                          rows={2}
                          value={srv.description || ''}
                          onChange={(e) => {
                            const copy = [...arr];
                            copy[idx] = { ...copy[idx], description: e.target.value };
                            updateField('items', copy);
                          }}
                          className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs font-mono text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-mono uppercase text-white/40 mb-1">
                          Features (Comma-separated list)
                        </label>
                        <input
                          type="text"
                          value={Array.isArray(srv.features) ? srv.features.join(', ') : ''}
                          onChange={(e) => {
                            const copy = [...arr];
                            copy[idx] = {
                              ...copy[idx],
                              features: e.target.value
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean),
                            };
                            updateField('items', copy);
                          }}
                          className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs font-mono text-white"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* SECTION 5: ABOUT, SKILLS & TESTIMONIALS */}
          {activeSection === 'about' && (
            <div className="space-y-6">
              <label className="flex items-center gap-2.5 text-xs font-mono text-white/80 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.visible !== false}
                  onChange={(e) => updateField('visible', e.target.checked)}
                  className="accent-[#00ff9d] w-4 h-4"
                />
                <span>Show About Section on Public Website</span>
              </label>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Eyebrow Label
                  </label>
                  <input
                    type="text"
                    value={formData.badgeText || ''}
                    onChange={(e) => updateField('badgeText', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Success Rate Badge Text
                  </label>
                  <input
                    type="text"
                    value={formData.successBadgeText || ''}
                    onChange={(e) => updateField('successBadgeText', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                  Bio / Introduction Paragraph
                </label>
                <textarea
                  rows={3}
                  value={formData.bioParagraph1 || ''}
                  onChange={(e) => updateField('bioParagraph1', e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Resume / CV Button Label
                  </label>
                  <input
                    type="text"
                    value={formData.resumeLabel || ''}
                    onChange={(e) => updateField('resumeLabel', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Resume / CV URL
                  </label>
                  <input
                    type="text"
                    value={formData.resumeUrl || ''}
                    onChange={(e) => updateField('resumeUrl', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
              </div>

              {/* Skills List Editor */}
              <div className="space-y-3 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-mono uppercase text-white/60">
                    Skills & Software Proficiency
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const current = Array.isArray(formData.skills) ? formData.skills : [];
                      updateField('skills', [
                        ...current,
                        { name: 'New Tool', icon: 'fa-wand-magic-sparkles', level: 90 },
                      ]);
                    }}
                    className="px-3 py-1 rounded-xl bg-[#00ff9d]/15 text-[#00ff9d] border border-[#00ff9d]/30 text-xs font-mono font-bold cursor-pointer"
                  >
                    + Add Skill
                  </button>
                </div>

                <div className="space-y-2">
                  {(Array.isArray(formData.skills) ? formData.skills : []).map((sk: any, idx: number, arr: any[]) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2.5 rounded-xl bg-white/[0.03] border border-white/10"
                    >
                      <input
                        type="text"
                        value={sk.name || ''}
                        onChange={(e) => {
                          const copy = [...arr];
                          copy[idx] = { ...copy[idx], name: e.target.value };
                          updateField('skills', copy);
                        }}
                        placeholder="Skill Name"
                        className="sm:col-span-4 bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white"
                      />
                      <input
                        type="text"
                        value={sk.icon || ''}
                        onChange={(e) => {
                          const copy = [...arr];
                          copy[idx] = { ...copy[idx], icon: e.target.value };
                          updateField('skills', copy);
                        }}
                        placeholder="Icon (fa-bolt-lightning)"
                        className="sm:col-span-4 bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white/70"
                      />
                      <div className="sm:col-span-3 flex items-center gap-2">
                        <input
                          type="number"
                          min={10}
                          max={100}
                          value={sk.level ?? 90}
                          onChange={(e) => {
                            const copy = [...arr];
                            copy[idx] = { ...copy[idx], level: Number(e.target.value) };
                            updateField('skills', copy);
                          }}
                          className="w-16 bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs font-mono text-[#00ff9d]"
                        />
                        <span className="text-xs font-mono text-white/40">%</span>
                      </div>
                      <div className="sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => updateField('skills', arr.filter((_, i) => i !== idx))}
                          className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 cursor-pointer"
                        >
                          <i className="fas fa-trash text-[10px]"></i>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* SECTION 6: CONTACT SECTION */}
          {activeSection === 'contact' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-6">
                <label className="flex items-center gap-2.5 text-xs font-mono text-white/80 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.visible !== false}
                    onChange={(e) => updateField('visible', e.target.checked)}
                    className="accent-[#00ff9d] w-4 h-4"
                  />
                  <span>Show Contact Section</span>
                </label>

                <label className="flex items-center gap-2.5 text-xs font-mono text-white/80 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.formVisible !== false}
                    onChange={(e) => updateField('formVisible', e.target.checked)}
                    className="accent-[#00ff9d] w-4 h-4"
                  />
                  <span>Show Direct Inquiry Form</span>
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Section Eyebrow Label
                  </label>
                  <input
                    type="text"
                    value={formData.eyebrow || ''}
                    onChange={(e) => updateField('eyebrow', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Submit Button Text
                  </label>
                  <input
                    type="text"
                    value={formData.submitButtonText || ''}
                    onChange={(e) => updateField('submitButtonText', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Contact Email Address
                  </label>
                  <input
                    type="email"
                    value={formData.email || ''}
                    onChange={(e) => updateField('email', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Display Phone Number
                  </label>
                  <input
                    type="text"
                    value={formData.phone || ''}
                    onChange={(e) => updateField('phone', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                  WhatsApp Direct Number (Digits only, e.g. 8801723918351)
                </label>
                <input
                  type="text"
                  value={formData.whatsappNumber || ''}
                  onChange={(e) => updateField('whatsappNumber', e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                />
              </div>
            </div>
          )}

          {/* SECTION 7: FOOTER */}
          {activeSection === 'footer' && (
            <div className="space-y-5">
              <div>
                <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                  Copyright Brand Text
                </label>
                <input
                  type="text"
                  value={formData.copyrightText || ''}
                  onChange={(e) => updateField('copyrightText', e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                  Optional Footer Tagline
                </label>
                <input
                  type="text"
                  value={formData.tagline || ''}
                  onChange={(e) => updateField('tagline', e.target.value)}
                  placeholder="Optional sub-caption under copyright"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                />
              </div>
            </div>
          )}

          {/* SECTION 8: SEO & OPENGRAPH */}
          {activeSection === 'seo' && (
            <div className="space-y-5">
              <div>
                <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                  Browser Page Title (`&lt;title&gt;`)
                </label>
                <input
                  type="text"
                  value={formData.siteTitle || ''}
                  onChange={(e) => updateField('siteTitle', e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                  Meta Description
                </label>
                <textarea
                  rows={2}
                  value={formData.metaDescription || ''}
                  onChange={(e) => updateField('metaDescription', e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Open Graph Title (`og:title`)
                  </label>
                  <input
                    type="text"
                    value={formData.ogTitle || ''}
                    onChange={(e) => updateField('ogTitle', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Open Graph Image URL (`og:image`)
                  </label>
                  <input
                    type="text"
                    value={formData.ogImage || ''}
                    onChange={(e) => updateField('ogImage', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                  Open Graph Description (`og:description`)
                </label>
                <textarea
                  rows={2}
                  value={formData.ogDescription || ''}
                  onChange={(e) => updateField('ogDescription', e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <div>
                  <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                    Canonical URL
                  </label>
                  <input
                    type="text"
                    value={formData.canonicalUrl || ''}
                    onChange={(e) => updateField('canonicalUrl', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                  />
                </div>
                <label className="flex items-center gap-2.5 text-xs font-mono text-white/80 cursor-pointer pt-4">
                  <input
                    type="checkbox"
                    checked={formData.indexable !== false}
                    onChange={(e) => updateField('indexable', e.target.checked)}
                    className="accent-[#00ff9d] w-4 h-4"
                  />
                  <span>Allow Search Engines to Index Site (`index, follow`)</span>
                </label>
              </div>

              {/* Search Engine Result Snippet Preview */}
              <div className="p-4 rounded-xl bg-black/40 border border-white/10 space-y-1">
                <div className="text-[10px] font-mono uppercase tracking-wider text-white/40 mb-1">
                  Search Engine Result Preview
                </div>
                <div className="text-xs font-mono text-emerald-400 truncate">
                  {formData.canonicalUrl || 'https://mostomotion.netlify.app/'}
                </div>
                <div className="text-sm font-bold text-cyan-300 truncate">
                  {formData.siteTitle || 'MostoMotion - Md. Mostofa Kamal | Motion & Video Expert'}
                </div>
                <div className="text-xs text-white/60 line-clamp-2">
                  {formData.metaDescription || 'A high-performance, personalized portfolio for Md. Mostofa Kamal.'}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default WebsiteContentTab;
