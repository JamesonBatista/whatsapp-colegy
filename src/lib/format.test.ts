import { describe, expect, it } from "vitest";
import {
  avatarColor,
  directChatId,
  formatDayLabel,
  formatDuration,
  formatLastSeen,
  formatListTime,
  initials,
  isOnline,
  messagePreview,
  otherMemberOfDirect,
} from "./format";

const now = new Date(2026, 10, 29, 15, 30, 0);

describe("directChatId", () => {
  it("is independent of argument order", () => {
    expect(directChatId("b", "a")).toBe("a_b");
    expect(directChatId("a", "b")).toBe("a_b");
  });

  it("finds the other member", () => {
    expect(otherMemberOfDirect("a_b", "a")).toBe("b");
    expect(otherMemberOfDirect("a_b", "b")).toBe("a");
    expect(otherMemberOfDirect("a_b", "c")).toBeNull();
    expect(otherMemberOfDirect("abc", "a")).toBeNull();
  });
});

describe("date formatting", () => {
  it("labels days", () => {
    expect(formatDayLabel(new Date(2026, 10, 29, 8, 0), now)).toBe("Hoje");
    expect(formatDayLabel(new Date(2026, 10, 28, 23, 59), now)).toBe("Ontem");
    expect(formatDayLabel(new Date(2026, 10, 26, 10, 0), now)).toBe("quinta-feira");
    expect(formatDayLabel(new Date(2026, 9, 1, 10, 0), now)).toBe("01/10/2026");
  });

  it("formats list times", () => {
    expect(formatListTime(new Date(2026, 10, 29, 9, 5), now)).toBe("09:05");
    expect(formatListTime(new Date(2026, 10, 28, 9, 5), now)).toBe("Ontem");
    expect(formatListTime(new Date(2026, 9, 1, 9, 5), now)).toBe("01/10/26");
  });

  it("formats last seen", () => {
    expect(formatLastSeen(new Date(now.getTime() - 30_000), now)).toBe("online");
    expect(formatLastSeen(new Date(2026, 10, 29, 10, 0), now)).toBe("visto por último hoje às 10:00");
    expect(formatLastSeen(new Date(2026, 10, 28, 22, 15), now)).toBe("visto por último ontem às 22:15");
    expect(formatLastSeen(null, now)).toBe("");
  });

  it("detects online", () => {
    expect(isOnline(new Date(now.getTime() - 99_000), now)).toBe(true);
    expect(isOnline(new Date(now.getTime() - 101_000), now)).toBe(false);
    expect(isOnline(null, now)).toBe(false);
  });
});

describe("misc helpers", () => {
  it("formats durations", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(65)).toBe("1:05");
    expect(formatDuration(3599)).toBe("59:59");
  });

  it("builds initials", () => {
    expect(initials("Sophia")).toBe("S");
    expect(initials("Ana Clara Souza")).toBe("AS");
    expect(initials("   ")).toBe("?");
  });

  it("gives a stable avatar color", () => {
    expect(avatarColor("abc")).toBe(avatarColor("abc"));
  });

  it("builds previews", () => {
    expect(messagePreview("text", "oi")).toBe("oi");
    expect(messagePreview("image", "")).toBe("Foto");
    expect(messagePreview("image", "olha")).toBe("Foto: olha");
    expect(messagePreview("audio", "")).toBe("Mensagem de voz");
    expect(messagePreview("sticker", "😀")).toBe("Figurinha");
  });
});
