import React, { useState, useMemo } from 'react';
import { useCMS } from '../../context/CMSDataContext';
import { Project, CMSAspectRatio } from '../../types/cms';
import SmartMediaRenderer from '../media/SmartMediaRenderer';

export const SubmissionsTab: React.FC = () => {
  const { pendingProjects, projects, categories, updateProject, approveProject, rejectProject } = useCMS();

  const [queueFilter, setQueueFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [rejectingProject, setRejectingProject] = useState<Project | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [editingSubmission, setEditingSubmission] = useState<Project | null>(null);
  const [editForm, setEditForm] = useState<{
    title: string;
    description: string;
    category_id: string;
    media_url: string;
    poster_url: string;
    aspect_ratio: CMSAspectRatio;
    client_name: string;
  }>({
    title: '',
    description: '',
    category_id: '',
    media_url: '',
    poster_url: '',
    aspect_ratio: '16:9',
    client_name: '',
  });
  const [editError, setEditError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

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

  // Filter all submissions that have gone through the workflow
  const rejectedSubmissions = projects.filter((p) => p.status === 'rejected' && !p.archived_at);
  const approvedRecent = projects.filter((p) => p.status === 'published' && p.approved_at && !p.archived_at);

  const visibleSubmissions = useMemo(() => {
    if (queueFilter === 'pending') return pendingProjects;
    if (queueFilter === 'approved') return approvedRecent;
    if (queueFilter === 'rejected') return rejectedSubmissions;
    return [...pendingProjects, ...rejectedSubmissions, ...approvedRecent];
  }, [queueFilter, pendingProjects, approvedRecent, rejectedSubmissions]);

  const handleApprove = async (id: string) => {
    setIsProcessing(true);
    try {
      await approveProject(id);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleOpenEdit = (project: Project) => {
    setEditingSubmission(project);
    setEditForm({
      title: project.title,
      description: project.description || '',
      category_id: project.category_id,
      media_url: project.media_url,
      poster_url: project.poster_url || '',
      aspect_ratio: project.aspect_ratio,
      client_name: project.client_name || '',
    });
    setEditError('');
  };

  const handleSaveEdit = async (andApprove: boolean) => {
    if (!editingSubmission) return;
    if (!editForm.title.trim() || !editForm.media_url.trim()) {
      setEditError('Title and Media URL are required.');
      return;
    }
    setIsProcessing(true);
    setEditError('');
    try {
      const res = await updateProject(editingSubmission.id, {
        title: editForm.title.trim(),
        description: editForm.description.trim() || null,
        category_id: editForm.category_id,
        media_url: editForm.media_url.trim(),
        poster_url: editForm.poster_url.trim() || null,
        aspect_ratio: editForm.aspect_ratio,
        client_name: editForm.client_name.trim() || null,
      });
      if (!res.success) {
        setEditError(res.error || 'Failed to save changes.');
        return;
      }
      if (andApprove) {
        await approveProject(editingSubmission.id);
      }
      setEditingSubmission(null);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectingProject) return;
    setIsProcessing(true);
    try {
      await rejectProject(rejectingProject.id, rejectionReason);
      setRejectingProject(null);
      setRejectionReason('');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Header & Filter Pills */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="header-font text-2xl font-black text-white uppercase tracking-tight">
            Moderator Submissions & Approval Queue
          </h2>
          <p className="text-white/50 text-xs font-mono">
            Review external project uploads. Moderator uploads strictly remain pending until an administrator approves and publishes them.
          </p>
        </div>

        {/* Status Filter Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {([
            { id: 'pending', label: `Pending (${pendingProjects.length})` },
            { id: 'rejected', label: `Rejected (${rejectedSubmissions.length})` },
            { id: 'approved', label: `Approved (${approvedRecent.length})` },
            { id: 'all', label: 'All History' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setQueueFilter(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold uppercase tracking-wider transition-all cursor-pointer ${
                queueFilter === tab.id
                  ? 'bg-[#00ff9d]/20 text-[#00ff9d] border border-[#00ff9d]/40'
                  : 'bg-white/5 text-white/60 hover:text-white border border-white/10'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Submissions Grid */}
      <div className="space-y-4">
        {visibleSubmissions.length === 0 ? (
          <div className="glass p-12 rounded-3xl border border-white/10 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-white/5 mx-auto flex items-center justify-center text-white/40">
              <i className="fas fa-check-double text-lg text-[#00ff9d]"></i>
            </div>
            <h4 className="header-font text-base font-bold text-white uppercase">
              No Submissions in This View
            </h4>
            <p className="text-white/40 text-xs max-w-sm mx-auto font-mono">
              {queueFilter === 'pending'
                ? 'There are no pending submissions awaiting review. Moderator submissions will appear here automatically.'
                : 'No submissions match the selected status filter.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {visibleSubmissions.map((project) => {
              const matchingSub = flatSubcategories.find((s) => s.id === project.category_id);
              return (
                <div
                  key={project.id}
                  className="glass rounded-3xl border border-white/15 overflow-hidden shadow-xl flex flex-col justify-between"
                >
                  <div>
                    {/* Media Preview Box */}
                    <div className="relative aspect-video bg-black/80">
                      <SmartMediaRenderer
                        mediaUrl={project.media_url}
                        posterUrl={project.poster_url}
                        aspectRatio={project.aspect_ratio}
                        title={project.title}
                        autoPlayInView={false}
                      />
                      <div
                        className={`absolute top-3 left-3 px-2.5 py-1 rounded-full backdrop-blur-md font-bold font-mono text-[9px] uppercase tracking-wider ${
                          project.status === 'pending'
                            ? 'bg-amber-500/80 text-black'
                            : project.status === 'rejected'
                            ? 'bg-red-500/80 text-white'
                            : 'bg-[#00ff9d]/80 text-black'
                        }`}
                      >
                        {project.status === 'pending' ? 'Pending Review' : project.status}
                      </div>
                    </div>

                    {/* Submission Details */}
                    <div className="p-5 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="header-font text-lg font-bold text-white">
                            {project.title}
                          </h4>
                          <p className="text-white/40 text-[10px] font-mono mt-1">
                            Submitted: {new Date(project.created_at).toLocaleDateString()} • Format: {project.aspect_ratio} ({project.source_type})
                          </p>
                          {matchingSub && (
                            <p className="text-cyan-400 text-[10px] font-mono mt-0.5">
                              Category: {matchingSub.parentName} → {matchingSub.name}
                            </p>
                          )}
                        </div>
                        <button
                          onClick={() => handleOpenEdit(project)}
                          className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 hover:text-white text-[10px] font-mono flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <i className="fas fa-pen text-[9px]"></i>
                          <span>Edit Details</span>
                        </button>
                      </div>

                      {project.description && (
                        <p className="text-white/70 text-xs leading-relaxed bg-black/30 p-3 rounded-xl border border-white/5 font-sans">
                          {project.description}
                        </p>
                      )}

                      {project.rejection_reason && (
                        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs font-mono">
                          <strong>Rejection Note:</strong> {project.rejection_reason}
                        </div>
                      )}

                      <div className="flex items-center gap-2 pt-1 text-[11px] font-mono text-white/50">
                        <span>Source Link:</span>
                        <a
                          href={project.media_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-cyan-400 hover:underline truncate max-w-xs"
                        >
                          {project.media_url}
                        </a>
                      </div>
                    </div>
                  </div>

                  {/* Approval & Rejection Action Bar */}
                  <div className="p-5 bg-black/40 border-t border-white/5 flex items-center justify-between gap-3">
                    <button
                      onClick={() => {
                        setRejectingProject(project);
                        setRejectionReason(project.rejection_reason || '');
                      }}
                      disabled={isProcessing}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      <i className="fas fa-xmark mr-1.5"></i>
                      Reject
                    </button>

                    <button
                      onClick={() => handleApprove(project.id)}
                      disabled={isProcessing}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#00ff9d] to-cyan-400 text-black text-xs font-bold header-font uppercase tracking-wider hover:shadow-[0_0_20px_rgba(0,255,157,0.4)] transition-all cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <i className="fas fa-check"></i>
                      Approve & Publish
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Edit Submission Details Before Approval Modal */}
      {editingSubmission && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-xl animate-in fade-in">
          <div className="relative w-full max-w-xl glass rounded-3xl border border-white/20 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 bg-black/60 border-b border-white/10 flex items-center justify-between">
              <h3 className="header-font text-base font-bold text-white uppercase tracking-wider">
                Edit Submission Details
              </h3>
              <button
                onClick={() => setEditingSubmission(null)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <i className="fas fa-times text-xs"></i>
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              {editError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-mono">
                  {editError}
                </div>
              )}

              <div>
                <label className="block text-xs font-mono text-white/70 uppercase mb-1">
                  Title *
                </label>
                <input
                  type="text"
                  value={editForm.title}
                  onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-[#00ff9d]"
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-white/70 uppercase mb-1">
                  Category *
                </label>
                <select
                  value={editForm.category_id}
                  onChange={(e) => setEditForm({ ...editForm, category_id: e.target.value })}
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                >
                  {flatSubcategories.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.parentName} → {sub.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-mono text-white/70 uppercase mb-1">
                  Media URL *
                </label>
                <input
                  type="url"
                  value={editForm.media_url}
                  onChange={(e) => setEditForm({ ...editForm, media_url: e.target.value })}
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-white/70 uppercase mb-1">
                  Poster / Thumbnail URL
                </label>
                <input
                  type="url"
                  value={editForm.poster_url}
                  onChange={(e) => setEditForm({ ...editForm, poster_url: e.target.value })}
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-white/70 uppercase mb-1">
                  Aspect Ratio
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {(['16:9', '9:16', '1:1', '4:5'] as CMSAspectRatio[]).map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => setEditForm({ ...editForm, aspect_ratio: ratio })}
                      className={`py-2 px-3 rounded-xl border text-xs font-mono font-bold transition-all cursor-pointer ${
                        editForm.aspect_ratio === ratio
                          ? 'border-[#00ff9d] bg-[#00ff9d]/20 text-[#00ff9d]'
                          : 'border-white/10 bg-black/30 text-white/60 hover:text-white'
                      }`}
                    >
                      {ratio}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono text-white/70 uppercase mb-1">
                  Description
                </label>
                <textarea
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  rows={3}
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-[#00ff9d]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setEditingSubmission(null)}
                  className="px-4 py-2 rounded-xl text-xs font-mono text-white/60 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => handleSaveEdit(false)}
                  className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-mono font-bold uppercase cursor-pointer"
                >
                  Save Changes Only
                </button>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => handleSaveEdit(true)}
                  className="py-2.5 px-5 rounded-xl bg-[#00ff9d] text-black font-bold text-xs header-font uppercase tracking-wider hover:opacity-90 cursor-pointer"
                >
                  Save & Approve
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {rejectingProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-xl animate-in fade-in">
          <div className="relative w-full max-w-md glass rounded-3xl border border-red-500/30 p-6 space-y-4">
            <h3 className="header-font text-base font-bold text-white uppercase tracking-wider">
              Reject Submission: {rejectingProject.title}
            </h3>
            <p className="text-white/60 text-xs font-mono">
              Provide feedback for the moderator explaining why this submission was rejected.
            </p>
            <div>
              <label className="block text-xs font-mono text-white/70 uppercase mb-1">
                Rejection Reason / Notes
              </label>
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                rows={3}
                placeholder="e.g. Media file resolution is too low, or audio is missing background track..."
                className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2 text-xs text-white placeholder-white/30 focus:outline-none focus:border-red-400"
              />
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setRejectingProject(null)}
                className="px-4 py-2 rounded-xl text-xs font-mono text-white/60 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReject}
                className="px-5 py-2 rounded-xl bg-red-500 text-white font-bold text-xs font-mono uppercase tracking-wider hover:bg-red-600 transition-colors cursor-pointer"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SubmissionsTab;

