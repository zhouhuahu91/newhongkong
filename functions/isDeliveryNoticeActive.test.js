import { describe, expect, it } from "vitest";
import isDeliveryNoticeActive from "./isDeliveryNoticeActive";

describe("isDeliveryNoticeActive", () => {
  it("shows the notice through 31 January 2027", () => {
    expect(isDeliveryNoticeActive("31-12-2026")).toBe(true);
    expect(isDeliveryNoticeActive("01-01-2027")).toBe(true);
    expect(isDeliveryNoticeActive("31-01-2027")).toBe(true);
  });

  it("hides the notice from 1 February 2027", () => {
    expect(isDeliveryNoticeActive("01-02-2027")).toBe(false);
    expect(isDeliveryNoticeActive("01-01-2028")).toBe(false);
  });
});
