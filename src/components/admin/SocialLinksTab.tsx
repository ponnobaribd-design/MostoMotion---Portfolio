import React, { useState } from 'react';
import { useCMS } from '../../context/CMSDataContext';
import { SocialLinkItem } from '../../types/cms';
import { isValidUrl } from '../../lib/mediaAdapter';

const PLATFORM_PRESETS: { platform: string; icon: string; placeholder: string }[] = [
  { platform: 'Pinterest', icon: 'fa-pinterest-p', placeholder: 'https://www.pinterest.com/your-profile/' },
  { platform: 'LinkedIn', icon: 'fa-linkedin-in', placeholder: 'https://www.linkedin.com/in/your-profile/' },
  { platform: 'YouTube', icon: 'fa-youtube', placeholder: 'https://www.youtube.com/@your-channel' },
  { platform: 'Upwork', icon: 'fa-upwork', placeholder: 'https://www.upwork.com/freelancers/~your-id' },
  { platform: 'Instagram', icon: 'fa-instagram', placeholder: 'https://www.instagram.com/your-handle/' },
  { platform: 'Facebook', icon: 'fa-facebook-f', placeholder: 'https://www.facebook.com/your-page' },
  { platform: 'X / Twitter', icon: 'fa-x-twitter', placeholder: 'https://x.com/your-handle' },
  { platform: 'Vimeo', icon: 'fa-vimeo-v', placeholder: 'https://vimeo.com/your-profile' },
  { platform: 'TikTok', icon: 'fa-tiktok', placeholder: 'https://www.tiktok.com/@your-handle' },
  { platform: 'WhatsApp', icon: 'fa-whatsapp', placeholder: 'https://wa.me/8801723918351' },
  { platform: 'Custom', icon: 'fa-globe', placeholder: 'https://your-custom-link.com' },
];

export const SocialLinksTab: React.FC = () => {
  const { socialLinks, activeSocialLinks, createSocialLink, updateSocialLink, deleteSocialLink, reorderSocialLink } = useCMS();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<SocialLinkItem>>({});
  const [showAddModal, setShowAddModal] = useState(false);
  const [newForm, setNewForm] = useState<{
    platform: string;
    label: string;
    url: string;
    icon_key: string;
    is_active: boolean;
  }>({
    platform: 'Pinterest',
    label: 'Pinterest',
    url: '',
    icon_key: 'fa-pinterest-p',
    is_active: true,
  });
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  const sortedLinks = [...socialLinks].sort((a, b) => a.sort_order - b.sort_order);

  const handleStartEdit = (item: SocialLinkItem) => {
    setEditingId(item.id);
    setEditForm({ ...item });
    setFeedback(null);
  };

  const handleSaveEdit = async (id: string) => {
    if (editForm.url && editForm.url.trim() !== '' && !isValidUrl(editForm.url.trim())) {
      setFeedback({ type: 'error', message: 'Please enter a valid http:// or https:// URL.' });
      return;
    }

    const hasUrl = Boolean(editForm.url && editForm.url.trim() !== '');
    const res = await updateSocialLink(id, {
      platform: editForm.platform,
      label: editForm.label || editForm.platform,
      url: (editForm.url || '').trim(),
      icon_key: editForm.icon_key,
      is_active: hasUrl ? Boolean(editForm.is_active ?? true) : false,
    });

    if (res.success) {
      setEditingId(null);
      setFeedback({
        type: 'success',
        message: hasUrl
          ? `Updated ${editForm.platform} social link.`
          : `Saved ${editForm.platform}. It remains hidden on the public site until a URL is added.`,
      });
    } else {
      setFeedback({ type: 'error', message: res.error || 'Failed to update social link.' });
    }
  };

  const handleToggleActive = async (item: SocialLinkItem) => {
    if (!item.is_active && (!item.url || item.url.trim() === '')) {
      handleStartEdit(item);
      setFeedback({
        type: 'info',
        message: `Paste your real ${item.platform} URL below and click Save to enable it on the public website.`,
      });
      return;
    }

    const res = await updateSocialLink(item.id, { is_active: !item.is_active });
    if (res.success) {
      setFeedback({
        type: 'success',
        message: `${item.platform} is now ${!item.is_active ? 'visible' : 'hidden'} on the public website.`,
      });
    } else {
      setFeedback({ type: 'error', message: res.error || 'Failed to toggle visibility.' });
    }
  };

  const handleCreateNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newForm.url.trim() !== '' && !isValidUrl(newForm.url.trim())) {
      setFeedback({ type: 'error', message: 'Please enter a valid http:// or https:// URL.' });
      return;
    }

    const res = await createSocialLink({
      platform: newForm.platform,
      label: newForm.label || newForm.platform,
      url: newForm.url.trim(),
      icon_key: newForm.icon_key,
      is_active: Boolean(newForm.url.trim()) && newForm.is_active,
      sort_order: socialLinks.length + 1,
    });

    if (res.success) {
      setShowAddModal(false);
      setNewForm({
        platform: 'Instagram',
        label: 'Instagram',
        url: '',
        icon_key: 'fa-instagram',
        is_active: true,
      });
      setFeedback({ type: 'success', message: `Added ${newForm.platform} to social links!` });
    } else {
      setFeedback({ type: 'error', message: res.error || 'Failed to create social link.' });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="glass p-6 rounded-2xl border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <i className="fas fa-share-nodes text-[#00ff9d]"></i>
            <h2 className="header-font text-lg font-black uppercase tracking-wider text-white">
              Dynamic Social Links Manager
            </h2>
          </div>
          <p className="text-xs font-mono text-white/60 mt-1">
            Add, edit, reorder, enable, or hide social links displayed in the Hero and Footer. Behance has been removed; Pinterest is ready to configure.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="px-4 py-2.5 rounded-xl bg-[#00ff9d] hover:bg-[#00ff9d]/90 text-black text-xs font-mono font-black uppercase tracking-wider transition-all cursor-pointer shadow-[0_0_15px_rgba(0,255,157,0.3)] shrink-0"
        >
          <i className="fas fa-plus mr-1.5"></i>
          Add Social Link
        </button>
      </div>

      {/* Feedback Banner */}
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

      {/* Summary Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass p-4 rounded-xl border border-white/10">
          <div className="text-[10px] font-mono uppercase text-white/40">Total Configured Platforms</div>
          <div className="text-xl font-black header-font text-white mt-1">{socialLinks.length}</div>
        </div>
        <div className="glass p-4 rounded-xl border border-white/10">
          <div className="text-[10px] font-mono uppercase text-white/40">Active on Public Website</div>
          <div className="text-xl font-black header-font text-[#00ff9d] mt-1">{activeSocialLinks.length}</div>
        </div>
        <div className="glass p-4 rounded-xl border border-white/10">
          <div className="text-[10px] font-mono uppercase text-white/40">Awaiting URL / Hidden</div>
          <div className="text-xl font-black header-font text-amber-300 mt-1">
            {socialLinks.length - activeSocialLinks.length}
          </div>
        </div>
      </div>

      {/* Social Links List */}
      <div className="glass rounded-2xl border border-white/10 overflow-hidden">
        <div className="divide-y divide-white/10">
          {sortedLinks.map((item, idx) => {
            const isEditing = editingId === item.id;
            const hasUrl = Boolean(item.url && item.url.trim());

            return (
              <div key={item.id} className="p-4 sm:p-5 hover:bg-white/[0.02] transition-colors">
                {!isEditing ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      {/* Order Controls */}
                      <div className="flex flex-col gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => reorderSocialLink(item.id, 'up')}
                          className="p-1 rounded bg-white/5 hover:bg-white/10 text-white/60 disabled:opacity-25 cursor-pointer"
                          title="Move Up"
                        >
                          <i className="fas fa-chevron-up text-[10px]"></i>
                        </button>
                        <button
                          type="button"
                          disabled={idx === sortedLinks.length - 1}
                          onClick={() => reorderSocialLink(item.id, 'down')}
                          className="p-1 rounded bg-white/5 hover:bg-white/10 text-white/60 disabled:opacity-25 cursor-pointer"
                          title="Move Down"
                        >
                          <i className="fas fa-chevron-down text-[10px]"></i>
                        </button>
                      </div>

                      {/* Platform Icon */}
                      <div className="w-11 h-11 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-base text-[#00ff9d] shrink-0">
                        <i className={`fab ${item.icon_key.startsWith('fa-') ? item.icon_key : `fa-${item.icon_key}`}`}></i>
                      </div>

                      {/* Details */}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="font-bold text-sm text-white">{item.platform}</span>
                          {item.is_active && hasUrl ? (
                            <span className="px-2 py-0.5 rounded-full bg-[#00ff9d]/15 text-[#00ff9d] border border-[#00ff9d]/30 text-[10px] font-mono font-bold uppercase">
                              Active Publicly
                            </span>
                          ) : !hasUrl ? (
                            <span className="px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-300 border border-amber-400/30 text-[10px] font-mono font-bold uppercase">
                              Ready to Configure URL
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-white/10 text-white/50 border border-white/10 text-[10px] font-mono uppercase">
                              Hidden
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-mono text-white/50 truncate max-w-md mt-1">
                          {hasUrl ? item.url : 'No profile URL set yet — click Edit to paste your profile URL.'}
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(item)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold border transition-all cursor-pointer ${
                          item.is_active && hasUrl
                            ? 'bg-[#00ff9d]/15 text-[#00ff9d] border-[#00ff9d]/30 hover:bg-[#00ff9d]/25'
                            : 'bg-white/5 text-white/60 border-white/10 hover:text-white'
                        }`}
                      >
                        <i className={`fas ${item.is_active && hasUrl ? 'fa-eye' : 'fa-eye-slash'} mr-1.5`}></i>
                        {item.is_active && hasUrl ? 'Enabled' : 'Enable'}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleStartEdit(item)}
                        className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-white/80 border border-white/10 text-xs font-mono cursor-pointer"
                      >
                        <i className="fas fa-pen mr-1.5"></i>
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => deleteSocialLink(item.id)}
                        className="p-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 text-xs cursor-pointer"
                        title="Delete Social Link"
                      >
                        <i className="fas fa-trash"></i>
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Inline Editor */
                  <div className="space-y-4 bg-white/[0.03] p-4 rounded-xl border border-[#00ff9d]/30">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-bold text-[#00ff9d] uppercase">
                        Editing {item.platform}
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="text-xs font-mono text-white/50 hover:text-white cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[10px] font-mono uppercase text-white/50 mb-1">
                          Platform Name
                        </label>
                        <input
                          type="text"
                          value={editForm.platform || ''}
                          onChange={(e) => setEditForm({ ...editForm, platform: e.target.value, label: e.target.value })}
                          className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-mono uppercase text-white/50 mb-1">
                          FontAwesome Icon Class
                        </label>
                        <input
                          type="text"
                          value={editForm.icon_key || ''}
                          onChange={(e) => setEditForm({ ...editForm, icon_key: e.target.value })}
                          placeholder="fa-pinterest-p"
                          className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                        />
                      </div>

                      <div className="flex items-end pb-1">
                        <label className="flex items-center gap-2 text-xs font-mono text-white/80 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editForm.is_active !== false}
                            onChange={(e) => setEditForm({ ...editForm, is_active: e.target.checked })}
                            className="accent-[#00ff9d] w-4 h-4"
                          />
                          <span>Enable on Public Website</span>
                        </label>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-mono uppercase text-white/50 mb-1">
                        Profile Destination URL (https://...)
                      </label>
                      <input
                        type="url"
                        value={editForm.url || ''}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            url: e.target.value,
                            is_active: e.target.value.trim() ? true : editForm.is_active,
                          })
                        }
                        placeholder={`https://www.${(editForm.platform || 'pinterest').toLowerCase()}.com/your-profile`}
                        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                      />
                    </div>

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3 py-1.5 rounded-lg bg-white/5 text-white/70 text-xs font-mono cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(item.id)}
                        className="px-4 py-1.5 rounded-lg bg-[#00ff9d] text-black text-xs font-mono font-bold cursor-pointer"
                      >
                        Save Social Link
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Add Social Link Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="glass max-w-md w-full p-6 rounded-2xl border border-white/15 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="header-font text-sm font-black uppercase tracking-wider text-white">
                Add Social Link
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-white/50 hover:text-white cursor-pointer"
              >
                <i className="fas fa-xmark"></i>
              </button>
            </div>

            <form onSubmit={handleCreateNew} className="space-y-4">
              <div>
                <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                  Platform Preset
                </label>
                <select
                  value={newForm.platform}
                  onChange={(e) => {
                    const preset = PLATFORM_PRESETS.find((p) => p.platform === e.target.value);
                    setNewForm({
                      ...newForm,
                      platform: e.target.value,
                      label: e.target.value,
                      icon_key: preset ? preset.icon : 'fa-globe',
                    });
                  }}
                  className="w-full bg-[#0a0a12] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                >
                  {PLATFORM_PRESETS.map((p) => (
                    <option key={p.platform} value={p.platform}>
                      {p.platform}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                  Profile URL
                </label>
                <input
                  type="url"
                  value={newForm.url}
                  onChange={(e) => setNewForm({ ...newForm, url: e.target.value })}
                  placeholder={
                    PLATFORM_PRESETS.find((p) => p.platform === newForm.platform)?.placeholder ||
                    'https://...'
                  }
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                />
                <p className="text-[10px] font-mono text-white/40 mt-1">
                  Leave blank if you want to save the platform slot now and add the URL later.
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase text-white/60 mb-1.5">
                  Icon Class
                </label>
                <input
                  type="text"
                  value={newForm.icon_key}
                  onChange={(e) => setNewForm({ ...newForm, icon_key: e.target.value })}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#00ff9d]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 text-white/70 text-xs font-mono cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#00ff9d] text-black text-xs font-mono font-black uppercase cursor-pointer"
                >
                  Add Platform
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SocialLinksTab;
