import { describe, expect, it } from "vitest";
import { MAX_MEDIA_CHARS, fitWithin } from "./media";

describe("fitWithin", () => {
  it("keeps small images unchanged", () => {
    expect(fitWithin(800, 600, 1024)).toEqual({ width: 800, height: 600 });
  });

  it("scales large landscape images", () => {
    expect(fitWithin(4000, 3000, 1024)).toEqual({ width: 1024, height: 768 });
  });

  it("scales large portrait images", () => {
    expect(fitWithin(3000, 4000, 1024)).toEqual({ width: 768, height: 1024 });
  });
});

describe("media limits", () => {
  it("stays under the Firestore 1 MiB document limit with room for other fields", () => {
    expect(MAX_MEDIA_CHARS).toBeLessThan(1024 * 1024 - 10_000);
  });
});
