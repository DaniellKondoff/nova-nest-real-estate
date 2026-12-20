// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cn, formatTimeAgo, getInquiryTypeName, getStatusBadgeClasses } from "../utils";

describe("cn", () => {
  it("joins class names and skips falsy ones", () => {
    expect(cn("flex", false, undefined, null, "", ["gap-2", { hidden: false, "items-center": true }])).toBe(
      "flex gap-2 items-center"
    );
  });

  it("lets a later class replace an earlier one of the same kind", () => {
    expect(cn("px-2 py-1", "px-4")).toBe("py-1 px-4");
  });

  it.each(["text-display", "text-h2", "text-h3"])("treats %s as a font size, not as a color", (size) => {
    expect(cn("text-sm", size, "text-primary")).toBe(`${size} text-primary`);
  });

  it("lets rounded-card replace another radius", () => {
    expect(cn("rounded-lg", "rounded-card")).toBe("rounded-card");
  });

  it.each(["shadow-subtle", "shadow-soft", "shadow-lift", "shadow-card", "shadow-gold"])(
    "lets %s replace another shadow",
    (shadow) => {
      expect(cn("shadow-lg", shadow)).toBe(shadow);
    }
  );
});

describe("formatTimeAgo", () => {
  const SECOND = 1000;
  const MINUTE = 60 * SECOND;
  const HOUR = 60 * MINUTE;
  const DAY = 24 * HOUR;
  // Local noon in winter: the calendar dates below are the same in every time zone.
  const NOW = new Date(2026, 0, 15, 12, 0, 0);

  const ago = (ms: number) => new Date(NOW.getTime() - ms);

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ["right now", 0, "току-що"],
    ["59 seconds ago", 59 * SECOND, "току-що"],
    ["1 minute ago", MINUTE, "преди 1 минута"],
    ["almost 2 minutes ago", 2 * MINUTE - SECOND, "преди 1 минута"],
    ["2 minutes ago", 2 * MINUTE, "преди 2 минути"],
    ["59 minutes ago", 59 * MINUTE, "преди 59 минути"],
    ["1 hour ago", HOUR, "преди 1 час"],
    ["2 hours ago", 2 * HOUR, "преди 2 часа"],
    ["almost a day ago", DAY - SECOND, "преди 23 часа"],
    ["1 day ago", DAY, "преди 1 ден"],
    ["2 days ago", 2 * DAY, "преди 2 дни"],
    ["almost a week ago", 7 * DAY - SECOND, "преди 6 дни"],
  ])("describes a moment %s", (_label, ms, text) => {
    expect(formatTimeAgo(ago(ms))).toBe(text);
  });

  it("accepts an ISO string", () => {
    expect(formatTimeAgo(ago(3 * HOUR).toISOString())).toBe("преди 3 часа");
  });

  it("calls a moment in the future just now", () => {
    expect(formatTimeAgo(ago(-2 * DAY))).toBe("току-що");
  });

  it("shows the Bulgarian date, with two-digit day and month, from 7 days on", () => {
    expect(formatTimeAgo(ago(7 * DAY))).toMatch(/^08\.01\.2026\s*г\.$/);
  });
});

describe("getStatusBadgeClasses", () => {
  it.each([
    ["new", "bg-blue-100 text-blue-800"],
    ["in_progress", "bg-yellow-100 text-yellow-800"],
    ["responded", "bg-green-100 text-green-800"],
    ["closed", "bg-gray-100 text-gray-800"],
    ["something else", "bg-gray-100 text-gray-800"],
  ])("colors the status '%s'", (status, classes) => {
    expect(getStatusBadgeClasses(status)).toBe(classes);
  });
});

describe("getInquiryTypeName", () => {
  it.each([
    ["general", "Общо запитване"],
    ["property_interest", "Интерес към имот"],
    ["viewing_request", "Заявка за оглед"],
    ["valuation", "Оценка на имот"],
    ["selling", "Продажба"],
    ["renting", "Наем"],
  ])("names the type '%s' in Bulgarian", (type, name) => {
    expect(getInquiryTypeName(type)).toBe(name);
  });

  it("shows an unknown type as it is", () => {
    expect(getInquiryTypeName("other")).toBe("other");
  });
});
