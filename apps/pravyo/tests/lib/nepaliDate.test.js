import {
  normalizeCalendar,
  formatAdDate,
  formatBsDate,
  formatBsNumeric,
  formatDate,
  formatDateTime,
  formatMonthYear,
  formatRelativeDay,
  formatTime,
  formatWeekday,
  dateTileParts,
  toNepaliDigits,
  bsMonthLayout,
  academicYearInCalendar,
} from "@/lib/shared/nepaliDate";

describe("academicYearInCalendar", () => {
  it("shows the viewer's calendar whatever the year was saved in", () => {
    expect(academicYearInCalendar(2026, "BS", "ne")).toBe("२०८३");
    expect(academicYearInCalendar(2026, "AD")).toBe("2026");
    expect(academicYearInCalendar(2083, "BS", "ne")).toBe("२०८३");
    expect(academicYearInCalendar(2083, "AD")).toBe("2026");
    expect(academicYearInCalendar(null, "AD")).toBe("");
  });
});

describe("normalizeCalendar", () => {
  it("accepts AD, defaults everything else to BS", () => {
    expect(normalizeCalendar("AD")).toBe("AD");
    expect(normalizeCalendar("ad")).toBe("AD");
    expect(normalizeCalendar("BS")).toBe("BS");
    expect(normalizeCalendar("")).toBe("BS");
    expect(normalizeCalendar(undefined)).toBe("BS");
  });
});

describe("formatBsDate (exact conversion, fully Nepali)", () => {
  it("converts known dates to Nepali BS", () => {
    // 2026-06-24 AD = Asar 10, 2083 BS
    expect(formatBsDate(new Date(2026, 5, 24), { lang: "ne" })).toBe("असार १०, २०८३");
    // Nepali New Year: 2023-04-14 AD = Baisakh 1, 2080 BS
    expect(formatBsDate(new Date(2023, 3, 14), { lang: "ne" })).toBe("बैशाख १, २०८०");
    expect(formatBsDate(new Date(2026, 5, 24), { withYear: false, lang: "ne" })).toBe("असार १०");
  });

  it("uses the everyday month names, not the formal ones", () => {
    // Shrawan, Bhadra and Falgun as Nepali calendars write them.
    expect(formatBsDate(new Date(2026, 6, 20), { lang: "ne" })).toMatch(/^साउन /);
    expect(formatBsDate(new Date(2026, 7, 20), { lang: "ne" })).toMatch(/^भदौ /);
    expect(formatBsDate(new Date(2027, 1, 20), { lang: "ne" })).toMatch(/^फागुन /);
  });

  it("returns empty for falsy/invalid input", () => {
    expect(formatBsDate(null)).toBe("");
    expect(formatBsDate("not-a-date")).toBe("");
  });
});

describe("formatDate (calendar switch)", () => {
  const date = new Date(2026, 5, 24);

  it("renders AD when calendar is AD/default", () => {
    expect(formatDate(date, "AD")).toBe("Jun 24, 2026");
    expect(formatDate(date)).toBe("Jun 24, 2026");
  });

  it("renders Nepali BS when calendar is BS", () => {
    expect(formatDate(date, "BS", { lang: "ne" })).toBe("असार १०, २०८३");
  });

  it("keeps the numeric BS date in ASCII digits for typing and printing", () => {
    expect(formatBsNumeric(date)).toBe("2083/03/10");
  });
});

describe("formatAdDate / formatMonthYear / formatDateTime / formatWeekday", () => {
  it("formats AD short date", () => {
    expect(formatAdDate(new Date(2026, 5, 24))).toBe("Jun 24, 2026");
  });

  it("formats month + year per calendar", () => {
    expect(formatMonthYear(new Date(2026, 5, 24), "AD")).toBe("June 2026");
    expect(formatMonthYear(new Date(2026, 5, 24), "BS", "ne")).toBe("असार २०८३");
  });

  it("says the time in Nepali for BS", () => {
    expect(formatDateTime(new Date(2026, 5, 24, 14, 5), "BS", "ne")).toBe("असार १०, २०८३, दिउँसो २:०५");
    expect(formatDateTime(new Date(2026, 5, 24, 8, 30), "BS", "ne")).toBe("असार १०, २०८३, बिहान ८:३०");
  });

  it("says the time alone in the chosen calendar", () => {
    expect(formatTime(new Date(2026, 5, 24, 14, 5), "BS", "ne")).toBe("दिउँसो २:०५");
    expect(formatTime(new Date(2026, 5, 24, 14, 5), "AD")).toBe("02:05 PM");
    expect(formatTime(null, "AD")).toBe("");
  });

  it("names the weekday in the chosen calendar", () => {
    // 2026-11-06 is a Friday.
    expect(formatWeekday(new Date(2026, 10, 6), "BS", "ne")).toBe("शुक्रबार");
    expect(formatWeekday(new Date(2026, 10, 6), "AD")).toBe("Friday");
  });
});

describe("dateTileParts / formatRelativeDay / digits / month layout", () => {
  it("gives the pieces of a highlighted date tile", () => {
    expect(dateTileParts(new Date(2026, 10, 6, 12), "BS", "ne")).toEqual({
      day: "२०", month: "कात्तिक", year: "२०८३", weekday: "शुक्रबार",
    });
    expect(dateTileParts(new Date(2026, 10, 6, 12), "AD")).toEqual({
      day: "6", month: "Nov", year: "2026", weekday: "Friday",
    });
  });

  it("words near days in Nepali for a reader of Nepali", () => {
    const now = new Date(2026, 10, 6, 15);
    expect(formatRelativeDay(new Date(2026, 10, 6, 9), "BS", now, "ne")).toBe("आज");
    expect(formatRelativeDay(new Date(2026, 10, 5, 9), "BS", now, "ne")).toBe("हिजो");
    expect(formatRelativeDay(new Date(2026, 10, 3, 9), "BS", now, "ne")).toBe("३ दिन अघि");
    expect(formatRelativeDay(new Date(2026, 10, 3, 9), "AD", now)).toBe("3 days ago");
    expect(formatRelativeDay(new Date(2026, 9, 1, 9), "BS", now, "ne")).toBe(formatBsDate(new Date(2026, 9, 1, 9), { lang: "ne" }));
  });

  it("writes Devanagari digits", () => {
    expect(toNepaliDigits(2083)).toBe("२०८३");
    expect(toNepaliDigits("10:05")).toBe("१०:०५");
  });

  it("lays out a BS month with Nepali and English names", () => {
    const kartik = bsMonthLayout(2083, 6);
    expect(kartik.nameNe).toBe("कात्तिक");
    expect(kartik.name).toBe("Kartik");
    expect(kartik.days).toBeGreaterThanOrEqual(29);
    expect(kartik.days).toBeLessThanOrEqual(32);
  });
});

describe("BS in English", () => {
  const afternoon = new Date(2026, 11, 25, 14, 5);

  it("keeps the Nepali calendar and writes it in English", () => {
    expect(formatDate(afternoon, "BS")).toBe("Poush 10, 2083");
    expect(formatDate(afternoon, "BS", { withYear: false })).toBe("Poush 10");
    expect(formatDateTime(afternoon, "BS")).toBe("Poush 10, 2083, 02:05 PM");
    expect(formatMonthYear(afternoon, "BS")).toBe("Poush 2083");
    expect(formatWeekday(afternoon, "BS")).toBe("Friday");
    expect(dateTileParts(afternoon, "BS")).toEqual({ day: "10", month: "Poush", year: "2083", weekday: "Friday" });
    expect(academicYearInCalendar(2026, "BS")).toBe("2083");
  });

  it("says near days in English", () => {
    expect(formatRelativeDay(afternoon, "BS", afternoon)).toBe("Today");
    expect(formatRelativeDay(new Date(2026, 11, 22), "BS", afternoon)).toBe("3 days ago");
  });
});
