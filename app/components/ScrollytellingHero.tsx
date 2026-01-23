"use client";

import { useRef, useLayoutEffect, ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const formatText = (text: string): ReactNode[] => {
  const pattern = /(plDXY-BULL|plDXY-BEAR)/g;
  const parts = text.split(pattern);
  return parts.map((part, i) => {
    if (part === "plDXY-BULL" || part === "plDXY-BEAR") {
      return (
        <span key={i} className="font-[family-name:var(--font-geist-mono)] whitespace-nowrap border border-gray-500 rounded px-1">
          {part}
        </span>
      );
    }
    return part;
  });
};

type TransitionType = "fade" | "slide-up" | "slide-down" | "slide-left" | "slide-right" | "scale" | "blur";

type TextBlock = {
  text: string | string[];
  position?: string;
  color?: string;
  className?: string;
};

type Overlay = {
  time: number;
  blocks: TextBlock[];
  transitionIn?: TransitionType;
  transitionOut?: TransitionType;
};

const getTransitionStyles = (type: TransitionType, progress: number, isIn: boolean) => {
  switch (type) {
    case "slide-up":
      if (isIn) {
        return { opacity: progress, y: (1 - progress) * 100 };
      } else {
        return { opacity: 1 - progress, y: -progress * 100 };
      }
    case "slide-down":
      if (isIn) {
        return { opacity: progress, y: (1 - progress) * -100 };
      } else {
        return { opacity: 1 - progress, y: progress * 100 };
      }
    case "slide-left":
      if (isIn) {
        return { opacity: progress, x: (1 - progress) * 100 };
      } else {
        return { opacity: 1 - progress, x: -progress * 100 };
      }
    case "slide-right":
      if (isIn) {
        return { opacity: progress, x: (1 - progress) * -100 };
      } else {
        return { opacity: 1 - progress, x: progress * 100 };
      }
    case "scale":
      if (isIn) {
        return { opacity: progress, scale: 0.8 + progress * 0.2 };
      } else {
        return { opacity: 1 - progress, scale: 1 - progress * 0.2 };
      }
    case "blur":
      if (isIn) {
        return { opacity: progress, filter: `blur(${(1 - progress) * 10}px)` };
      } else {
        return { opacity: 1 - progress, filter: `blur(${progress * 10}px)` };
      }
    case "fade":
    default:
      if (isIn) {
        return { opacity: progress };
      } else {
        return { opacity: 1 - progress };
      }
  }
};

const overlays: Overlay[] = [
  {
    time: 0,
    blocks: [
      { text: "What is value?" },
      {
        text: "For centuries, value was physical. It was weight. It was the silver in your hand. It was a singular, heavy truth.",
        className: "!text-[28px] !font-extralight mt-6 max-w-2xl text-left",
      },
    ],
    transitionOut: "slide-up",
  },
  {
    time: 4,
    blocks: [
      { text: "Value is whatever we agree it is." },
      {
        text: "Then, value became a promise. A social contract. We traded physical weight for collective trust. But in this era, the contract was written by others. You held the paper, but they held the power.",
        className: "!text-[28px] !font-extralight mt-6 max-w-2xl text-left",
      },
    ],
    transitionIn: "slide-up",
    transitionOut: "slide-up",
  },
  {
    time: 9,
    blocks: [
      { text: "The future is digital.\nBut is it yours?" },
      {
        text: "Value moved onchain. Stable. Borderless. Instant. But the \"Monolith\" is still static. Your stablecoin dollars sit idle, fueling someone else's yield, trapped in a singular dimension.",
        className: "!text-[28px] !font-extralight mt-6 max-w-2xl text-left",
      },
    ],
    transitionIn: "slide-up",
    transitionOut: "slide-up",
  },
  {
    time: 20,
    blocks: [
      { text: "The Monolith shatters." },
      {
        text: "We are breaking the dollar into its fundamental parts. Value is no longer a block; it is a stream of programmable atoms. Now, you decide how value moves, breathes, and grows.",
        className: "!text-[28px] !font-extralight mt-6 max-w-2xl text-left",
      },
    ],
    transitionIn: "slide-up",
    transitionOut: "slide-up",
  },
  {
    time: 30,
    blocks: [
      { text: "What is valuable to you?" },
      {
        text: "One Dollar. Two forces. Your decision. Don't just hold the currency — command the momentum. Your capital is now active, perfectly balanced, and engineered for the next macro regime shift.",
        className: "!text-[28px] !font-extralight mt-6 max-w-2xl text-left",
      },
    ],
    transitionIn: "slide-up",
    transitionOut: "slide-up",
  },
  {
    time: 40,
    blocks: [
      { text: "Stability isn't a flat line.\nIt's a balance of power.", className: "whitespace-nowrap" },
      {
        text: "We've deconstructed the digital dollar to give you the choice it never could. Meet plDXY-BULL and plDXY-BEAR: two twin forces that turn passive savings into active exposure that let you express a view on the dollar itself — not just hold it. Stop being a spectator to the dollar value; start owning the atoms that move it.",
        className: "!text-[28px] !font-extralight mt-6 max-w-2xl text-left",
      },
    ],
    transitionIn: "slide-up",
    transitionOut: "slide-up",
  },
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

              const overlay = overlays[i];
              const startTime = overlay.time;
              const endTime = overlays[i + 1]?.time ?? duration;

              const transitionDuration = 1.5;
              const fadeInStart = startTime / duration;
              const fadeInEnd = (startTime + transitionDuration) / duration;
              const fadeOutStart = (endTime - transitionDuration) / duration;
              const fadeOutEnd = endTime / duration;

              const transitionIn = overlay.transitionIn ?? "fade";
              const transitionOut = overlay.transitionOut ?? "fade";

              let styles: gsap.TweenVars = { opacity: 0, x: 0, y: 0, scale: 1, filter: "blur(0px)" };

              if (i === 0 && startTime === 0) {
                if (progress < fadeOutStart) {
                  styles = { opacity: 1, x: 0, y: 0, scale: 1, filter: "blur(0px)" };
                } else if (progress < fadeOutEnd) {
                  const outProgress = (progress - fadeOutStart) / (fadeOutEnd - fadeOutStart);
                  styles = { ...styles, ...getTransitionStyles(transitionOut, outProgress, false) };
                }
              } else {
                if (progress >= fadeInStart && progress < fadeInEnd) {
                  const inProgress = (progress - fadeInStart) / (fadeInEnd - fadeInStart);
                  styles = { ...styles, ...getTransitionStyles(transitionIn, inProgress, true) };
                } else if (progress >= fadeInEnd && progress < fadeOutStart) {
                  styles = { opacity: 1, x: 0, y: 0, scale: 1, filter: "blur(0px)" };
                } else if (progress >= fadeOutStart && progress < fadeOutEnd) {
                  const outProgress = (progress - fadeOutStart) / (fadeOutEnd - fadeOutStart);
                  styles = { ...styles, ...getTransitionStyles(transitionOut, outProgress, false) };
                }
              }

              gsap.set(el, styles);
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
          className="absolute inset-0 flex items-center justify-center"
        >
          <div
            ref={(el) => { overlayRefs.current[i] = el; }}
            className="w-full px-6"
          >
            {overlay.blocks.map((block, j) => (
              <div
                key={j}
                className={block.position ?? "flex items-center justify-center"}
              >
                <div className={`font-[family-name:var(--font-outfit)] text-[64px] font-light leading-relaxed ${block.color ?? "text-white"} ${block.className ?? ""}`}>
                  <span className="bg-black/50 px-2 box-decoration-clone">
                    {(Array.isArray(block.text) ? block.text.join('\n') : block.text)
                      .split('\n')
                      .map((line, k, arr) => (
                        <span key={k}>{formatText(line)}{k < arr.length - 1 && <br />}</span>
                      ))}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
