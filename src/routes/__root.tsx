import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useCallback, useEffect, type ReactNode, useState } from "react";
import { Toaster } from "sonner";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { I18nProvider } from "../lib/i18n";
import { AppIntro } from "@/components/AppIntro";
import { CursorGlow } from "@/components/CursorGlow";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="glass-strong shadow-elevated max-w-md rounded-3xl p-10 text-center">
        <div className="text-gradient-nova text-8xl font-bold">404</div>
        <h2 className="mt-4 text-2xl font-semibold">Lost in the nebula</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page drifted off. Let's get you back on course.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center justify-center rounded-xl bg-gradient-nova px-6 py-3 text-sm font-medium text-nova-foreground glow-nova transition hover:scale-105"
        >
          Go home
        </Link>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="glass-strong shadow-elevated max-w-md rounded-3xl p-8 text-center">
        <h1 className="text-xl font-semibold">This page didn't load</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went sideways. Try again or head home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => { router.invalidate(); reset(); }}
            className="rounded-xl bg-gradient-nova px-5 py-2.5 text-sm font-medium text-nova-foreground"
          >
            Try again
          </button>
          <a href="/" className="rounded-xl border border-border bg-secondary px-5 py-2.5 text-sm font-medium">
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "EduNova AI — The Future of Learning" },
      { name: "description", content: "AI-powered learning platform with personal AI tutor, interactive courses, quizzes, and gamified progress. Learn Python, JS, AI, math and more." },
      { name: "author", content: "EduNova AI" },
      { name: "theme-color", content: "#7C3AED" },
      { property: "og:title", content: "EduNova AI — The Future of Learning" },
      { property: "og:description", content: "Your personal AI tutor, interactive courses, and gamified learning — all in one immersive experience." },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "EduNova AI" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "EduNova AI — The Future of Learning" },
      { name: "twitter:description", content: "Your personal AI tutor, interactive courses, and gamified learning — all in one immersive experience." },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Inter:wght@400;500;600;700&display=swap" },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

const INTRO_SESSION_KEY = "edunova:intro-seen:v1";

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const [showIntro, setShowIntro] = useState(false);

  // The intro is a one-time cinematic overlay that plays once per browser
  // session. It mounts after hydration on top of the already-rendered app so
  // it never delays the initial page load.
  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(INTRO_SESSION_KEY)) return;
    } catch {
      // Storage unavailable — still show the intro for this page load.
    }
    setShowIntro(true);
  }, []);

  const finishIntro = useCallback(() => {
    try {
      window.sessionStorage.setItem(INTRO_SESSION_KEY, "1");
    } catch {
      // Ignore storage failures; the intro simply plays again next load.
    }
    setShowIntro(false);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <CursorGlow />
        <Outlet />
        <Toaster theme="dark" position="top-right" richColors />
        {showIntro && <AppIntro onDone={finishIntro} />}
      </I18nProvider>
    </QueryClientProvider>
  );
}
