import { describe, expect, it } from "vitest";
import { hole, sit } from "../box";

describe("sit", () => {
  it("sets the top, and leaves the height to the bitmap", () => {
    expect(sit(-50, -140, 1280)).toBe("top:-50px;height:auto;left:-140px;width:1280px");
  });

  it("hangs the canvas from its bottom when given a foot, even one of 0", () => {
    expect(sit(-50, -140, 1280, 0)).toBe(
      "top:auto;bottom:0px;height:auto;left:-140px;width:1280px",
    );
  });

  it("adds a clip", () => {
    expect(sit(0, 0, 800, undefined, hole([140, 300, 660, 612], 250))).toBe(
      "top:0px;height:auto;left:0px;width:800px;clip-path:polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,140px 50px,660px 50px,660px 362px,140px 362px,140px 50px)",
    );
  });
});
