import { describe, expect, it } from "vitest";
import { audioExtension, fitWithin } from "./media";

describe("fitWithin", () => {
  it("keeps small images unchanged", () => {
    expect(fitWithin(800, 600, 1280)).toEqual({ width: 800, height: 600 });
  });

  it("scales large landscape images", () => {
    expect(fitWithin(4000, 3000, 1280)).toEqual({ width: 1280, height: 960 });
  });

  it("scales large portrait images", () => {
    expect(fitWithin(3000, 4000, 1280)).toEqual({ width: 960, height: 1280 });
  });
});

describe("audioExtension", () => {
  it("maps mime types", () => {
    expect(audioExtension("audio/webm;codecs=opus")).toBe("webm");
    expect(audioExtension("audio/mp4")).toBe("m4a");
    expect(audioExtension("audio/ogg;codecs=opus")).toBe("ogg");
  });
});
