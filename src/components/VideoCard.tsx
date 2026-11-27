import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { GalleryMediaItem } from '../types/gallery';
import { parseMediaUrl } from '../lib/mediaAdapter';

interface VideoCardProps {
  item: GalleryMediaItem;
  onOpenModal?: (item: GalleryMediaItem) => void;
  isPausedByOtherPreview?: boolean;
  onHoverPreviewChange?: (activeId: string | null) => void;
}

export const VideoCard: React.FC<VideoCardProps> = ({
  item,
  onOpenModal,
  isPausedByOtherPreview = false,
  onHoverPreviewChange,
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const [inView, setInView] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [hasVideoError, setHasVideoError] = useState(false);
  const [canHoverDesktop, setCanHoverDesktop] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [portalRect, setPortalRect] = useState<{ top: number; left: number; width: number; height: number } | null>(null);

  const cardRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const parsedMedia = parseMediaUrl(item.videoUrl || item.thumbnail);
  const isDirectVideo = Boolean(item.videoUrl && parsedMedia.sourceType === 'direct_mp4');
  const isEmbedVideo =
    parsedMedia.sourceType === 'youtube' ||
    parsedMedia.sourceType === 'vimeo' ||
    parsedMedia.sourceType === 'google_drive';

  const ratio = item.aspectRatio || (item.orientation === 'vertical' ? '9:16' : '16:9');
  const isVertical = ratio === '9:16';

  // Detect desktop pointer capability and prefers-reduced-motion
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hoverMq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setCanHoverDesktop(hoverMq.matches);
    setPrefersReducedMotion(motionMq.matches);

    const handleHoverChange = (e: MediaQueryListEvent) => setCanHoverDesktop(e.matches);
    const handleMotionChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);

    hoverMq.addEventListener('change', handleHoverChange);
    motionMq.addEventListener('change', handleMotionChange);
    return () => {
      hoverMq.removeEventListener('change', handleHoverChange);
      motionMq.removeEventListener('change', handleMotionChange);
    };
  }, []);

  // IntersectionObserver: only play video when visible in viewport
  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          setInView(entry.isIntersecting);
        });
      },
      { threshold: 0.35 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Coordinate playback: play only when inView, not paused by another card's hover preview, and reduced motion is off (unless hovered)
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !isDirectVideo || hasVideoError) return;

    const shouldPlay =
      (inView && !isPausedByOtherPreview && !prefersReducedMotion) || isHovered;

    if (shouldPlay) {
      video.muted = isMuted;
      video.playsInline = true;
      video.loop = true;

      const playPromise = video.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => setIsPlaying(true))
          .catch(() => setIsPlaying(false));
      }
    } else {
      video.pause();
      setIsPlaying(false);
    }
  }, [inView, isPausedByOtherPreview, prefersReducedMotion, isHovered, isDirectVideo, hasVideoError, isMuted]);

  const computePortalRect = () => {
    if (!cardRef.current || typeof window === 'undefined') return null;
    const rect = cardRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Aspect-ratio aware expanded dimensions
    const scaleFactor = isVertical ? 1.14 : ratio === '1:1' || ratio === '4:5' ? 1.12 : 1.15;
    const targetWidth = Math.min(rect.width * scaleFactor, vw - 32);
    const targetHeight = Math.min(rect.height * scaleFactor, vh - 32);

    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const clampedLeft = Math.max(16, Math.min(vw - targetWidth - 16, centerX - targetWidth / 2));
    const clampedTop = Math.max(16, Math.min(vh - targetHeight - 16, centerY - targetHeight / 2));

    return {
      top: clampedTop,
      left: clampedLeft,
      width: targetWidth,
      height: targetHeight,
    };
  };

  const handleMouseEnter = () => {
    setIsHovered(true);
    if (onHoverPreviewChange) {
      onHoverPreviewChange(item.id);
    }
    if (canHoverDesktop && !prefersReducedMotion) {
      setPortalRect(computePortalRect());
    }
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    setPortalRect(null);
    if (onHoverPreviewChange) {
      onHoverPreviewChange(null);
    }
  };

  const toggleSound = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (videoRef.current) {
      videoRef.current.muted = nextMuted;
    }
  };

  // Cyber-cinematic border color depending on category
  const getAccentColor = () => {
    switch (item.category) {
      case 'Motion Graphics':
        return { border: 'rgba(0, 255, 157, 0.45)', shadow: 'rgba(0, 255, 157, 0.35)', badge: '#00ff9d' };
      case 'Video Editing':
        return { border: 'rgba(34, 211, 238, 0.45)', shadow: 'rgba(34, 211, 238, 0.35)', badge: '#22d3ee' };
      case 'Graphic Design':
        return { border: 'rgba(168, 85, 247, 0.45)', shadow: 'rgba(168, 85, 247, 0.35)', badge: '#a855f7' };
      default:
        return { border: 'rgba(0, 255, 157, 0.45)', shadow: 'rgba(0, 255, 157, 0.35)', badge: '#00ff9d' };
    }
  };

  const getContainerAspectClass = () => {
    switch (ratio) {
      case '9:16':
        return 'aspect-[9/16] max-w-[320px] mx-auto';
      case '1:1':
        return 'aspect-square max-w-[420px] mx-auto';
      case '4:5':
        return 'aspect-[4/5] max-w-[360px] mx-auto';
      case '16:9':
      default:
        return 'aspect-video';
    }
  };

  const getRatioBadgeLabel = () => {
    switch (ratio) {
      case '9:16':
        return '9:16 Vertical Reel';
      case '1:1':
        return '1:1 Square';
      case '4:5':
        return '4:5 Portrait';
      case '16:9':
      default:
        return '16:9 Widescreen';
    }
  };

  const accent = getAccentColor();

  return (
    <>
      <div
        ref={cardRef}
        className={`relative w-full group ${getContainerAspectClass()}`}
        style={{ zIndex: isHovered ? 40 : 1 }}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <motion.div
          className="absolute inset-0 w-full h-full rounded-2xl overflow-hidden glass border cursor-pointer select-none"
          initial={false}
          animate={{
            scale: isHovered && !portalRect ? 1.04 : 1,
            borderColor: isHovered ? accent.border : 'rgba(255, 255, 255, 0.08)',
            boxShadow: isHovered
              ? `0 20px 40px -10px rgba(0, 0, 0, 0.8), 0 0 25px 2px ${accent.shadow}`
              : '0 4px 20px rgba(0, 0, 0, 0.4)',
          }}
          transition={{
            type: 'spring',
            stiffness: 350,
            damping: 26,
          }}
          onClick={() => onOpenModal && onOpenModal(item)}
        >
          {/* Media Surface: Viewport-controlled Video or Poster Graphic */}
          <div className="relative w-full h-full bg-[#030308] overflow-hidden flex items-center justify-center">
            {isDirectVideo && !hasVideoError ? (
              <video
                ref={videoRef}
                src={item.videoUrl}
                poster={item.thumbnail}
                muted={isMuted}
                loop
                playsInline
                preload="metadata"
                onError={() => setHasVideoError(true)}
                className="w-full h-full object-cover will-change-transform"
              />
            ) : (
              <img
                src={item.thumbnail}
                alt={item.title}
                className={`w-full h-full object-cover transition-transform duration-700 ease-out ${
                  isHovered ? 'scale-105' : 'scale-100'
                }`}
                loading="lazy"
              />
            )}

            {/* Futuristic subtle vignette overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#020205] via-transparent to-[#020205]/40 pointer-events-none" />

            {/* Top Badges Bar */}
            <div className="absolute top-3 left-3 right-3 flex items-center justify-between z-20 pointer-events-none">
              <span
                className="px-2.5 py-1 rounded-full text-[9px] font-mono font-bold tracking-wider uppercase backdrop-blur-md border"
                style={{
                  backgroundColor: 'rgba(0, 0, 0, 0.65)',
                  color: accent.badge,
                  borderColor: 'rgba(255, 255, 255, 0.1)',
                }}
              >
                {getRatioBadgeLabel()}
              </span>

              <div className="flex items-center gap-1.5 pointer-events-auto">
                {isDirectVideo && (
                  <button
                    onClick={toggleSound}
                    className="w-7 h-7 rounded-full bg-black/60 hover:bg-black/90 backdrop-blur-md border border-white/10 flex items-center justify-center text-white/80 hover:text-[#00ff9d] transition-colors cursor-pointer"
                    title={isMuted ? 'Unmute' : 'Mute'}
                    aria-label={isMuted ? 'Unmute preview' : 'Mute preview'}
                  >
                    <i className={`fas ${isMuted ? 'fa-volume-mute' : 'fa-volume-high'} text-[10px]`}></i>
                  </button>
                )}

                {isPlaying && (
                  <div
                    className="flex items-center gap-1 px-2 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/10"
                    title="Viewport active preview"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#00ff9d] animate-pulse" />
                    <span className="text-[8px] font-mono font-bold text-white/70 uppercase tracking-widest">
                      LIVE
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Center Play Button Indicator */}
            <div
              className={`absolute inset-0 flex items-center justify-center z-15 pointer-events-none transition-opacity duration-300 ${
                isHovered || isEmbedVideo ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center backdrop-blur-md border shadow-lg transition-transform duration-300 transform group-hover:scale-110"
                style={{
                  backgroundColor: 'rgba(0, 0, 0, 0.55)',
                  borderColor: accent.badge,
                  boxShadow: `0 0 20px ${accent.shadow}`,
                }}
              >
                <i className="fas fa-play text-sm text-white ml-0.5"></i>
              </div>
            </div>

            {/* Bottom Info Banner */}
            <div className="absolute bottom-0 inset-x-0 p-4 z-20 bg-gradient-to-t from-[#020205] via-[#020205]/90 to-transparent flex flex-col justify-end">
              <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                <span className="text-[9px] font-bold tracking-widest uppercase text-white/50">
                  {item.subCategory}
                </span>
                {item.client && (
                  <>
                    <span className="text-white/20 text-[10px]">•</span>
                    <span className="text-[9px] font-medium tracking-wide text-white/70">
                      {item.client}
                    </span>
                  </>
                )}
              </div>

              <h4
                className="header-font text-sm md:text-base font-bold text-white tracking-wide line-clamp-2 transition-colors duration-300"
                style={{ color: isHovered ? '#ffffff' : 'rgba(255, 255, 255, 0.9)' }}
              >
                {item.title}
              </h4>

              <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between text-[10px]">
                <span className="font-mono text-[#00ff9d] font-semibold drop-shadow-[0_0_8px_rgba(0,255,157,0.3)] truncate max-w-[65%]">
                  {item.roleDeliverables || item.metrics || item.year || 'Showcase'}
                </span>

                <span className="text-white/50 group-hover:text-white flex items-center gap-1 font-mono tracking-wider transition-colors">
                  DETAILS <i className="fas fa-arrow-up-right-from-square text-[9px]"></i>
                </span>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Desktop Floating Hover Preview Portal (prevents clipping & grid shifting) */}
      {typeof document !== 'undefined' &&
        canHoverDesktop &&
        createPortal(
          <AnimatePresence>
            {isHovered && portalRect && (
              <motion.div
                key={`portal-${item.id}`}
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                style={{
                  position: 'fixed',
                  top: portalRect.top,
                  left: portalRect.left,
                  width: portalRect.width,
                  height: portalRect.height,
                  zIndex: 9990,
                  borderColor: accent.border,
                  boxShadow: `0 25px 60px -12px rgba(0, 0, 0, 0.92), 0 0 30px 2px ${accent.shadow}`,
                }}
                onMouseEnter={() => setIsHovered(true)}
                onMouseLeave={handleMouseLeave}
                onClick={() => {
                  handleMouseLeave();
                  if (onOpenModal) onOpenModal(item);
                }}
                className="rounded-2xl overflow-hidden glass border cursor-pointer select-none bg-[#030308]"
              >
                <div className="relative w-full h-full flex items-center justify-center">
                  {isDirectVideo && !hasVideoError ? (
                    <video
                      src={item.videoUrl}
                      poster={item.thumbnail}
                      autoPlay
                      muted={isMuted}
                      loop
                      playsInline
                      preload="metadata"
                      className="w-full h-full object-cover"
                    />
                  ) : isEmbedVideo ? (
                    <iframe
                      src={parsedMedia.embedUrl}
                      title={item.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      className="w-full h-full border-0 pointer-events-none"
                    />
                  ) : (
                    <img
                      src={item.thumbnail}
                      alt={item.title}
                      className="w-full h-full object-cover scale-105 transition-transform duration-500"
                    />
                  )}

                  <div className="absolute inset-0 bg-gradient-to-t from-[#020205] via-transparent to-[#020205]/30 pointer-events-none" />

                  {/* Top floating badge */}
                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between z-20">
                    <span
                      className="px-2.5 py-1 rounded-full text-[9px] font-mono font-bold tracking-wider uppercase backdrop-blur-md border"
                      style={{
                        backgroundColor: 'rgba(0, 0, 0, 0.75)',
                        color: accent.badge,
                        borderColor: accent.border,
                      }}
                    >
                      {getRatioBadgeLabel()} • EXPANDED PREVIEW
                    </span>

                    {isDirectVideo && (
                      <button
                        onClick={toggleSound}
                        className="w-8 h-8 rounded-full bg-black/75 hover:bg-black backdrop-blur-md border border-white/20 flex items-center justify-center text-white hover:text-[#00ff9d] transition-colors cursor-pointer"
                        title={isMuted ? 'Unmute' : 'Mute'}
                      >
                        <i className={`fas ${isMuted ? 'fa-volume-mute' : 'fa-volume-high'} text-xs`}></i>
                      </button>
                    )}
                  </div>

                  {/* Bottom expanded metadata */}
                  <div className="absolute bottom-0 inset-x-0 p-4 z-20 bg-gradient-to-t from-[#020205] via-[#020205]/95 to-transparent">
                    <div className="flex items-center gap-2 text-[9px] font-mono uppercase tracking-widest text-white/60 mb-1">
                      <span style={{ color: accent.badge }}>{item.category}</span>
                      <span>/</span>
                      <span>{item.subCategory}</span>
                    </div>
                    <h4 className="header-font text-base font-bold text-white line-clamp-1">
                      {item.title}
                    </h4>
                    {item.description && (
                      <p className="text-white/70 text-[11px] line-clamp-2 mt-1">
                        {item.description}
                      </p>
                    )}
                    <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between text-[10px] font-mono">
                      <span className="text-[#00ff9d] font-bold">
                        {item.client ? `${item.client}` : item.metrics || 'Click to open full player'}
                      </span>
                      <span className="text-white/80 flex items-center gap-1">
                        OPEN PLAYER <i className="fas fa-expand text-[9px]"></i>
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
};

export default VideoCard;

