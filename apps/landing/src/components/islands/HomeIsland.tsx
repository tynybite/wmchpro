'use client';
import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { 
  MorphingBlob, 
  Reveal, 
  Stagger, 
  StaggerItem, 
  AnimatedCounter, 
  Floating, 
  GradientText, 
  SplitText,
  CursorGlow,
  MagneticButton,
  Marquee
} from './animations/index';
import { 
  Sparkles, 
  ChevronRight, 
  ArrowRight, 
  ArrowUpRight, 
  GraduationCap, 
  Play, 
  Heart,
  Building2,
  Users,
  Stethoscope,
  BookOpen,
  FlaskConical,
  Wallet,
  Briefcase,
  BadgeCheck
} from 'lucide-react';
import type { Course } from '@wmchpro/data';

interface HeroProps {
  admissionOpen: boolean;
  admissionYear: number;
  admissionDeadline: string;
}

export function Hero({ admissionOpen, admissionYear, admissionDeadline }: HeroProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const heroOpacity = useTransform(scrollYProgress, [0, 0.5], [1, 0]);
  const heroScale = useTransform(scrollYProgress, [0, 0.5], [1, 0.95]);
  const heroY = useTransform(scrollYProgress, [0, 0.5], [0, 100]);

  return (
    <section 
      ref={ref}
      className="relative min-h-[100vh] overflow-hidden bg-gradient-to-b from-[var(--color-background)] via-[var(--color-background)] to-[var(--color-surface-2)]"
    >
      {/* Cursor Glow Effect */}
      <CursorGlow />

      {/* Animated Morphing Blobs */}
      <MorphingBlob 
        className="-top-[300px] -right-[200px] opacity-40"
        size={800}
        color="hsl(167 90% 42% / 0.15)"
      />
      <MorphingBlob 
        className="-bottom-[200px] -left-[200px] opacity-30"
        size={600}
        color="hsl(154 40% 50% / 0.15)"
        delay={2}
      />
      <MorphingBlob 
        className="top-1/3 left-1/2 opacity-25"
        size={400}
        color="hsl(160 84% 39% / 0.1)"
        delay={4}
      />

      {/* Grain Overlay */}
      <div className="absolute inset-0 grain pointer-events-none opacity-50" />

      {/* Floating Decorative Elements */}
      <Floating duration={6} distance={20} delay={0} className="absolute top-[20%] right-[15%] hidden lg:block">
        <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-[var(--color-secondary-300)]/30 to-[var(--color-accent)]/20 backdrop-blur-sm border border-[var(--color-secondary-300)]/20" />
      </Floating>
      <Floating duration={8} distance={15} delay={1} className="absolute bottom-[30%] left-[8%] hidden lg:block">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[var(--color-primary-500)]/20 to-[var(--color-secondary-500)]/10 backdrop-blur-sm border border-[var(--color-primary-500)]/10" />
      </Floating>
      <Floating duration={5} distance={25} delay={2} className="absolute top-[40%] right-[8%] hidden lg:block">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[var(--color-accent)]/25 to-transparent backdrop-blur-sm border border-[var(--color-accent)]/15" />
      </Floating>

      {/* Announcement Bar */}
      {admissionOpen && (
        <motion.div 
          initial={{ y: -50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="relative z-10 bg-[var(--color-primary-500)]/95 backdrop-blur-md py-3 overflow-hidden"
        >
          <Marquee speed={30} className="w-full">
            <div className="flex items-center gap-10 px-4 mr-96 min-w-[50vw]">
              <div className="flex items-center gap-3 text-sm text-white">
                <motion.div
                  animate={{ scale: [1, 1.2, 1] }}
                  transition={{ duration: 2, repeat: Infinity }}
                >
                  <Sparkles className="h-4 w-4 text-[var(--color-secondary-300)]" />
                </motion.div>
                <span className="font-medium">Admissions Open for {admissionYear}</span>
                <span className="hidden sm:inline text-white/60">—</span>
                <a 
                  href="/apply" 
                  className="hidden sm:inline-flex items-center gap-1 font-semibold text-[var(--color-secondary-300)] hover:text-[var(--color-secondary-100)] transition-colors group"
                >
                  Enroll until {admissionDeadline}
                  <ChevronRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                </a>
              </div>
            </div>
          </Marquee>
        </motion.div>
      )}

      {/* Hero Content */}
      <motion.div 
        style={{ opacity: heroOpacity, scale: heroScale, y: heroY }}
        className="relative z-10 container-wide pt-8 md:pt-16 lg:pt-20 pb-16"
      >
        <div className="grid lg:grid-cols-2 gap-16 lg:gap-20 items-center">
          {/* Left: Text Content */}
          <div className="space-y-8">
            {/* Headline with Split Text */}
            <div className="space-y-2">
              <h1 className="text-5xl sm:text-6xl md:text-7xl lg:text-[5.5rem] font-[var(--font-display)] font-black leading-[0.95] tracking-tight text-[var(--color-foreground)]">
                <SplitText delay={0.5}>Education</SplitText>
                <br />
                <SplitText delay={0.7}>That Powers</SplitText>
                <br />
                <span className="inline-block mt-2">
                  <GradientText className="text-5xl sm:text-6xl md:text-7xl lg:text-[5.5rem] font-[var(--font-display)] font-black">
                    Your Ambition
                  </GradientText>
                </span>
              </h1>
            </div>

            {/* Tagline */}
            <Reveal delay={1} direction="up">
              <p className="text-lg md:text-xl text-[var(--color-muted)] max-w-xl leading-relaxed">
                Shape your future in healthcare at{" "}
                <span className="text-[var(--color-primary-600)] font-semibold">Wadeh Medical College & Hospital</span>.
                West Bengal's premier institution for Electro-Homeopathy.
              </p>
            </Reveal>

            {/* CTAs with Magnetic Effect */}
            <Reveal delay={1.2} direction="up">
              <div className="flex flex-wrap gap-4 pt-2">
                <MagneticButton>
                  <a 
                    href="/apply"
                    className="group relative inline-flex items-center text-base px-8 py-5 bg-[var(--color-primary-500)] hover:bg-[var(--color-primary-600)] text-white font-bold rounded-2xl shadow-2xl shadow-[var(--color-primary-500)]/25 overflow-hidden transition-all"
                  >
                    <span className="relative z-10 flex items-center">
                      Apply Now
                      <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-2 transition-transform duration-300" />
                    </span>
                    <motion.div 
                      className="absolute inset-0 bg-gradient-to-r from-emerald-500 via-green-500 to-emerald-500"
                      initial={{ x: "-100%" }}
                      whileHover={{ x: "100%" }}
                      transition={{ duration: 0.6 }}
                    />
                  </a>
                </MagneticButton>
                <MagneticButton>
                  <a 
                    href="/programs"
                    className="inline-flex items-center text-base px-8 py-5 border-2 border-[var(--color-foreground)]/10 hover:border-[var(--color-primary-500)]/30 hover:bg-[var(--color-primary-500)]/5 text-[var(--color-foreground)] rounded-2xl transition-all duration-300 font-semibold"
                  >
                    Explore Programs
                    <ArrowUpRight className="ml-2 h-5 w-5" />
                  </a>
                </MagneticButton>
              </div>
            </Reveal>

            {/* Trust Indicators */}
            <Reveal delay={1.4} direction="up">
              <div className="flex items-center gap-8 pt-4">
                <div className="flex -space-x-4">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, scale: 0 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 1.5 + i * 0.1, type: "spring" }}
                      className="w-12 h-12 rounded-full bg-gradient-to-br from-[var(--color-secondary-400)] via-[var(--color-primary-500)] to-[var(--color-accent)] border-[3px] border-[var(--color-background)] flex items-center justify-center text-white text-sm font-bold shadow-lg"
                    >
                      {String.fromCharCode(64 + i)}
                    </motion.div>
                  ))}
                </div>
                <div className="text-sm">
                  <div className="flex items-center gap-1.5 text-[var(--color-primary-600)] font-bold">
                    {[1, 2, 3, 4, 5].map((i) => (
                       <svg key={i} className="h-4 w-4 fill-current" viewBox="0 0 24 24">
                        <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
                      </svg>
                    ))}
                    <span className="ml-1">50+</span>
                  </div>
                  <p className="text-[var(--color-muted)] mt-0.5">High Rated Faculties</p>
                </div>
              </div>
            </Reveal>
          </div>

          {/* Right: Interactive Visual */}
          <div className="relative hidden lg:flex items-center justify-center -mt-16">
            <Reveal delay={0.8} direction="right">
              <div className="relative">
                {/* Glow Effect */}
                <motion.div
                  animate={{ 
                    scale: [1, 1.1, 1],
                    opacity: [0.5, 0.8, 0.5]
                  }}
                  transition={{ duration: 4, repeat: Infinity }}
                  className="absolute inset-0 bg-gradient-to-br from-[var(--color-secondary-400)]/40 via-[var(--color-primary-500)]/30 to-[var(--color-accent)]/40 rounded-[3rem] blur-3xl"
                />
                
                {/* Main Card */}
                <motion.div
                  whileHover={{ scale: 1.02, rotateY: 5 }}
                  transition={{ type: "spring", stiffness: 300 }}
                  className="relative bg-[var(--color-surface)]/90 backdrop-blur-xl rounded-[2.5rem] p-10 border border-[var(--color-border)]/50 shadow-2xl"
                >
                  <div className="space-y-8">
                    {/* Header */}
                    <div className="flex items-center gap-5">
                      <motion.div
                        animate={{ rotate: [0, 10, -10, 0] }}
                        transition={{ duration: 4, repeat: Infinity }}
                        className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[var(--color-primary-600)] via-[var(--color-primary-500)] to-[var(--color-secondary-500)] flex items-center justify-center shadow-lg"
                      >
                        <GraduationCap className="h-10 w-10 text-white" />
                      </motion.div>
                      <div>
                        <h3 className="font-[var(--font-display)] font-black text-2xl text-[var(--color-foreground)]">WMCH</h3>
                        <p className="text-[var(--color-muted)]">Excellence Since 2010</p>
                      </div>
                    </div>
                    
                    {/* Stats Grid */}
                    <div className="grid grid-cols-2 gap-4">
                      {[
                        { value: "5+", label: "Programs" },
                        { value: "15+", label: "Faculty" },
                        { value: "50+", label: "Students" },
                        { value: "100%", label: "Placement Rate" },
                      ].map((stat, i) => (
                        <motion.div
                          key={stat.label}
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 1.2 + i * 0.1 }}
                          whileHover={{ scale: 1.05, backgroundColor: "hsl(var(--color-secondary-50) / 0.5)" }}
                          className="bg-[var(--color-surface-2)]/50 rounded-2xl p-5 text-center transition-colors"
                        >
                          <div className="text-2xl font-[var(--font-display)] font-black text-[var(--color-primary-600)]">{stat.value}</div>
                          <div className="text-xs text-[var(--color-muted)] mt-1 font-medium">{stat.label}</div>
                        </motion.div>
                      ))}
                    </div>

                    {/* CTA */}
                    <a href="/programs" className="block w-full">
                      <div className="w-full bg-[var(--color-primary-500)] hover:bg-[var(--color-primary-600)] text-white rounded-2xl py-5 text-base font-semibold flex items-center justify-center gap-2 transition-colors">
                        <Play className="h-5 w-5 fill-current" />
                        Watch Campus Tour
                      </div>
                    </a>
                  </div>
                </motion.div>

                {/* Floating Badges */}
                <Floating duration={4} distance={10} delay={0}>
                  <motion.div
                    initial={{ opacity: 0, scale: 0 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 1.5, type: "spring" }}
                    className="absolute -top-12 -right-8 bg-[var(--color-surface)]/95 backdrop-blur-xl rounded-2xl px-5 py-3 shadow-xl border border-[var(--color-border)]/50"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-3 h-3 rounded-full bg-green-500 animate-pulse" />
                      <span className="font-semibold text-[var(--color-foreground)]">Practical Learning</span>
                    </div>
                  </motion.div>
                </Floating>

                <Floating duration={5} distance={12} delay={0.5}>
                  <motion.div
                    initial={{ opacity: 0, scale: 0 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 1.7, type: "spring" }}
                    className="absolute -bottom-16 -left-12 bg-[var(--color-surface)]/95 backdrop-blur-xl rounded-2xl px-6 py-4 shadow-xl border border-[var(--color-border)]/50"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-14 h-14 rounded-xl bg-[var(--color-primary-50)] flex items-center justify-center">
                        <Heart className="h-7 w-7 text-[var(--color-primary-500)]" />
                      </div>
                      <div>
                        <div className="text-xl font-[var(--font-display)] font-black text-[var(--color-foreground)]">100%</div>
                        <div className="text-xs text-[var(--color-muted)] font-medium">Placement Assistance</div>
                      </div>
                    </div>
                  </motion.div>
                </Floating>
              </div>
            </Reveal>
          </div>
        </div>
      </motion.div>
    </section>
  );
}

interface StatsProps {
  stats: Array<{ value: number; suffix: string; label: string }>;
}

export function Stats({ stats }: StatsProps) {
  return (
      <section className="relative py-24 md:py-32 bg-gradient-to-br from-[var(--color-primary-500)] via-[var(--color-primary-500)] to-[var(--color-primary-600)] overflow-hidden">
        <div className="absolute inset-0 grain pointer-events-none opacity-30" />
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 100, repeat: Infinity, ease: "linear" }}
          className="absolute -top-1/2 -right-1/4 w-[80vw] h-[80vw] border border-white/5 rounded-full"
        />
        <motion.div
          animate={{ rotate: -360 }}
          transition={{ duration: 80, repeat: Infinity, ease: "linear" }}
          className="absolute -bottom-1/2 -left-1/4 w-[60vw] h-[60vw] border border-white/5 rounded-full"
        />
        
        <div className="container-wide relative z-10">
          <Stagger staggerDelay={0.15} className="grid grid-cols-2 md:grid-cols-4 gap-10 md:gap-16">
            {stats.map((stat) => (
              <StaggerItem key={stat.label} className="text-center">
                <div className="text-5xl md:text-6xl lg:text-7xl font-[var(--font-display)] font-black text-white mb-3">
                  <AnimatedCounter value={stat.value} suffix={stat.suffix} duration={2.5} end={0} />
                </div>
                <div className="text-sm md:text-base text-white/70 font-medium tracking-wide uppercase">
                  {stat.label}
                </div>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>
  );
}

const features = [
  { title: "Caring & Qualified Faculty", icon: Users },
  { title: "Practical Training Focus", icon: Stethoscope },
  { title: "Comprehensive Curriculum", icon: BookOpen },
  { title: "Research & Innovation", icon: FlaskConical },
  { title: "OPD & IPD Practice", icon: Building2 },
  { title: "Scholarships & Stipends", icon: Wallet },
  { title: "100% Placement Assistance", icon: Briefcase },
  { title: "No-Cost EMI Options", icon: BadgeCheck },
];

export function WhyChoose() {
  return (
      <section className="py-24 md:py-32 bg-[var(--color-primary-500)] relative overflow-hidden">
        <div className="absolute inset-0 grain pointer-events-none opacity-20" />
        <MorphingBlob className="absolute -top-[200px] -left-[200px] opacity-20 pointer-events-none" size={600} color="hsl(158 64% 52% / 0.3)" />
        
        <div className="container-wide relative z-10">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <Reveal>
              <span className="text-[var(--color-secondary-300)] text-sm font-bold uppercase tracking-[0.2em]">The Wadeh Advantage</span>
            </Reveal>
            <Reveal delay={0.1}>
              <h2 className="text-4xl md:text-5xl lg:text-6xl font-[var(--font-display)] font-black text-white mt-4">
                Why Choose WMCH?
              </h2>
            </Reveal>
          </div>

          <Stagger staggerDelay={0.08} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => (
              <StaggerItem key={feature.title}>
                <motion.div
                  whileHover={{ scale: 1.05, backgroundColor: "hsl(0 0% 100% / 0.15)" }}
                  className="flex items-center gap-4 p-6 rounded-2xl bg-white/5 border border-white/10 transition-all duration-300"
                >
                  <motion.div
                    whileHover={{ rotate: 10 }}
                    className="w-14 h-14 rounded-xl bg-[var(--color-secondary-300)]/20 flex items-center justify-center shrink-0"
                  >
                    <feature.icon className="h-7 w-7 text-[var(--color-secondary-300)]" />
                  </motion.div>
                  <span className="font-semibold text-white">{feature.title}</span>
                </motion.div>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>
  );
}

interface ProgramsProps {
  courses: Course[];
}

export function Programs({ courses }: ProgramsProps) {
  return (
    <section className="section-padding">
      <div className="container-wide">
        <Reveal className="text-center mb-14">
          <p className="text-sm font-semibold text-[var(--color-primary-500)] uppercase tracking-widest mb-3">Our Programs</p>
          <h2 className="font-[var(--font-display)] text-4xl sm:text-5xl font-bold text-[var(--color-foreground)] mb-4">
            Choose Your Path
          </h2>
          <p className="text-[var(--color-muted)] max-w-xl mx-auto">
            From certificate to doctorate — find the program that matches your ambition.
          </p>
        </Reveal>

        <Stagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" staggerDelay={0.08}>
          {courses.filter(c => c.featured).map((course) => (
            <StaggerItem key={course.id}>
              <a
                href={`/programs/${course.id}`}
                className="group block bg-white border border-[var(--color-border)] rounded-2xl p-6 card-hover shadow-sm"
              >
                {/* Tags */}
                <div className="flex flex-wrap gap-2 mb-4">
                  {course.tags.slice(0, 2).map((tag) => (
                    <span key={tag} className="px-2.5 py-1 bg-[var(--color-primary-50)] text-[var(--color-primary-600)] text-xs font-medium rounded-full">
                      {tag}
                    </span>
                  ))}
                </div>

                {/* Title */}
                <div className="mb-1">
                  <span className="text-2xl font-bold font-[var(--font-display)] text-[var(--color-primary-500)]">
                    {course.shortTitle}
                  </span>
                </div>
                <h3 className="text-sm font-medium text-[var(--color-foreground)] mb-3 leading-snug">
                  {course.title}
                </h3>
                <p className="text-sm text-[var(--color-muted)] mb-5 line-clamp-2">{course.description}</p>

                {/* Meta */}
                <div className="flex items-center justify-between text-sm border-t border-[var(--color-border)] pt-4">
                  <div>
                    <span className="text-[var(--color-muted)]">Duration: </span>
                    <span className="font-medium text-[var(--color-foreground)]">{course.durationDisplay}</span>
                  </div>
                  <div className="text-[var(--color-primary-500)] font-semibold">{course.tuitionDisplay}</div>
                </div>

                {/* CTA arrow */}
                <div className="mt-4 flex items-center gap-1 text-sm font-medium text-[var(--color-primary-500)] group-hover:gap-2 transition-all">
                  {course.ctaLabel}
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                </div>
              </a>
            </StaggerItem>
          ))}
        </Stagger>

        <Reveal delay={0.3} className="text-center mt-10">
          <a href="/programs" className="inline-flex items-center gap-2 text-[var(--color-primary-500)] font-semibold hover:gap-3 transition-all">
            View All Programs
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
            </svg>
          </a>
        </Reveal>
      </div>
    </section>
  );
}

interface TestimonialsProps {
  testimonials: Array<{
    id: string;
    name: string;
    role: string;
    program: string;
    quote: string;
    rating: number;
  }>;
}

export function Testimonials({ testimonials }: TestimonialsProps) {
  return (
    <section className="section-padding bg-[var(--color-surface-2)]">
      <div className="container-wide">
        <Reveal className="text-center mb-14">
          <p className="text-sm font-semibold text-[var(--color-primary-500)] uppercase tracking-widest mb-3">Student Stories</p>
          <h2 className="font-[var(--font-display)] text-4xl sm:text-5xl font-bold text-[var(--color-foreground)]">
            Voices of WMCH
          </h2>
        </Reveal>

        <Stagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" staggerDelay={0.1}>
          {testimonials.slice(0, 6).map((t) => (
            <StaggerItem key={t.id}>
              <div className="bg-white rounded-2xl p-6 border border-[var(--color-border)] shadow-sm h-full flex flex-col">
                {/* Stars */}
                <div className="flex gap-1 mb-4">
                  {Array.from({ length: t.rating }).map((_, i) => (
                    <svg key={i} className="w-4 h-4 text-amber-400 fill-current" viewBox="0 0 24 24">
                      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                    </svg>
                  ))}
                </div>
                <blockquote className="text-[var(--color-foreground)] text-sm leading-relaxed flex-1 mb-5">
                  "{t.quote}"
                </blockquote>
                <div className="flex items-center gap-3 pt-4 border-t border-[var(--color-border)]">
                  <div className="w-9 h-9 rounded-full bg-[var(--color-primary-100)] flex items-center justify-center text-[var(--color-primary-600)] font-bold text-sm">
                    {t.name[0]}
                  </div>
                  <div>
                    <div className="font-semibold text-sm text-[var(--color-foreground)]">{t.name}</div>
                    <div className="text-xs text-[var(--color-muted)]">{t.role} · {t.program}</div>
                  </div>
                </div>
              </div>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}

interface FAQsProps {
  faqs: Array<{ id: string; question: string; answer: string }>;
}

export function FAQs({ faqs }: FAQsProps) {
  return (
    <section className="section-padding">
      <div className="container-narrow">
        <Reveal className="text-center mb-12">
          <p className="text-sm font-semibold text-[var(--color-primary-500)] uppercase tracking-widest mb-3">FAQ</p>
          <h2 className="font-[var(--font-display)] text-4xl sm:text-5xl font-bold text-[var(--color-foreground)]">
            Common Questions
          </h2>
        </Reveal>

        <Stagger className="space-y-3" staggerDelay={0.06}>
          {faqs.slice(0, 8).map((faq) => (
            <StaggerItem key={faq.id}>
              <details className="group bg-white border border-[var(--color-border)] rounded-xl overflow-hidden">
                <summary className="flex items-center justify-between px-6 py-4 cursor-pointer list-none font-medium text-[var(--color-foreground)] hover:text-[var(--color-primary-500)] transition-colors">
                  {faq.question}
                  <svg className="w-5 h-5 text-[var(--color-muted)] transition-transform group-open:rotate-180 shrink-0 ml-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </summary>
                <div className="px-6 pb-5 text-sm text-[var(--color-muted)] leading-relaxed border-t border-[var(--color-border)] pt-4">
                  {faq.answer}
                </div>
              </details>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}

export function CTABanner() {
  return (
    <section className="section-padding relative overflow-hidden">
      <MorphingBlob color="hsl(167 90% 42% / 0.15)" size={600} className="-top-20 -right-20" />
      <div className="container-wide relative z-10">
        <div className="bg-[var(--color-primary-500)] rounded-3xl px-8 py-14 text-center text-white relative overflow-hidden">
          <MorphingBlob color="hsl(0 0% 100% / 0.08)" size={400} className="top-0 left-0" />
          <Reveal>
            <h2 className="font-[var(--font-display)] text-3xl sm:text-4xl font-bold mb-4">
              Begin Your Medical Journey Today
            </h2>
            <p className="text-white/80 max-w-xl mx-auto mb-8">
              Join 1,200+ students who chose WMCH. Applications for 2026 are now open.
            </p>
            <div className="flex flex-wrap gap-4 justify-center">
              <a
                href="/apply"
                className="px-8 py-3.5 bg-white text-[var(--color-primary-600)] font-bold rounded-xl hover:bg-[var(--color-primary-50)] transition-all hover:-translate-y-0.5"
              >
                Apply Now
              </a>
              <a
                href="/contact"
                className="px-8 py-3.5 border-2 border-white/40 text-white font-semibold rounded-xl hover:border-white hover:bg-white/10 transition-all"
              >
                Talk to Admissions
              </a>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
