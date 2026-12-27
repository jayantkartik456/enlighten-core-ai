import { createFileRoute } from "@tanstack/react-router";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { requireUser } from "@/lib/ai.server";

/**
 * Course discussion board API.
 *
 * Posts are stored in a small JSON file on the app server (or the path in
 * COURSE_DISCUSSION_FILE) so learners on this deployment can ask questions,
 * reply, and like each other's posts without needing a schema migration.
 * If the runtime has no writable filesystem (e.g. edge preview), it falls
 * back to an in-memory store for the life of the worker.
 */

type DiscussionPost = {
  id: string;
  courseId: string;
  authorId: string;
  authorName: string;
  body: string;
  parentId: string | null;
  createdAt: string;
  likes: string[];
};

let memoryPosts: DiscussionPost[] = [];
let useMemory = false;
let writeChain: Promise<void> = Promise.resolve();

function dataFile(): string {
  return process.env.COURSE_DISCUSSION_FILE || path.join(process.cwd(), ".data", "course-discussions.json");
}

async function loadPosts(): Promise<DiscussionPost[]> {
  if (useMemory) return memoryPosts;
  try {
    const raw = await fs.readFile(dataFile(), "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (p): p is DiscussionPost =>
        !!p &&
        typeof p === "object" &&
        typeof (p as DiscussionPost).id === "string" &&
        typeof (p as DiscussionPost).courseId === "string" &&
        typeof (p as DiscussionPost).body === "string",
    );
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "ENOENT") return [];
    // Unreadable or non-writable environment: keep working in memory.
    if (code === "EACCES" || code === "EPERM" || code === "EROFS") {
      useMemory = true;
      return memoryPosts;
    }
    return [];
  }
}

async function savePosts(posts: DiscussionPost[]): Promise<void> {
  if (useMemory) {
    memoryPosts = posts;
    return;
  }
  writeChain = writeChain.then(async () => {
    try {
      const file = dataFile();
      await fs.mkdir(path.dirname(file), { recursive: true });
      const tmp = `${file}.${process.pid}.tmp`;
      await fs.writeFile(tmp, JSON.stringify(posts, null, 2), "utf8");
      await fs.rename(tmp, file);
    } catch {
      useMemory = true;
      memoryPosts = posts;
    }
  });
  await writeChain;
}

async function authorName(userId: string): Promise<string> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("profiles")
      .select("display_name")
      .eq("id", userId)
      .maybeSingle();
    const name = (data as { display_name?: string | null } | null)?.display_name;
    return (name && name.trim()) || "Learner";
  } catch {
    return "Learner";
  }
}

function cleanPost(p: DiscussionPost): DiscussionPost {
  return {
    ...p,
    body: String(p.body ?? "").slice(0, 2000),
    authorName: String(p.authorName ?? "Learner").slice(0, 80),
    likes: Array.isArray(p.likes) ? p.likes.filter((l) => typeof l === "string") : [],
  };
}

const JSON_HEADERS = { "Content-Type": "application/json", "Cache-Control": "no-store" };

export const Route = createFileRoute("/api/course-discussion")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const userId = await requireUser(request);
        if (!userId) return new Response("Unauthorized", { status: 401 });
        const url = new URL(request.url);
        const courseId = url.searchParams.get("courseId") || "";
        if (!courseId) return new Response("Missing courseId", { status: 400 });
        const posts = (await loadPosts())
          .filter((p) => p.courseId === courseId)
          .map(cleanPost)
          .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
        return new Response(JSON.stringify({ posts }), { headers: JSON_HEADERS });
      },

      POST: async ({ request }) => {
        const userId = await requireUser(request);
        if (!userId) return new Response("Unauthorized", { status: 401 });
        const body = (await request.json().catch(() => ({}))) as {
          courseId?: string;
          body?: string;
          parentId?: string | null;
        };
        const courseId = String(body.courseId || "").trim().slice(0, 80);
        const text = String(body.body || "").trim().slice(0, 2000);
        const parentId = body.parentId ? String(body.parentId).slice(0, 80) : null;
        if (!courseId) return new Response("Missing courseId", { status: 400 });
        if (!text) return new Response("Write something before posting.", { status: 400 });

        const posts = await loadPosts();
        if (parentId) {
          const parent = posts.find((p) => p.id === parentId && p.courseId === courseId);
          if (!parent) return new Response("The post you are replying to no longer exists.", { status: 404 });
        }
        const post: DiscussionPost = {
          id: randomUUID(),
          courseId,
          authorId: userId,
          authorName: await authorName(userId),
          body: text,
          parentId,
          createdAt: new Date().toISOString(),
          likes: [],
        };
        posts.push(post);
        await savePosts(posts);
        return new Response(JSON.stringify({ post: cleanPost(post) }), { headers: JSON_HEADERS });
      },

      PATCH: async ({ request }) => {
        const userId = await requireUser(request);
        if (!userId) return new Response("Unauthorized", { status: 401 });
        const body = (await request.json().catch(() => ({}))) as { id?: string; action?: string };
        const id = String(body.id || "");
        if (!id || body.action !== "like") return new Response("Unsupported action", { status: 400 });
        const posts = await loadPosts();
        const post = posts.find((p) => p.id === id);
        if (!post) return new Response("Post not found", { status: 404 });
        const likes = new Set(post.likes ?? []);
        if (likes.has(userId)) likes.delete(userId);
        else likes.add(userId);
        post.likes = [...likes];
        await savePosts(posts);
        return new Response(JSON.stringify({ post: cleanPost(post) }), { headers: JSON_HEADERS });
      },

      DELETE: async ({ request }) => {
        const userId = await requireUser(request);
        if (!userId) return new Response("Unauthorized", { status: 401 });
        const id = new URL(request.url).searchParams.get("id") || "";
        if (!id) return new Response("Missing id", { status: 400 });
        const posts = await loadPosts();
        const target = posts.find((p) => p.id === id);
        if (!target) return new Response("Post not found", { status: 404 });
        if (target.authorId !== userId) return new Response("You can only delete your own posts.", { status: 403 });
        const remaining = posts.filter((p) => p.id !== id && p.parentId !== id);
        await savePosts(remaining);
        return new Response(JSON.stringify({ ok: true, removed: posts.length - remaining.length }), {
          headers: JSON_HEADERS,
        });
      },
    },
  },
});
