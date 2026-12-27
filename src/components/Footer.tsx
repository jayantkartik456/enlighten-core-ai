import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { LogoMark } from "./LogoMark";

const linkClass =
  "inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors duration-200 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md";

export function Footer() {
  return (
    <footer id="contact" className="relative mt-2 border-t border-border/70 bg-card/60 backdrop-blur">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-6 lg:py-16">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div className="max-w-sm">
            <LogoMark size={36} />
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              The future of learning — powered by AI, designed for humans. Courses, an always-on
              tutor and study tools in one calm workspace.
            </p>
            <Link
              to="/auth"
              className="group mt-5 inline-flex items-center gap-1.5 rounded-xl bg-gradient-nova px-4 py-2.5 text-sm font-semibold text-nova-foreground shadow-glow transition-transform duration-300 hover:scale-[1.03] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              Start learning free
              <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          </div>

          <nav aria-label="Learn">
            <div className="mb-4 text-xs font-semibold uppercase tracking-[0.16em] text-foreground">
              Learn
            </div>
            <ul className="space-y-3">
              <li><Link to="/courses" className={linkClass}>All courses</Link></li>
              <li><Link to="/ai-tutor" className={linkClass}>AI Tutor</Link></li>
              <li><Link to="/ebook-reader" className={linkClass}>E-Book Reader</Link></li>
              <li><Link to="/leaderboard" className={linkClass}>Leaderboard</Link></li>
            </ul>
          </nav>

          <nav aria-label="Workspace">
            <div className="mb-4 text-xs font-semibold uppercase tracking-[0.16em] text-foreground">
              Workspace
            </div>
            <ul className="space-y-3">
              <li><Link to="/dashboard" className={linkClass}>Dashboard</Link></li>
              <li><Link to="/flashcards" className={linkClass}>Flashcards</Link></li>
              <li><Link to="/notebook" className={linkClass}>Notebook</Link></li>
              <li><Link to="/planner" className={linkClass}>Study Planner</Link></li>
              <li><Link to="/rewards" className={linkClass}>Rewards shop</Link></li>
            </ul>
          </nav>

          <nav aria-label="Explore">
            <div className="mb-4 text-xs font-semibold uppercase tracking-[0.16em] text-foreground">
              Explore
            </div>
            <ul className="space-y-3">
              <li>
                <a href="#about" className={linkClass}>
                  Why EduNova
                </a>
              </li>
              <li>
                <a href="#pricing" className={linkClass}>
                  Get started
                </a>
              </li>
              <li><Link to="/library" className={linkClass}>Library</Link></li>
              <li><Link to="/whiteboard" className={linkClass}>Whiteboard</Link></li>
            </ul>
          </nav>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-border/70 pt-6 text-xs text-muted-foreground sm:flex-row">
          <span>© {new Date().getFullYear()} EduNova AI. All rights reserved.</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
            </span>
            Built for curious minds everywhere
          </span>
        </div>
      </div>
    </footer>
  );
}
