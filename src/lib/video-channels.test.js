import { expect, test } from "bun:test";
import { youtubeChannelTopicSearch, channelsForGrade } from "./video-channels.ts";

test("chapter video searches name the chapter, subject, grade, and selected channel", () => {
  const physicsWallah = channelsForGrade(12, "Physics").find((channel) => channel.name === "Physics Wallah");
  expect(physicsWallah).toBeDefined();
  if (!physicsWallah) return;
  const search = new URL(youtubeChannelTopicSearch(physicsWallah, 12, "Physics", "Current Electricity"));
  expect(search.hostname).toBe("www.youtube.com");
  expect(search.searchParams.get("search_query")).toBe("Physics Wallah Physics class 12 Current Electricity");
});