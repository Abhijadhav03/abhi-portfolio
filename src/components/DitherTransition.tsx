"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

const VERTEX_SHADER = `
  attribute vec2 a_pos;
  void main() {
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

// Smooth concentric Bayer-dithered ripple: expands forward (0 -> 0.98) then reverses (0.98 -> 0)
const FRAGMENT_SHADER = `
  #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
  #else
    precision mediump float;
  #endif

  uniform vec2 u_resolution;
  uniform vec2 u_origin; // in framebuffer px (bottom-left origin)
  uniform float u_maxDist;
  uniform float u_time;
  uniform float u_progress; // 0.0 -> 0.98 (forward) -> 0.0 (reverse)
  uniform float u_pixelSize;

  // Mobile-GPU-safe hash (avoids sin() precision artifacts on mediump GPUs)
  float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      v += a * noise(p);
      p *= 2.03;
      a *= 0.5;
    }
    return v;
  }

  float bayer2(vec2 a) {
    a = mod(floor(a), 2.0);
    return fract(a.x * 0.5 + a.y * a.y * 0.75);
  }

  // 8x8 Bayer threshold in [0, 1) using pure float math (Android GPU safe)
  float bayer8(vec2 cell) {
    float b4 = bayer2(cell * 0.25) * 0.25 + bayer2(cell * 0.5);
    return b4 * 0.25 + bayer2(cell);
  }

  float easeInOutSine(float t) {
    return -(cos(3.14159265 * t) - 1.0) * 0.5;
  }

  void main() {
    vec2 cell = floor(gl_FragCoord.xy / u_pixelSize);
    vec2 fragPx = cell * u_pixelSize + u_pixelSize * 0.5;

    float rawDist = length(fragPx - u_origin) / max(u_maxDist, 1.0);
    float n = fbm(fragPx / max(u_resolution.x, u_resolution.y) * 4.5 + vec2(u_time * 0.08, -u_time * 0.07));

    float dist = rawDist + (n - 0.5) * 0.04;
    float rings = sin(rawDist * 26.0 - u_time * 2.4) * 0.5 + 0.5;

    float eased = easeInOutSine(clamp(u_progress, 0.0, 1.0));
    float bandWidth = 0.38;
    float head = eased * (1.0 + bandWidth * 0.65);

    float density = clamp((head - dist) / bandWidth, 0.0, 1.0);
    float edgeActivity = smoothstep(0.0, 0.5, density) * (1.0 - smoothstep(0.5, 1.0, density));
    density = clamp(density + (rings - 0.5) * 0.42 * clamp(edgeActivity * 1.6, 0.0, 1.0), 0.0, 1.0);

    float dither = bayer8(cell);
    if (density <= dither) {
      discard;
    }

    vec3 obsidian = vec3(0.067, 0.090, 0.078); // #111714
    vec3 deepEm   = vec3(0.086, 0.196, 0.137); // #163223
    vec3 emerald  = vec3(0.110, 0.349, 0.212); // #1c5936
    vec3 mint     = vec3(0.310, 0.820, 0.588); // #4fd196
    vec3 lime     = vec3(0.737, 0.937, 0.420); // #bcef6b

    vec3 baseTone = mix(obsidian, deepEm, smoothstep(0.25, 0.85, n));
    float frontier = clamp(1.0 - density, 0.0, 1.0);
    vec3 ringColor = mix(emerald, mint, smoothstep(0.3, 0.82, rings));
    ringColor = mix(ringColor, lime, smoothstep(0.72, 1.0, rings) * 0.65);

    vec3 col = mix(baseTone, ringColor, smoothstep(0.05, 0.78, frontier + rings * 0.25 * edgeActivity));

    gl_FragColor = vec4(col, 1.0);
  }
`;

function compileShader(gl: WebGLRenderingContext, type: number, src: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

const FORWARD_DURATION_SEC = 1.75;
const REVERSE_DURATION_SEC = 1.75;

export default function DitherTransition() {
  const pathname = usePathname();
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [active, setActive] = useState(false);

  const phaseRef = useRef<"idle" | "forward" | "reverse">("idle");
  const progressRef = useRef(0);
  const navTriggeredRef = useRef(false);
  const pendingHrefRef = useRef<string | null>(null);
  const originCssRef = useRef<{ x: number; y: number }>({ x: 48, y: 40 });
  const lastTimeRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const prevPathRef = useRef(pathname);
  const reducedMotionRef = useRef(false);

  useEffect(() => {
    reducedMotionRef.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  const triggerRipple = (x: number, y: number, href: string | null) => {
    if (reducedMotionRef.current) return;
    originCssRef.current = { x, y };
    pendingHrefRef.current = href;
    navTriggeredRef.current = false;
    phaseRef.current = href === null ? "reverse" : "forward";
    progressRef.current = href === null ? 0.98 : 0;
    setActive(true);
  };

  // Intercept internal link clicks, run forward ripple then immediate reverse reveal
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (reducedMotionRef.current) return;
      if (e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const rawHref = anchor.getAttribute("href");
      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("tel:")) {
        return;
      }

      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname) return;

      // Prevent Next.js Link from navigating immediately, but do NOT stopPropagation
      // so mobile menu onClick handlers (setMenuOpen(false)) still fire properly.
      e.preventDefault();

      const nextHref = `${url.pathname}${url.search}${url.hash}`;
      router.prefetch(nextHref);

      if (phaseRef.current !== "idle") return;

      let x = e.clientX;
      let y = e.clientY;
      if (x === 0 && y === 0) {
        const rect = anchor.getBoundingClientRect();
        x = rect.left + rect.width / 2;
        y = rect.top + rect.height / 2;
      }

      triggerRipple(x, y, nextHref);
    };

    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, [router]);

  // Handle browser back/forward navigation if idle
  useEffect(() => {
    if (prevPathRef.current !== pathname) {
      prevPathRef.current = pathname;
      if (phaseRef.current === "idle") {
        triggerRipple(window.innerWidth / 2, 0, null);
      }
    }
  }, [pathname]);

  // Run WebGL render loop only while active
  useEffect(() => {
    if (!active) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: false });
    if (!gl) {
      phaseRef.current = "idle";
      setActive(false);
      return;
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) {
      setActive(false);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      setActive(false);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const posLoc = gl.getAttribLocation(program, "a_pos");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const resLoc = gl.getUniformLocation(program, "u_resolution");
    const originLoc = gl.getUniformLocation(program, "u_origin");
    const maxDistLoc = gl.getUniformLocation(program, "u_maxDist");
    const timeLoc = gl.getUniformLocation(program, "u_time");
    const progLoc = gl.getUniformLocation(program, "u_progress");
    const pixLoc = gl.getUniformLocation(program, "u_pixelSize");

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = rect.width || window.innerWidth;
      const h = rect.height || window.innerHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    window.addEventListener("resize", resize);

    lastTimeRef.current = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTimeRef.current) / 1000, 0.05);
      lastTimeRef.current = now;

      if (phaseRef.current === "forward") {
        progressRef.current = Math.min(0.98, progressRef.current + dt / FORWARD_DURATION_SEC);
        // Trigger route swap early enough that the new page is mounted before reverse begins
        if (progressRef.current >= 0.72 && !navTriggeredRef.current && pendingHrefRef.current) {
          navTriggeredRef.current = true;
          const href = pendingHrefRef.current;
          pendingHrefRef.current = null;
          router.push(href);
        }
        if (progressRef.current >= 0.98) {
          phaseRef.current = "reverse";
        }
      } else if (phaseRef.current === "reverse") {
        progressRef.current = Math.max(0, progressRef.current - dt / REVERSE_DURATION_SEC);
        if (progressRef.current <= 0) {
          phaseRef.current = "idle";
          setActive(false);
          return;
        }
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssH = canvas.height / dpr;
      const ox = originCssRef.current.x * dpr;
      const oy = (cssH - originCssRef.current.y) * dpr;
      const maxDist = Math.hypot(
        Math.max(ox, canvas.width - ox),
        Math.max(oy, canvas.height - oy)
      );

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(resLoc, canvas.width, canvas.height);
      gl.uniform2f(originLoc, ox, oy);
      gl.uniform1f(maxDistLoc, maxDist);
      gl.uniform1f(timeLoc, now / 1000);
      gl.uniform1f(progLoc, progressRef.current);
      gl.uniform1f(pixLoc, 6.0 * dpr);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("resize", resize);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [active, router]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-[99999]"
    />
  );
}
