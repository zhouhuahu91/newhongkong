import { describe, it, expect } from "vitest";
import translateRemark, { suggestedFirst } from "./translateRemark";

describe("translateRemark", () => {
  const original = "Zonder saus, weinig zout";

  it("replaces the customer's text on the first press", () => {
    expect(translateRemark(original, original, "不要汁")).toBe("不要汁");
  });

  it("adds and removes further translations", () => {
    expect(translateRemark("不要汁", original, "少盐")).toBe("不要汁, 少盐");
    expect(translateRemark("不要汁, 少盐", original, "不要汁")).toBe("少盐");
  });

  it("restores the customer's text when the last translation is removed", () => {
    expect(translateRemark("不要汁", original, "不要汁")).toBe(original);
  });

  it("keeps Chinese and hand-edited text", () => {
    expect(translateRemark("少盐", "少盐", "不要汁")).toBe("少盐, 不要汁");
    expect(translateRemark("少盐", "少盐", "少盐")).toBe("");
    expect(translateRemark("extra rijst", original, "不要汁")).toBe(
      "extra rijst, 不要汁"
    );
  });

  it("handles missing remarks", () => {
    expect(translateRemark(undefined, undefined, "不要汁")).toBe("不要汁");
    expect(translateRemark("不要汁", undefined, "不要汁")).toBe("");
  });
});

describe("suggestedFirst", () => {
  const list = ["niet pittig", "zonder saus", "weinig zout"].map((key) => ({
    key,
    value: key,
  }));
  const keys = (text) => suggestedFirst(list, text).map(({ key }) => key);

  it("puts mentioned keys first and keeps the order otherwise", () => {
    expect(keys("Weinig zout en ZONDER saus")).toEqual([
      "zonder saus",
      "weinig zout",
      "niet pittig",
    ]);
    expect(keys(undefined)).toEqual(list.map(({ key }) => key));
  });
});
