import { useEffect, useRef, useState } from 'react';

/**
 * HeroVideo - Plays a video once, stops at the last frame,
 * and fires onComplete when the video has ended naturally.
 * 
 * Design notes (unslop style):
 * - Warm paper surface, deep blue accent, Instrument Sans
 * - No gradient, no colored shadows, quiet chrome
 * - Video is muted + playsInline for broad autoplay support
 * - Video never loops; it plays once and fires onComplete
 * - overlay appears on top when the video ends, showing your content
 * - The video element stops rendering its frame after `ended`; the overlay
 *   sits above the video tag, not inside it.
 */
interface HeroVideoProps {
  /** Path to video in /src/assets/ or external URL. */
  src: string;
  /** Called once the video has reached its natural end. */
  onComplete?: () => void;
  /** Content/overlay to show when the video ends. */
  overlay?: React.ReactNode;
  /** If true, the video is preloaded but waits for a user click/tap before playing. */
  deferUntilInteraction?: boolean;
  /** Optional poster image shown before the video starts playing. */
  poster?: string;
}

export default function HeroVideo({
  src,
  onComplete,
  overlay,
  deferUntilInteraction = true,
  poster,
}: HeroVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasEnded, setHasEnded] = useState(false);
  const [mounted, setMounted] = useState(false);

  // After the video element mounts, we can safely add listeners.
  useEffect(() => {
    if (!videoRef.current) return;
    setMounted(true);
    const vid = videoRef.current;

    // Poster image if provided
    if (poster) {
      vid.poster = poster;
    }

    // Muted + playsInline are required for autoplay on most browsers.
    vid.muted = true;
    vid.playsInline = true;
    vid.preload = 'metadata';

    // Listen for the natural end of the video.
    const onEnded = () => {
      setHasEnded(true);
      setIsPlaying(false);
      onComplete?.();
    };
    vid.addEventListener('ended', onEnded);

    // If the browser allows autoplay, start playing immediately.
    // If not (common on mobile), the user click/tap first.
    const tryPlay = () => {
      if (!mounted || !videoRef.current) return;
      vid.play().catch((e) => {
        // Autoplay was blocked — that's OK; we defer to user interaction.
      });
    };

    if (!deferUntilInteraction) {
      // Caller wants auto-play; try now.
      tryPlay();
    } else {
      // Deferred mode: we'll start playing after the first user interaction below.
    }

    // Cleanup
    return () => {
      vid.removeEventListener('ended', onEnded);
    };
  }, [src, poster, deferUntilInteraction, onComplete]);

  // After first user interaction anywhere on the page, auto-play the video.
  // This is a common pattern to satisfy browser autoplay policies.
  useEffect(() => {
    if (deferUntilInteraction) {
      const handleFirstInteraction = () => {
        if (!videoRef.current) return;
        videoRef.current.play().catch(() => {/* still blocked, user must tap video */});
        document.removeEventListener('mousedown', handleFirstInteraction);
        document.removeEventListener('touchstart', handleFirstInteraction);
      };
      document.addEventListener('mousedown', handleFirstInteraction);
      document.addEventListener('touchstart', handleFirstInteraction);
      // Cleanup on unmount
      return () => {
        document.removeEventListener('mousedown', handleFirstInteraction);
        document.removeEventListener('touchstart', handleFirstInteraction);
      };
    }
  }, [deferUntilInteraction]);

  // Overlay visibility depends on hasEnded.
  const overlayClass =
    'absolute inset-0 flex items-center justify-center pt-6 pb-6 pt-safe text-center';

  return (
    <div
      className="relative w-full overflow-hidden rounded-2xl border border-border bg-card"
      style={{ height: '420px' }}
    >
      {/* Video element */}
      <video
        ref={videoRef}
        src={src}
        className="w-full h-full object-cover"
        muted
        playsInline
        autoPlay={!deferUntilInteraction}
      />
      {/* Poster image shows before the video starts playing (if no autoplay, or as a thumbnail) */}
      {poster && !mounted && (
        <img
          src={poster}
          alt="Nova AI Lens preview"
          className="absolute w-full h-full object-cover rounded-2xl"
        />
      )}

      {/* Overlay content appears after the video has ended */}
      {hasEnded && overlay && (
        <div className={overlayClass}>
          {overlay}
        </div>
      )}

      {/* Fallback invitation if video hasn't started yet (deferred mode) */}
      {!hasEnded &&
        !mounted &&
        deferUntilInteraction &&
        !poster &&
        (
          <div
            className="absolute inset-0 flex items-center justify-center text-foreground/60"
          >
            <p>Tap to watch</p>
          </div>
        )}
      {!hasEnded &&
        !mounted &&
        deferUntilInteraction &&
        poster &&
        (
          <div
            className="absolute inset-0 flex items-center justify-center text-foreground/60"
          >
            <p>Tap to watch</p>
          </div>
        )}
    </div>
  );
}

/**
 * Minimal hook for when you just need the video to play once and trigger
 * something else, without an overlay component.
 */
export function useHeroVideoOnce(src: string, onComplete: () => void) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isEnded, setIsEnded] = useState(false);

  useEffect(() => {
    if (!videoRef.current) return;
    const vid = videoRef.current;
    vid.muted = true;
    vid.playsInline = true;
    vid.preload = 'metadata';

    const onEnded = () => {
      setIsEnded(true);
      onComplete();
    };
    vid.addEventListener('ended', onEnded);

    // Attempt playback after mount; if blocked, user must interact.
    const tryPlay = () => {
      vid.play().catch(() => {/* muted autoplay blocked */});
    };
    const mountTimer = setTimeout(tryPlay, 120);
    return () => {
      clearTimeout(mountTimer);
      vid.removeEventListener('ended', onEnded);
    };
  }, [src, onComplete]);

  return { videoRef, isEnded, ref: videoRef };
}
