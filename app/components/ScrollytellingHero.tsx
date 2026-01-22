"use client";

import { useRef, useLayoutEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const overlays = [
  { time: 0, text: "What is value?" },
  { time: 4, text: "Value is whatever we agree it is." },
  { time: 9, text: "The future is digital. But is it yours?" },
  { time: 20, text: "The Monolith shatters." },
  { time: 30, text: "What is valuable to you?" },
  { time: 40, text: "Stability isn't a flat line. It's a balance of power." },
];

export default function ScrollytellingHero() {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayRefs = useRef<(HTMLDivElement | null)[]>([]);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const video = videoRef.current;
    if (!container || !video) return;

    const ctx = gsap.context(() => {
      const setupScrollTrigger = () => {
        const duration = video.duration;
        if (!duration || isNaN(duration)) return;

        gsap.set(overlayRefs.current, { opacity: 0 });
        if (overlayRefs.current[0]) {
          gsap.set(overlayRefs.current[0], { opacity: 1 });
        }

        ScrollTrigger.create({
          trigger: container,
          start: "top top",
          end: "+=500%",
          pin: true,
          scrub: 0.5,
          onUpdate: (self) => {
            const progress = self.progress;
            video.currentTime = progress * duration;

            overlayRefs.current.forEach((el, i) => {
              if (!el) return;

              const startTime = overlays[i].time;
              const endTime = overlays[i + 1]?.time ?? duration;

              const fadeOutStart = (endTime - 0.5) / duration;
              const fadeOutEnd = endTime / duration;

              let opacity = 0;

              if (i === 0 && startTime === 0) {
                if (progress < fadeOutStart) {
                  opacity = 1;
                } else if (progress < fadeOutEnd) {
                  opacity = 1 - (progress - fadeOutStart) / (fadeOutEnd - fadeOutStart);
                }
              } else {
                const fadeInStart = startTime / duration;
                const fadeInEnd = (startTime + 0.5) / duration;

                if (progress >= fadeInStart && progress < fadeInEnd) {
                  opacity = (progress - fadeInStart) / (fadeInEnd - fadeInStart);
                } else if (progress >= fadeInEnd && progress < fadeOutStart) {
                  opacity = 1;
                } else if (progress >= fadeOutStart && progress < fadeOutEnd) {
                  opacity = 1 - (progress - fadeOutStart) / (fadeOutEnd - fadeOutStart);
                }
              }

              gsap.set(el, { opacity });
            });
          },
        });
      };

      if (video.readyState >= 1) {
        setupScrollTrigger();
      } else {
        video.addEventListener("loadedmetadata", setupScrollTrigger, { once: true });
      }
    }, container);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={containerRef} className="relative h-screen w-full overflow-hidden">
      <video
        ref={videoRef}
        src="/hero.mp4"
        muted
        playsInline
        preload="auto"
        className="absolute inset-0 w-full h-full object-cover"
      />

      <div className="absolute inset-0 bg-slate-950/40" />

      {overlays.map((overlay, i) => (
        <div
          key={i}
          ref={(el) => { overlayRefs.current[i] = el; }}
          className="absolute inset-0 flex items-center justify-center px-6"
        >
          <p className="text-3xl md:text-5xl lg:text-6xl font-bold text-center max-w-4xl leading-tight">
            {overlay.text}
          </p>
        </div>
      ))}
    </section>
  );
}
