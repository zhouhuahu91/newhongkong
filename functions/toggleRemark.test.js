import { describe, it, expect } from "vitest";
import toggleRemark, { hasRemark } from "./toggleRemark";

describe("toggleRemark", () => {
  it("adds to empty remarks without a separator", () => {
    expect(toggleRemark("", "不要汁")).toBe("不要汁");
    expect(toggleRemark(undefined, "不要汁")).toBe("不要汁");
    expect(toggleRemark("  ", "不要汁")).toBe("不要汁");
  });

  it("adds behind typed text", () => {
    expect(toggleRemark("goed bakken", "不要汁")).toBe("goed bakken, 不要汁");
  });

  it("removes the first, middle, last and only entry", () => {
    expect(toggleRemark("a, b, c", "a")).toBe("b, c");
    expect(toggleRemark("a, b, c", "b")).toBe("a, c");
    expect(toggleRemark("a, b, c", "c")).toBe("a, b");
    expect(toggleRemark("a", "a")).toBe("");
  });

  it("recognises Chinese commas and new lines as separators", () => {
    expect(toggleRemark("少盐，不要汁", "不要汁")).toBe("少盐");
    expect(toggleRemark("少盐\n不要汁", "不要汁")).toBe("少盐");
  });

  it("only matches whole entries", () => {
    expect(hasRemark("不要汁", "不要")).toBe(false);
    expect(toggleRemark("不要汁", "不要")).toBe("不要汁, 不要");
    expect(toggleRemark("不要汁, 不要", "不要")).toBe("不要汁");
  });

  it("handles special characters in the value", () => {
    expect(hasRemark("abc", "a.c")).toBe(false);
    expect(toggleRemark("x, 辣 (++)", "辣 (++)")).toBe("x");
  });
});
