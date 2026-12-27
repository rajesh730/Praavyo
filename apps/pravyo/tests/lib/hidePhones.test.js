import { PHONE_HIDDEN, forReaders, hidePhones } from "@/lib/writing/hidePhones";

it.each(["9841234567", "984-1234567", "984 123 4567", "+977 9841234567", "+977-984-1234567", "९८४१२३४५६७", "01-4567890", "025 520000"])("hides %s", (number) => {
  expect(hidePhones(`Call me: ${number}.`)).toBe(`Call me: ${PHONE_HIDDEN}.`);
});

it.each(["In 2083 my school won 98 medals.", "Everest is 8848.86 m high.", "Nepal has 30,000,000 people.", "1, 2, 3 and 97, 98, 99", "98412345678901", "2026-12-27", "वि.सं. २०८३"])("leaves %s", (text) => {
  expect(hidePhones(text)).toBe(text);
});

it("covers the title, the words and the tags, and keeps the rest", () => {
  expect(forReaders({ id: "w1", title: "Me 9841234567", content: "Hi", tags: ["home", "9841234567"] })).toEqual({ id: "w1", title: `Me ${PHONE_HIDDEN}`, content: "Hi", tags: ["home"] });
  expect(forReaders({})).toMatchObject({ title: "", content: "", tags: [] });
});
