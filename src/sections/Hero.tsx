"use client";
import { useEffect, useRef, useState } from "react";
import { DotLottiePlayer } from "@dotlottie/react-player";
import { AnimatePresence, motion } from "framer-motion";
import { FileText } from "lucide-react";
import ArrowDown from "@/assets/icons/arrow-down.svg";
import { Status, StatusIndicator } from "@/components/ui/shadcn-io/status";
import memojiImage from "@/assets/images/memoji-computer.png";
import { HoverBorderGradient } from "@/components/ui/hover-border-gradient";
import grainimage from "@/assets/images/grain.jpg";
import { TextAnimate } from "@/components/ui/text-animate";
import { Highlighter } from "@/components/ui/highlighter";
import { AvailabilityCard } from "@/components/ui/availability-card";

export const HeroSection = () => {
  const [availabilityOpen, setAvailabilityOpen] = useState(false);
  const badgeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!availabilityOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (badgeRef.current && !badgeRef.current.contains(e.target as Node)) {
        setAvailabilityOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAvailabilityOpen(false);
    };
    window.addEventListener("pointerdown", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("pointerdown", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [availabilityOpen]);

  return (
    <section className="relative w-full flex flex-col justify-center items-center text-center pt-32 pb-44 sm:pb-48 md:pb-56 text-white overflow-x-clip z-0 after:pointer-events-none">

      {/* Whisper-light subtle grain with smooth bottom fade */}
      <div
        className="absolute inset-0 -z-10 opacity-[0.035] pointer-events-none mix-blend-overlay [mask-image:linear-gradient(to_bottom,black_75%,transparent_100%)]"
        style={{ backgroundImage: `url(${grainimage.src})` }}
      />

      <div className="container flex flex-col items-center gap-8 max-w-3xl mx-auto">
        {/* Profile Image & Availability Badge */}
        <div
          ref={badgeRef}
          className="relative z-30 inline-flex flex-col items-center"
          onMouseEnter={() => setAvailabilityOpen(true)}
          onMouseLeave={() => setAvailabilityOpen(false)}
        >
          {/* Uncomment if you want to show memoji */}
          {/* <Image
            src={memojiImage}
            alt="Memoji at Computer"
            className="w-20 h-20 md:w-40 md:h-40 drop-shadow-xl"
            priority
          /> */}
          <button
            type="button"
            onClick={() => setAvailabilityOpen((prev) => !prev)}
            aria-expanded={availabilityOpen}
            className="cursor-pointer rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[#BCEF6B]/70"
          >
            <Status
              className="gap-3 rounded-full px-4 py-1 text-sm bg-lime-400/5 border border-white/20 text-white/80 backdrop-blur-md transition-colors duration-200 hover:border-emerald-400/40 hover:bg-lime-400/10"
              status="online"
              variant="outline"
            >
              <StatusIndicator />
              <span>Available for opportunities</span>
            </Status>
          </button>

          {/* <AnimatePresence>
            {availabilityOpen && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.96 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="absolute top-full left-0 w-full pt-3 z-50"
              >
                <AvailabilityCard
                  name="Abhishek Jadhav"
                  role="Frontend Engineer"
                  avatar={{ src: memojiImage.src, alt: "Abhishek Jadhav" }}
                  available
                  statusLabel="Available"
                  timeZone="Asia/Kolkata"
                  hireHref="mailto:jadhavabhishek53366@gmail.com"
                  email="jadhavabhishek53366@gmail.com"
                  note="Open to roles & freelance"
                  accent="#BCEF6B"
                />
              </motion.div>
            )}
          </AnimatePresence> */}
        </div>

        {/* Headline */}
        <h1 className="text-center leading-tight">
          <div className="inline-flex flex-wrap items-center justify-center gap-1 sm:gap-2">
            <TextAnimate
              animation="blurInUp"
              by="character"
              className="inline-block text-3xl sm:text-4xl md:text-5xl font-instrument-serif tracking-tight text-white"
            >
              Hey there, I&apos;m <span className="whitespace-nowrap"><span className=" bg-gradient-to-r from-lime-200 via-lime-400 to-lime-700 bg-clip-text text-transparent">Abhishek</span>
                <DotLottiePlayer
                  src="/peace.lottie"
                  autoplay
                  loop
                  style={{ height: '42px', width: '42px', display: 'inline-block', verticalAlign: 'bottom', marginLeft: '8px', marginBottom: '5px' }}
                /></span>
              {/* <Image
                src={handwave}
                alt="Hand Wave"
                className="inline-block w-6 h-6 sm:w-8 sm:h-8 animate-wave-smooth origin-bottom-right ml-2"
              /> */}
            </TextAnimate>
          </div>
        </h1>


        {/* Subtext */}
        <p className="w-full max-w-[19rem] px-3 text-center text-sm text-white/70 sm:max-w-sm md:max-w-xl sm:px-0 sm:text-base">
          <Highlighter action="underline" isView={true} color="#BCEF6B"> Frontend Engineer</Highlighter>  who builds fast, playful, pixel-perfect web and mobile apps.
          {/* and coffee enthusiast 🍵. */}
          {/* I build modern web
          experiences that feel natural, fast, and delightful. */}
          {/* <Highlighter action="underline" isView={true} color="#BCEF6B">A FullStack Developer</Highlighter> Focused on Building Scalable High Performant Web and Mobile Applications. and reliable backend systems. */}

        </p>

        {/* Buttons */}
        <div className="flex flex-wrap justify-center gap-4 mt-4">
          <a
            href="#projects"
            className="flex items-center gap-2 bg-white hover:bg-lime-600 text-gray-900 font-semibold px-5 py-2.5 rounded-full transition-all duration-300 shadow-sm hover:shadow-md"
          >
            <span>Explore My Work</span>
            <ArrowDown className="w-4 h-4" />
          </a>
          <HoverBorderGradient
            containerClassName="rounded-full"
            as="button"
            className="bg-lime-400/10 text-white border border-white/20 hover:bg-lime-600/10 flex items-center gap-2 px-5 py-2.5 rounded-full transition-all duration-300"
          >
            <a
              href="/resume"
              className="flex items-center gap-2"
            >
              <FileText className="w-4 h-4" />
              <span>Resume / CV</span>
            </a>
          </HoverBorderGradient>
        </div>
      </div>
    </section>
  );
};