import React, { useState, useMemo } from 'react';
import { useCMS } from '../../context/CMSDataContext';
import { Project, CMSAspectRatio, ProjectStatus } from '../../types/cms';
import { parseMediaUrl } from '../../lib/mediaAdapter';
import SmartMediaRenderer from '../media/SmartMediaRenderer';

export const ProjectManagerTab: React.FC = () => {
  const {
    projects,
    categories,
    createProject,
    updateProject,
    deleteProject,
    archiveProject,
    restoreProject,
    reorderProject,
    duplicateProject,
    togglePublish,
    toggleFeatured,
  } = useCMS();

  // Search and filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'archived' | ProjectStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [showCaseStudyFields, setShowCaseStudyFields] = useState(false);
  const [showModalPreview, setShowModalPreview] = useState(false);

  // Form states
  const [formData, setFormData] = useState<{
    title: string;
    description: string;
    category_id: string;
    media_url: string;
    poster_url: string;
    aspect_ratio: CMSAspectRatio;
    is_featured: boolean;
    is_published: boolean;
    status: ProjectStatus;
    client_name: string;
    project_date: string;
    role_deliverables: string;
    project_goal: string;
    tools_used: string;
    outcome: string;
  }>({
    title: '',
    description: '',
    category_id: '',
    media_url: '',
    poster_url: '',
    aspect_ratio: '16:9',
    is_featured: false,
    is_published: true,
    status: 'published',
    client_name: '',
    project_date: '',
    role_deliverables: '',
    project_goal: '',
    tools_used: '',
    outcome: '',
  });

  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Flatten subcategories for easy dropdown selection
  const flatSubcategories = useMemo(() => {
    const list: { id: string; name: string; parentName: string }[] = [];
    categories.forEach((cat) => {
      cat.subcategories?.forEach((sub) => {
        list.push({
          id: sub.id,
          name: sub.name,
          parentName: cat.name,
        });
      });
    });
    return list;
  }, [categories]);

  // Open Add Modal
  const handleOpenAdd = () => {
    setEditingProject(null);
    setFormData({
      title: '',
      description: '',
      category_id: flatSubcategories[0]?.id || '',
      media_url: '',
      poster_url: '',
      aspect_ratio: '16:9',
      is_featured: false,
      is_published: true,
      status: 'published',
      client_name: '',
      project_date: '',
      role_deliverables: '',
      project_goal: '',
      tools_used: '',
      outcome: '',
    });
    setShowCaseStudyFields(false);
    setShowModalPreview(false);
    setFormError('');
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (project: Project) => {
    setEditingProject(project);
    const hasCaseMeta = Boolean(
      project.client_name ||
        project.project_date ||
        project.role_deliverables ||
        project.project_goal ||
        project.tools_used ||
        project.outcome
    );
    setFormData({
      title: project.title,
      description: project.description || '',
      category_id: project.category_id,
      media_url: project.media_url,
      poster_url: project.poster_url || '',
      aspect_ratio: project.aspect_ratio,
      is_featured: project.is_featured,
      is_published: project.is_published,
      status: project.status,
      client_name: project.client_name || '',
      project_date: project.project_date || '',
      role_deliverables: project.role_deliverables || '',
      project_goal: project.project_goal || '',
      tools_used: project.tools_used || '',
      outcome: project.outcome || '',
    });
    setShowCaseStudyFields(hasCaseMeta);
    setShowModalPreview(false);
    setFormError('');
    setIsModalOpen(true);
  };

  // Form Submit
  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      setFormError('Project title is required');
      return;
    }
    if (!formData.media_url.trim()) {
      setFormError('Media URL is required');
      return;
    }
    if (!formData.category_id) {
      setFormError('Please select a category');
      return;
    }

    setIsSubmitting(true);
    setFormError('');

    const payload: Partial<Project> = {
      ...formData,
      status: formData.is_published ? 'published' : formData.status === 'published' ? 'draft' : formData.status,
      client_name: formData.client_name.trim() || null,
      project_date: formData.project_date.trim() || null,
      role_deliverables: formData.role_deliverables.trim() || null,
      project_goal: formData.project_goal.trim() || null,
      tools_used: formData.tools_used.trim() || null,
      outcome: formData.outcome.trim() || null,
    };

    try {
      if (editingProject) {
        const res = await updateProject(editingProject.id, payload);
        if (!res.success) throw new Error(res.error);
      } else {
        const res = await createProject(payload);
        if (!res.success) throw new Error(res.error);
      }
      setIsModalOpen(false);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filtered projects sorted by sort_order
  const filteredProjects = useMemo(() => {
    return [...projects]
      .sort((a, b) => a.sort_order - b.sort_order)
      .filter((p) => {
        if (statusFilter === 'archived') {
          if (!p.archived_at) return false;
        } else {
          if (p.archived_at) return false;
          if (statusFilter !== 'all' && p.status !== statusFilter) {
            return false;
          }
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchesTitle = p.title.toLowerCase().includes(q);
          const matchesDesc = (p.description || '').toLowerCase().includes(q);
          const matchesClient = (p.client_name || '').toLowerCase().includes(q);
          if (!matchesTitle && !matchesDesc && !matchesClient) return false;
        }
        if (categoryFilter !== 'all' && p.category_id !== categoryFilter) {
          return false;
        }
        return true;
      });
  }, [projects, searchQuery, statusFilter, categoryFilter]);

  const activeProjectsCount = projects.filter((p) => !p.archived_at).length;
  const archivedProjectsCount = projects.filter((p) => Boolean(p.archived_at)).length;

  // Live media preview in modal
  const livePreview = parseMediaUrl(formData.media_url);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Header & Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="header-font text-2xl font-black text-white uppercase tracking-tight">
            Project Manager
          </h2>
          <p className="text-white/50 text-xs font-mono">
            Create, curate, publish, archive, and reorder video & design showcase items.
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="py-3 px-5 rounded-xl bg-gradient-to-r from-[#00ff9d] to-cyan-400 text-black font-bold header-font text-xs tracking-wider uppercase flex items-center gap-2 hover:shadow-[0_0_20px_rgba(0,255,157,0.3)] transition-all cursor-pointer self-start md:self-auto"
        >
          <i className="fas fa-plus"></i>
          <span>New Project</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="glass p-4 rounded-2xl border border-white/10 flex flex-wrap items-center gap-3">
        {/* Search Input */}
        <div className="relative flex-1 min-w-[220px]">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search projects by title, description, or client..."
            className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2 pl-9 text-xs font-mono text-white placeholder-white/30 focus:outline-none focus:border-[#00ff9d]"
          />
          <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-white/30 text-xs"></i>
        </div>

        {/* Status Filter */}
        <div className="flex items-center gap-1.5 text-xs font-mono">
          <span className="text-white/40 uppercase text-[10px]">Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
          >
            <option value="all">All Active ({activeProjectsCount})</option>
            <option value="published">Published</option>
            <option value="pending">Pending</option>
            <option value="draft">Draft</option>
            <option value="rejected">Rejected</option>
            <option value="archived">Archived ({archivedProjectsCount})</option>
          </select>
        </div>

        {/* Category Filter */}
        <div className="flex items-center gap-1.5 text-xs font-mono">
          <span className="text-white/40 uppercase text-[10px]">Category:</span>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d] max-w-[200px] truncate"
          >
            <option value="all">All Categories</option>
            {flatSubcategories.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.parentName} / {sub.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Projects Table */}
      <div className="glass rounded-3xl border border-white/10 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.02] text-white/40 uppercase text-[10px]">
                <th className="py-3.5 px-3 font-semibold w-14">Order</th>
                <th className="py-3.5 px-4 font-semibold">Media & Title</th>
                <th className="py-3.5 px-4 font-semibold">Format</th>
                <th className="py-3.5 px-4 font-semibold">Category</th>
                <th className="py-3.5 px-4 font-semibold text-center">Featured</th>
                <th className="py-3.5 px-4 font-semibold text-center">Published</th>
                <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredProjects.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-white/40 font-mono">
                    No projects found matching current criteria.
                  </td>
                </tr>
              ) : (
                filteredProjects.map((project, idx) => {
                  const matchingSub = flatSubcategories.find((s) => s.id === project.category_id);

                  return (
                    <tr key={project.id} className="hover:bg-white/[0.02] transition-colors group">
                      {/* Order Up/Down */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => reorderProject(project.id, 'up')}
                            disabled={idx === 0}
                            className="w-6 h-6 rounded bg-white/5 hover:bg-white/10 text-white/60 hover:text-white disabled:opacity-20 flex items-center justify-center cursor-pointer"
                            title="Move Up"
                          >
                            <i className="fas fa-chevron-up text-[9px]"></i>
                          </button>
                          <button
                            onClick={() => reorderProject(project.id, 'down')}
                            disabled={idx === filteredProjects.length - 1}
                            className="w-6 h-6 rounded bg-white/5 hover:bg-white/10 text-white/60 hover:text-white disabled:opacity-20 flex items-center justify-center cursor-pointer"
                            title="Move Down"
                          >
                            <i className="fas fa-chevron-down text-[9px]"></i>
                          </button>
                        </div>
                      </td>

                      {/* Media & Title */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={project.poster_url || project.media_url}
                            alt={project.title}
                            className="w-10 h-10 rounded-lg object-cover bg-zinc-900 border border-white/10 shrink-0"
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-sans font-bold text-white group-hover:text-[#00ff9d] transition-colors text-xs">
                                {project.title}
                              </p>
                              {project.archived_at && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[8px] font-mono uppercase">
                                  Archived
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-white/40 font-mono truncate max-w-xs">
                              {project.client_name ? `${project.client_name} • ` : ''}
                              {project.description || 'No description provided'}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Format */}
                      <td className="py-3 px-4 text-white/60">
                        <div className="flex flex-col text-[10px]">
                          <span className="font-bold text-white uppercase">{project.aspect_ratio}</span>
                          <span className="text-white/40 uppercase text-[9px]">{project.source_type}</span>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="py-3 px-4 text-white/70 text-[11px] font-sans">
                        {matchingSub ? (
                          <span>
                            <span className="text-white/40">{matchingSub.parentName} / </span>
                            <span className="font-medium text-white">{matchingSub.name}</span>
                          </span>
                        ) : (
                          <span className="text-white/40 italic">Unassigned</span>
                        )}
                      </td>

                      {/* Featured Toggle */}
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => toggleFeatured(project.id)}
                          className={`w-8 h-8 rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer ${
                            project.is_featured
                              ? 'text-[#00ff9d] bg-[#00ff9d]/10 border border-[#00ff9d]/30'
                              : 'text-white/20 hover:text-white/60'
                          }`}
                          title="Toggle Featured"
                        >
                          <i className="fas fa-star text-xs"></i>
                        </button>
                      </td>

                      {/* Published Toggle */}
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => togglePublish(project.id)}
                          className={`px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                            project.is_published && !project.archived_at
                              ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                              : 'bg-white/10 text-white/40 hover:text-white/70'
                          }`}
                        >
                          {project.archived_at ? 'Archived' : project.is_published ? 'Published' : 'Draft'}
                        </button>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Edit */}
                          <button
                            onClick={() => handleOpenEdit(project)}
                            className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                            title="Edit Project"
                          >
                            <i className="fas fa-pen text-[10px]"></i>
                          </button>

                          {/* Duplicate */}
                          <button
                            onClick={() => duplicateProject(project.id)}
                            className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                            title="Duplicate Project"
                          >
                            <i className="fas fa-copy text-[10px]"></i>
                          </button>

                          {/* Archive / Restore */}
                          {project.archived_at ? (
                            <button
                              onClick={() => restoreProject(project.id)}
                              className="w-7 h-7 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 flex items-center justify-center transition-colors cursor-pointer"
                              title="Restore Archived Project"
                            >
                              <i className="fas fa-rotate-left text-[10px]"></i>
                            </button>
                          ) : (
                            <button
                              onClick={() => archiveProject(project.id)}
                              className="w-7 h-7 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 flex items-center justify-center transition-colors cursor-pointer"
                              title="Archive Project"
                            >
                              <i className="fas fa-box-archive text-[10px]"></i>
                            </button>
                          )}

                          {/* Delete */}
                          <button
                            onClick={() => setDeleteConfirmId(project.id)}
                            className="w-7 h-7 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 flex items-center justify-center transition-colors cursor-pointer"
                            title="Delete Project"
                          >
                            <i className="fas fa-trash text-[10px]"></i>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Project Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-xl animate-in fade-in">
          <div className="relative w-full max-w-2xl glass rounded-3xl border border-white/20 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 bg-black/60 border-b border-white/10 flex items-center justify-between">
              <h3 className="header-font text-base font-bold text-white uppercase tracking-wider">
                {editingProject ? 'Edit Project' : 'Create New Project'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <i className="fas fa-times text-xs"></i>
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="p-6 overflow-y-auto space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-mono">
                  {formError}
                </div>
              )}

              {/* Title */}
              <div>
                <label className="block text-xs font-mono font-medium text-white/70 uppercase mb-1">
                  Project Title *
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. Cyberpunk Holographic Commercial"
                  required
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#00ff9d]"
                />
              </div>

              {/* Category Selector */}
              <div>
                <label className="block text-xs font-mono font-medium text-white/70 uppercase mb-1">
                  Sub-Category Taxonomy *
                </label>
                <select
                  value={formData.category_id}
                  onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                >
                  {flatSubcategories.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.parentName} → {sub.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Media URL */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-mono font-medium text-white/70 uppercase">
                    External Media URL (MP4, YouTube, Vimeo, Drive) *
                  </label>
                  {livePreview.isValid && (
                    <button
                      type="button"
                      onClick={() => setShowModalPreview(!showModalPreview)}
                      className="text-[10px] font-mono text-cyan-400 hover:underline cursor-pointer"
                    >
                      {showModalPreview ? 'Hide Media Preview' : 'Preview Media'}
                    </button>
                  )}
                </div>
                <input
                  type="url"
                  value={formData.media_url}
                  onChange={(e) => setFormData({ ...formData, media_url: e.target.value })}
                  placeholder="https://commondatastorage.googleapis.com/... or https://youtube.com/..."
                  required
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs font-mono text-white placeholder-white/30 focus:outline-none focus:border-[#00ff9d]"
                />
                {livePreview.isValid && (
                  <p className="text-[10px] text-[#00ff9d] font-mono mt-1">
                    Detected format: {livePreview.sourceType.toUpperCase()}
                  </p>
                )}
                {livePreview.warningMessage && (
                  <div className="mt-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[10px] font-mono leading-relaxed">
                    <i className="fas fa-triangle-exclamation mr-1.5"></i>
                    {livePreview.warningMessage}
                  </div>
                )}
              </div>

              {/* Live Media Preview Box */}
              {showModalPreview && livePreview.isValid && (
                <div className="rounded-2xl overflow-hidden border border-white/10 bg-black/80 max-h-64">
                  <SmartMediaRenderer
                    mediaUrl={formData.media_url}
                    posterUrl={formData.poster_url || null}
                    aspectRatio={formData.aspect_ratio}
                    title={formData.title || 'Preview'}
                    autoPlayInView={false}
                  />
                </div>
              )}

              {/* Thumbnail / Poster URL */}
              <div>
                <label className="block text-xs font-mono font-medium text-white/70 uppercase mb-1">
                  Poster / Thumbnail Image URL
                </label>
                <input
                  type="url"
                  value={formData.poster_url}
                  onChange={(e) => setFormData({ ...formData, poster_url: e.target.value })}
                  placeholder="https://images.unsplash.com/..."
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs font-mono text-white placeholder-white/30 focus:outline-none focus:border-[#00ff9d]"
                />
              </div>

              {/* Aspect Ratio */}
              <div>
                <label className="block text-xs font-mono font-medium text-white/70 uppercase mb-1">
                  Aspect Ratio
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {(['16:9', '9:16', '1:1', '4:5'] as CMSAspectRatio[]).map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => setFormData({ ...formData, aspect_ratio: ratio })}
                      className={`py-2 px-3 rounded-xl border text-xs font-mono font-bold transition-all cursor-pointer ${
                        formData.aspect_ratio === ratio
                          ? 'border-[#00ff9d] bg-[#00ff9d]/20 text-[#00ff9d]'
                          : 'border-white/10 bg-black/30 text-white/60 hover:text-white'
                      }`}
                    >
                      {ratio}
                    </button>
                  ))}
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-mono font-medium text-white/70 uppercase mb-1">
                  Description / Case Notes
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                  placeholder="Details about client, retention metrics, tools used (After Effects, Premiere, Cinema 4D)..."
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#00ff9d]"
                />
              </div>

              {/* Optional Case Study & Marketing Metadata */}
              <div className="border border-white/10 rounded-2xl overflow-hidden bg-white/[0.01]">
                <button
                  type="button"
                  onClick={() => setShowCaseStudyFields(!showCaseStudyFields)}
                  className="w-full px-4 py-3 flex items-center justify-between text-xs font-mono text-white/80 hover:text-white cursor-pointer"
                >
                  <span>Optional Case Study & Client Metadata</span>
                  <i className={`fas fa-chevron-${showCaseStudyFields ? 'up' : 'down'} text-[10px]`}></i>
                </button>
                {showCaseStudyFields && (
                  <div className="p-4 pt-0 grid grid-cols-1 md:grid-cols-2 gap-3 border-t border-white/5">
                    <div>
                      <label className="block text-[10px] font-mono text-white/50 uppercase mb-1">
                        Client / Brand Name
                      </label>
                      <input
                        type="text"
                        value={formData.client_name}
                        onChange={(e) => setFormData({ ...formData, client_name: e.target.value })}
                        placeholder="e.g. Apex Tech"
                        className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#00ff9d]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono text-white/50 uppercase mb-1">
                        Project Date / Year
                      </label>
                      <input
                        type="text"
                        value={formData.project_date}
                        onChange={(e) => setFormData({ ...formData, project_date: e.target.value })}
                        placeholder="e.g. Q4 2025"
                        className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#00ff9d]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono text-white/50 uppercase mb-1">
                        Role & Deliverables
                      </label>
                      <input
                        type="text"
                        value={formData.role_deliverables}
                        onChange={(e) => setFormData({ ...formData, role_deliverables: e.target.value })}
                        placeholder="e.g. Lead Motion Designer — 3x 15s Ad Cutdowns"
                        className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#00ff9d]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono text-white/50 uppercase mb-1">
                        Tools / Software Used
                      </label>
                      <input
                        type="text"
                        value={formData.tools_used}
                        onChange={(e) => setFormData({ ...formData, tools_used: e.target.value })}
                        placeholder="e.g. After Effects, Premiere Pro, Illustrator"
                        className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#00ff9d]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono text-white/50 uppercase mb-1">
                        Project Goal
                      </label>
                      <input
                        type="text"
                        value={formData.project_goal}
                        onChange={(e) => setFormData({ ...formData, project_goal: e.target.value })}
                        placeholder="e.g. Product launch awareness"
                        className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#00ff9d]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono text-white/50 uppercase mb-1">
                        Outcome / Result Note
                      </label>
                      <input
                        type="text"
                        value={formData.outcome}
                        onChange={(e) => setFormData({ ...formData, outcome: e.target.value })}
                        placeholder="e.g. Delivered for multi-channel campaign"
                        className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#00ff9d]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Toggles */}
              <div className="flex items-center gap-6 pt-2">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-mono text-white">
                  <input
                    type="checkbox"
                    checked={formData.is_featured}
                    onChange={(e) => setFormData({ ...formData, is_featured: e.target.checked })}
                    className="w-4 h-4 rounded text-[#00ff9d] focus:ring-0"
                  />
                  <span>Mark as Featured</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer text-xs font-mono text-white">
                  <input
                    type="checkbox"
                    checked={formData.is_published}
                    onChange={(e) => setFormData({ ...formData, is_published: e.target.checked })}
                    className="w-4 h-4 rounded text-[#00ff9d] focus:ring-0"
                  />
                  <span>Publish Immediately</span>
                </label>
              </div>

              {/* Modal Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-mono text-white/60 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="py-2.5 px-6 rounded-xl bg-[#00ff9d] text-black font-bold text-xs header-font uppercase tracking-wider hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving...' : editingProject ? 'Update Project' : 'Create Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-xl animate-in fade-in">
          <div className="relative w-full max-w-md glass rounded-3xl border border-red-500/30 p-6 space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-500/20 text-red-400 flex items-center justify-center text-xl">
              <i className="fas fa-triangle-exclamation"></i>
            </div>
            <h3 className="header-font text-lg font-black text-white uppercase">
              Confirm Project Deletion
            </h3>
            <p className="text-white/60 text-xs font-mono">
              Are you sure you want to permanently delete this project? This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-3 pt-3">
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2 rounded-xl text-xs font-mono text-white/60 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  await deleteProject(deleteConfirmId);
                  setDeleteConfirmId(null);
                }}
                className="px-5 py-2 rounded-xl bg-red-500 text-white font-bold text-xs font-mono uppercase tracking-wider hover:bg-red-600 transition-colors cursor-pointer"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectManagerTab;

