"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X } from "lucide-react";
import {
  FuzzyMascot,
  MASCOT_GLASSES,
  MASCOT_HATS,
  MASCOT_SHADINGS,
  MASCOT_SHAPES,
  type MascotGlasses,
  type MascotHat,
  type MascotShading,
  type MascotShape,
  type MascotState,
} from "@/components/ui/fuzzy-mascot";

const ALLOWED_SHAPES = MASCOT_SHAPES.filter((s) => s !== "devsloka");
const PRIMARY_SHAPES: readonly MascotShape[] = [
  "star",
  "circle",
  "sun",
  "hexagon",
  "heart",
  "cloud",
  "flower",
];
const OTHER_SHAPES = ALLOWED_SHAPES.filter((s) => !PRIMARY_SHAPES.includes(s));
const OTHER_SHADINGS = MASCOT_SHADINGS.filter((s) => s !== "fabric");
const OTHER_HATS = MASCOT_HATS.filter((h) => h !== "none");
const OTHER_GLASSES = MASCOT_GLASSES.filter((g) => g !== "none");

const WORKING_DURATION_MS = 2500;
const SLEEP_TIMEOUT_MS = 20000;

function pickWeighted<T>(primary: T, others: readonly T[], primaryWeight = 0.9): T {
  if (Math.random() < primaryWeight || others.length === 0) {
    return primary;
  }
  return others[Math.floor(Math.random() * others.length)];
}

function randomFrom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

type MascotAppearance = {
  shape: MascotShape;
  shading: MascotShading;
  hat: MascotHat;
  glasses: MascotGlasses;
  furLength: number;
};

function generateMascotAppearance(): MascotAppearance {
  const shape =
    Math.random() < 0.95 || OTHER_SHAPES.length === 0
      ? randomFrom(PRIMARY_SHAPES)
      : randomFrom(OTHER_SHAPES);

  return {
    shape,
    shading: pickWeighted("fabric", OTHER_SHADINGS, 0.9),
    hat: pickWeighted("none", OTHER_HATS, 0.9),
    glasses: pickWeighted("none", OTHER_GLASSES, 0.9),
    furLength: Math.floor(Math.random() * 11),
  };
}

const DEFAULT_APPEARANCE: MascotAppearance = {
  shape: "circle",
  shading: "fabric",
  hat: "none",
  glasses: "none",
  furLength: 5,
};

const mobileLinks = [
  { label: "Home", href: "/" },
  { label: "Projects", href: "/#projects" },
  { label: "About", href: "/about" },
  { label: "Blog", href: "/blog" },
];

export const Header = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [mascotState, setMascotState] = useState<MascotState>("idle");
  const [appearance, setAppearance] = useState<MascotAppearance>(DEFAULT_APPEARANCE);
  const pathname = usePathname();

  const mascotStateRef = useRef<MascotState>("idle");
  const workingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sleepTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mascotClickCountRef = useRef(0);
  const mascotClickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    mascotStateRef.current = mascotState;
  }, [mascotState]);

  // Randomize mascot appearance on mount and route navigation (client-only to avoid hydration mismatch)
  useEffect(() => {
    setAppearance(generateMascotAppearance());
  }, [pathname]);

  const resetSleepTimer = useCallback(() => {
    if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current);
    sleepTimerRef.current = setTimeout(() => {
      if (workingTimerRef.current) clearTimeout(workingTimerRef.current);
      setMascotState("sleeping");
    }, SLEEP_TIMEOUT_MS);
  }, []);

  const triggerWorking = useCallback(() => {
    setMascotState("working");
    if (workingTimerRef.current) clearTimeout(workingTimerRef.current);
    workingTimerRef.current = setTimeout(() => {
      setMascotState("idle");
    }, WORKING_DURATION_MS);
    resetSleepTimer();
  }, [resetSleepTimer]);

  const wakeToIdle = useCallback(() => {
    if (workingTimerRef.current) clearTimeout(workingTimerRef.current);
    setMascotState("idle");
    resetSleepTimer();
  }, [resetSleepTimer]);

  useEffect(() => {
    resetSleepTimer();

    let lastScrollTrigger = 0;
    const handleWorkActivity = () => {
      triggerWorking();
    };

    const handleScroll = () => {
      const now = Date.now();
      if (now - lastScrollTrigger > 400) {
        lastScrollTrigger = now;
        triggerWorking();
      }
    };

    const handleMouseMove = () => {
      // Do not wake a sleeping mascot on mouse move so the user can click it to wake it
      if (mascotStateRef.current !== "sleeping") {
        resetSleepTimer();
      }
    };

    window.addEventListener("click", handleWorkActivity);
    window.addEventListener("keydown", handleWorkActivity);
    window.addEventListener("input", handleWorkActivity);
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("mousemove", handleMouseMove, { passive: true });

    return () => {
      if (workingTimerRef.current) clearTimeout(workingTimerRef.current);
      if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current);
      if (mascotClickTimerRef.current) clearTimeout(mascotClickTimerRef.current);
      window.removeEventListener("click", handleWorkActivity);
      window.removeEventListener("keydown", handleWorkActivity);
      window.removeEventListener("input", handleWorkActivity);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("mousemove", handleMouseMove);
    };
  }, [resetSleepTimer, triggerWorking]);

  const handleMascotLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    mascotClickCountRef.current += 1;
    if (mascotClickTimerRef.current) clearTimeout(mascotClickTimerRef.current);

    if (mascotClickCountRef.current >= 3) {
      e.preventDefault();
      e.stopPropagation();
      mascotClickCountRef.current = 0;
      setAppearance(generateMascotAppearance());
      if (mascotState === "sleeping") {
        wakeToIdle();
      }
      return;
    }

    mascotClickTimerRef.current = setTimeout(() => {
      mascotClickCountRef.current = 0;
    }, 650);

    if (mascotState === "sleeping") {
      e.preventDefault();
      e.stopPropagation();
      wakeToIdle();
      return;
    }
    setMenuOpen(false);
  };

  return (
    <>
      {/* Backdrop overlay for mobile menu */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/35 backdrop-blur-md z-40 md:hidden"
            onClick={() => setMenuOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Navbar: pill (closed) crossfades into a single rounded sheet (open) */}
      <header className="fixed top-4 left-1/2 -translate-x-1/2 w-[92%] sm:w-[88%] md:w-[82%] max-w-2xl z-50">
        {/* Closed state: pill bar (always visible on desktop) */}
        <div
          className={`justify-between items-center w-full rounded-full px-4 py-2.5 bg-[#141d18]/45 backdrop-blur-xl border border-emerald-500/20 shadow-[0_16px_40px_rgba(0,0,0,0.35)] ${menuOpen ? "hidden md:flex" : "flex"
            }`}
        >
          {/* Mascot Logo */}
          <Link
            href="/"
            className="flex items-center"
            onClick={handleMascotLinkClick}
            aria-label={mascotState === "sleeping" ? "Wake mascot" : "Home"}
          >
            <FuzzyMascot
              shape={appearance.shape}
              state={mascotState}
              shading={appearance.shading}
              hat={appearance.hat}
              glasses={appearance.glasses}
              furLength={appearance.furLength}
              size={52}
              trackPointer
              spinOnClick
              className="-my-1.5 hover:scale-105 transition-transform duration-300"
            />
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex gap-2.5 items-center">
            <Link href="/" className="nav-item text-base">
              Home
            </Link>
            <Link href="/#projects" className="nav-item text-base">
              Projects
            </Link>
            <Link href="/about" className="nav-item text-base">
              About
            </Link>
            <Link href="/blog" className="nav-item text-base">
              Blog
            </Link>
            <Link
              href="/#footer"
              className="nav-item bg-[#f4efe6] text-[#092215] hover:bg-white hover:text-emerald-950 text-base font-semibold shadow-sm"
            >
              Contact
            </Link>
          </nav>

          {/* Mobile Menu Button */}
          <div className="md:hidden flex items-center">
            <button
              className="w-9 h-9 rounded-full flex items-center justify-center bg-white/5 hover:bg-emerald-500/15 text-white/90 border border-white/10 hover:border-emerald-500/30 transition-all duration-300"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={18} />
            </button>
          </div>
        </div>

        {/* Open state: unified sheet with logo, close X, and left-aligned links */}
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              key="sheet"
              initial={{ opacity: 0, y: -10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              style={{ transformOrigin: "top center" }}
              className="md:hidden rounded-[2rem] px-6 pt-5 pb-6 bg-[#141d18]/40 backdrop-blur-2xl border border-emerald-500/20 shadow-[0_24px_60px_rgba(0,0,0,0.35)]"
            >
              {/* Sheet top row: logo + plain close button */}
              <div className="flex justify-between items-center">
                <Link
                  href="/"
                  className="flex items-center"
                  onClick={handleMascotLinkClick}
                  aria-label={mascotState === "sleeping" ? "Wake mascot" : "Home"}
                >
                  <FuzzyMascot
                    shape={appearance.shape}
                    state={mascotState}
                    shading={appearance.shading}
                    hat={appearance.hat}
                    glasses={appearance.glasses}
                    furLength={appearance.furLength}
                    size={52}
                    trackPointer
                    spinOnClick
                    className="-my-1.5"
                  />
                </Link>
                <button
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close menu"
                  className="p-1 text-white/60 hover:text-white transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Left-aligned link list with staggered reveal */}
              <motion.nav
                initial="hidden"
                animate="show"
                variants={{
                  hidden: {},
                  show: { transition: { staggerChildren: 0.05, delayChildren: 0.12 } },
                }}
                className="mt-5 flex flex-col items-start"
              >
                {mobileLinks.map((link) => (
                  <motion.div
                    key={link.label}
                    variants={{ hidden: { opacity: 0, x: -14 }, show: { opacity: 1, x: 0 } }}
                  >
                    <Link
                      href={link.href}
                      onClick={() => setMenuOpen(false)}
                      className="block py-2.5 text-xl font-medium text-white/85 hover:text-[#86cea8] transition-colors"
                    >
                      {link.label}
                    </Link>
                  </motion.div>
                ))}

                <motion.div
                  variants={{ hidden: { opacity: 0, x: -14 }, show: { opacity: 1, x: 0 } }}
                  className="w-full"
                >
                  <div className="my-3 h-px bg-emerald-500/15 w-full" />
                  <Link
                    href="/#footer"
                    onClick={() => setMenuOpen(false)}
                    className="w-full py-3 px-6 rounded-full bg-[#f4efe6] text-[#092215] hover:bg-white hover:text-emerald-950 text-base font-semibold transition-all text-center flex items-center justify-center"
                  >
                    Contact
                  </Link>
                </motion.div>
              </motion.nav>
            </motion.div>
          )}
        </AnimatePresence>
      </header>
    </>
  );
};
