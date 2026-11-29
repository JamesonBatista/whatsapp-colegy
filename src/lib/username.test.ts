import { describe, expect, it } from "vitest";
import { authErrorMessage, usernameToEmail, validateDisplayName, validatePassword, validateUsername } from "./username";

describe("validateUsername", () => {
  it("accepts valid names", () => {
    expect(validateUsername("sophia")).toBeNull();
    expect(validateUsername("  Ana.Clara_01 ")).toBeNull();
  });

  it("rejects invalid names", () => {
    expect(validateUsername("ab")).not.toBeNull();
    expect(validateUsername("a".repeat(21))).not.toBeNull();
    expect(validateUsername("com espaco")).not.toBeNull();
    expect(validateUsername(".inicio")).not.toBeNull();
    expect(validateUsername("fim.")).not.toBeNull();
    expect(validateUsername("dois..pontos")).not.toBeNull();
    expect(validateUsername("acentuação")).not.toBeNull();
  });
});

describe("other validators", () => {
  it("validates passwords", () => {
    expect(validatePassword("12345")).not.toBeNull();
    expect(validatePassword("123456")).toBeNull();
  });

  it("validates display names", () => {
    expect(validateDisplayName("  ")).not.toBeNull();
    expect(validateDisplayName("Sophia")).toBeNull();
    expect(validateDisplayName("x".repeat(41))).not.toBeNull();
  });

  it("maps usernames to internal emails", () => {
    expect(usernameToEmail("  Sophia ")).toBe("sophia@colegy.app");
  });

  it("translates auth errors", () => {
    expect(authErrorMessage("auth/email-already-in-use")).toMatch(/já existe/);
    expect(authErrorMessage("auth/invalid-credential")).toMatch(/incorretos/);
    expect(authErrorMessage(undefined)).toMatch(/Algo deu errado/);
  });
});
