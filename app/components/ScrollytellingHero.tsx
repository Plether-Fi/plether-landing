"use client";

import { useRef, useLayoutEffect, useState, useEffect, ReactNode } from "react";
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
        text: "We've deconstructed the digital dollar to give you the choice it never could. Meet plDXY-BULL and plDXY-BEAR: two twin forces that turn passive savings into active exposure that let you express a view on the dollar itself — not just hold it. Stop being a spectator to the dollar value; start owning the tokenized atoms that move it.",
        className: "!text-[28px] !font-extralight mt-6 max-w-2xl text-left",
      },
    ],
    transitionIn: "slide-up",
    transitionOut: "slide-up",
  },
];

const FRAME_RATE = 15;

export default function ScrollytellingHero() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRefs = useRef<(HTMLDivElement | null)[]>([]);
  const framesRef = useRef<ImageBitmap[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadingPhase, setLoadingPhase] = useState<"downloading" | "extracting">("downloading");
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [extractProgress, setExtractProgress] = useState(0);
  const videoDurationRef = useRef<number>(0);
  const totalFramesRef = useRef<number>(0);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    let blobUrl: string | null = null;

    const loadVideo = async () => {
      const response = await fetch("/hero.mp4");
      const contentLength = response.headers.get("content-length");
      const total = contentLength ? parseInt(contentLength, 10) : 0;

      const reader = response.body!.getReader();
      const chunks: Uint8Array[] = [];
      let received = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.length;
        if (total > 0) {
          setDownloadProgress(Math.round((received / total) * 100));
        }
      }

      const blob = new Blob(chunks, { type: "video/mp4" });
      blobUrl = URL.createObjectURL(blob);

      setLoadingPhase("extracting");

      const video = document.createElement("video");
      video.src = blobUrl;
      video.muted = true;
      video.playsInline = true;
      video.preload = "auto";

      video.addEventListener("loadedmetadata", async () => {
        const duration = video.duration;
        videoDurationRef.current = duration;
        const totalFrames = Math.ceil(duration * FRAME_RATE);
        totalFramesRef.current = totalFrames;

        const offscreenCanvas = document.createElement("canvas");
        offscreenCanvas.width = video.videoWidth;
        offscreenCanvas.height = video.videoHeight;
        const ctx = offscreenCanvas.getContext("2d")!;

        for (let i = 0; i < totalFrames; i++) {
          const time = (i / totalFrames) * duration;
          video.currentTime = time;

          await new Promise<void>((resolve) => {
            const onSeeked = () => {
              video.removeEventListener("seeked", onSeeked);
              resolve();
            };
            video.addEventListener("seeked", onSeeked);
          });

          ctx.drawImage(video, 0, 0);
          const bitmap = await createImageBitmap(offscreenCanvas);
          framesRef.current.push(bitmap);
          setExtractProgress(Math.round(((i + 1) / totalFrames) * 100));

          if (i === 0) {
            setIsLoading(false);
          }
        }

        video.remove();
      });
    };

    loadVideo();

    return () => {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, []);

  useLayoutEffect(() => {
    if (isLoading) return;

    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resizeCanvas = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    const drawFrame = (frameIndex: number) => {
      const frame = framesRef.current[frameIndex];
      if (!frame) return;

      const canvasAspect = canvas.width / canvas.height;
      const frameAspect = frame.width / frame.height;

      let drawWidth, drawHeight, drawX, drawY;

      if (canvasAspect > frameAspect) {
        drawWidth = canvas.width;
        drawHeight = canvas.width / frameAspect;
        drawX = 0;
        drawY = (canvas.height - drawHeight) / 2;
      } else {
        drawHeight = canvas.height;
        drawWidth = canvas.height * frameAspect;
        drawX = (canvas.width - drawWidth) / 2;
        drawY = 0;
      }

      ctx.drawImage(frame, drawX, drawY, drawWidth, drawHeight);
    };

    drawFrame(0);

    gsap.set(overlayRefs.current, { opacity: 0 });
    if (overlayRefs.current[0]) {
      gsap.set(overlayRefs.current[0], { opacity: 1 });
    }

    const duration = videoDurationRef.current;
    const totalFrames = totalFramesRef.current;

    const scrollCtx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: container,
        start: "top top",
        end: "+=500%",
        pin: true,
        scrub: true,
        onUpdate: (self) => {
          const progress = self.progress;
          const availableFrames = framesRef.current.length;
          const targetFrame = Math.floor(progress * totalFrames);
          const frameIndex = Math.min(targetFrame, availableFrames - 1);
          if (frameIndex >= 0) drawFrame(frameIndex);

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
    }, container);

    return () => {
      window.removeEventListener("resize", resizeCanvas);
      scrollCtx.revert();
    };
  }, [isLoading]);

  return (
    <section ref={containerRef} className="relative h-screen w-full overflow-hidden">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full object-cover"
      />

      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950">
          <div className="text-center">
            <div className="text-cyber-neon-green text-2xl font-light mb-4">
              {loadingPhase === "downloading" ? "Downloading" : "Loading"}
            </div>
            <div className="w-48 h-1 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-cyber-neon-green transition-all duration-150"
                style={{ width: `${loadingPhase === "downloading" ? downloadProgress : extractProgress}%` }}
              />
            </div>
            <div className="text-slate-500 mt-2">
              {loadingPhase === "downloading" ? downloadProgress : extractProgress}%
            </div>
          </div>
        </div>
      )}

      {!isLoading && <div className="absolute inset-0 bg-slate-950/40" />}

      {!isLoading && overlays.map((overlay, i) => (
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
