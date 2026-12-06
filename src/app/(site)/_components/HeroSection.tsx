import { Button } from '@/components/ui/button';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import AnimatedGradientText from '@/components/ui/animated-gradient-text';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import { siteConfig } from '@/lib/site';

// Staggered CSS entrance (see .animate-rise in globals.css). Server-rendered and
// visible without JavaScript; skipped for prefers-reduced-motion.
const rise = (delayMs: number) => ({ '--rise-delay': `${delayMs}ms` }) as CSSProperties;

const HeroSection = () => {
  return (
    <section className="container flex min-h-[calc(100svh-4rem)] items-center py-16 md:min-h-[calc(100svh-5rem)] md:py-24">
      <div className="w-full space-y-2 md:max-w-5xl md:space-y-4">
        {/* Top Badge */}
        <div className="animate-rise" style={rise(100)}>
          <span className="bg-primary-container/20 border-primary text-primary-foreground inline-flex items-center rounded-full border px-3 py-1 font-sans text-xs backdrop-blur-sm sm:text-sm">
            {siteConfig.role}
          </span>
        </div>

        {/* Name */}
        <h1
          style={rise(200)}
          className="animate-rise font-heading text-transparent-gradient text-5xl leading-[1.02] font-bold tracking-tight sm:text-6xl md:text-7xl lg:text-8xl"
        >
          {siteConfig.name}
        </h1>

        {/* Subtitle */}
        <h2 className="animate-rise" style={rise(300)}>
          <AnimatedGradientText
            duration={4}
            gradientStops="from-primary-light to-accent"
            className="font-body bg-gradient-to-r text-2xl leading-snug font-semibold text-transparent md:text-3xl lg:text-5xl"
          >
            Building Digital Experiences
            <br />
            That Matter
          </AnimatedGradientText>
        </h2>

        {/* Paragraph */}
        <p
          style={rise(400)}
          className="animate-rise font-contrast max-w-xl py-5 text-base leading-relaxed font-light sm:text-lg md:max-w-2xl md:pt-5 md:text-xl"
        >
          I craft beautiful, performant web applications with modern technologies. Passionate about
          creating intuitive user experiences and writing clean, maintainable code.
        </p>

        {/* CTA Buttons */}
        <div
          style={rise(500)}
          className="animate-rise flex w-full flex-col gap-4 sm:w-[70%] sm:flex-row sm:gap-6 md:w-[55%] lg:w-[45%]"
        >
          <Button
            asChild
            size="lg"
            className="bg-primary-container text-primary-light border-primary-light hover:bg-primary hover:text-primary-container w-full"
          >
            <Link href="/projects">
              View Projects <ArrowUpRight className="ml-1 size-4" />
            </Link>
          </Button>

          <Button
            asChild
            variant="outline"
            size="lg"
            className="text-primary-foreground border-primary-light hover:text-primary-light hover:border-primary-container w-full border-2"
          >
            <Link href="/contact">
              Get In Touch <ArrowRight className="ml-1 size-4" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
