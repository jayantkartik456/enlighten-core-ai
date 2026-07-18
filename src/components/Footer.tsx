import { Link } from "@tanstack/react-router";
import { LogoMark } from "./LogoMark";
import { Github, Twitter } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-32 border-t border-border/60 bg-background/50 backdrop-blur">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 md:grid-cols-4">
        <div className="space-y-3">
          <LogoMark />
          <p className="text-sm text-muted-foreground">
            The future of learning — powered by AI, designed for humans.
          </p>
        </div>
        <div>
          <div className="mb-3 text-sm font-semibold">Learn</div>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li><Link to="/courses" className="hover:text-foreground">All courses</Link></li>
            <li><Link to="/ai-tutor" className="hover:text-foreground">AI Tutor</Link></li>
            <li><Link to="/dashboard" className="hover:text-foreground">Dashboard</Link></li>
          </ul>
        </div>
        <div>
          <div className="mb-3 text-sm font-semibold">Company</div>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li><a href="#about" className="hover:text-foreground">About</a></li>
            <li><a href="#pricing" className="hover:text-foreground">Pricing</a></li>
            <li><a href="#contact" className="hover:text-foreground">Contact</a></li>
          </ul>
        </div>
        <div>
          <div className="mb-3 text-sm font-semibold">Follow</div>
          <div className="flex gap-3">
            <a href="#" className="rounded-lg border border-border p-2 hover:bg-secondary" aria-label="Twitter"><Twitter className="h-4 w-4" /></a>
            <a href="#" className="rounded-lg border border-border p-2 hover:bg-secondary" aria-label="GitHub"><Github className="h-4 w-4" /></a>
          </div>
        </div>
      </div>
      <div className="border-t border-border/60 px-6 py-6 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} EduNova AI. All rights reserved.
      </div>
    </footer>
  );
}
