import { describe, expect, test } from "vitest";
import { readCsv, writeCsv } from "@/lib/csv";
import { afterSignIn, carry } from "@/modules/accounts/join";
import { readBag, writeBag } from "@/modules/orders/bag-link";
import { nextStep, type Status } from "@/modules/orders/workflow";
import { readPeriod } from "@/modules/stores/figures";
import { can, roles, type Permission } from "@/modules/stores/permissions";
import { readProductForm } from "@/modules/stores/products";

// The table agreed in the blueprint. Columns: owner, administrator, sales, inventory, orders.
test.each<[Permission, string]>([
  ["bank.edit", "Y----"], ["store.close", "Y----"], ["team.edit", "YY---"], ["store.edit", "YY---"], ["store.publish", "YY---"], ["discounts.edit", "YYY--"],
  ["products.edit", "YY-Y-"], ["orders.edit", "YYY-Y"], ["refunds.make", "YY---"], ["customers.view", "YYY--"], ["orders.contacts", "YYY-Y"], ["store.view", "YYYYY"],
])("%s is allowed for the right people", (permission, expected) => {
  expect(roles.map((r) => (can(r, permission) ? "Y" : "-")).join("")).toBe(expected);
});

test("an order takes the agreed path", () => {
  const path = (pickup: boolean) => { const seen: Status[] = ["new"]; for (let to = nextStep({ status: "new", pickup }); to; to = nextStep({ status: to, pickup })) seen.push(to); return seen; };
  expect(path(false)).toEqual(["new", "accepted", "preparing", "ready", "sent", "completed"]);
  expect(path(true)).toEqual(["new", "accepted", "preparing", "ready", "completed"]);
  for (const status of ["waiting", "completed", "cancelled", "expired"] as const) expect(nextStep({ status, pickup: true })).toBeNull();
});

describe("spreadsheets", () => {
  test("read quotes, line breaks and semicolons", () => {
    expect(readCsv('\uFEFFName,Note\r\n"A ""big"" bag","two\nlines"\r\n\r\n')).toEqual([["Name", "Note"], ['A "big" bag', "two\nlines"]]);
    expect(readCsv("a;b\n1,5;2")).toEqual([["a", "b"], ["1,5", "2"]]);
  });
  test("a customer's name cannot become a formula", () => {
    expect(writeCsv([["=HYPERLINK(1)", "+234", -5, 'a,"b"']])).toBe('\uFEFF\'=HYPERLINK(1),\'+234,-5,"a,""b"""\r\n');
  });
});

test("dates follow the shop's own day, and nonsense falls back", () => {
  const now = new Date("2026-03-10T23:30:00Z");
  expect(readPeriod({ days: "today" }, "Africa/Lagos", now)).toMatchObject({ from: "2026-03-11", to: "2026-03-11" });
  expect(readPeriod({ days: "7" }, "Africa/Lagos", now)).toMatchObject({ from: "2026-03-05", to: "2026-03-11" });
  for (const bad of [{ from: "2026-02-30", to: "2026-03-01" }, { from: "2026-03-02", to: "2026-03-01" }, { from: "2020-01-01", to: "2026-01-01" }])
    expect(readPeriod({ days: "custom", ...bad }, "Africa/Lagos", now).key).toBe("30");
});

test("after signing in, a link leads only to an invitation, a new shop or a checkout", () => {
  const bag = writeBag([[crypto.randomUUID(), 2], [`${crypto.randomUUID()}.${crypto.randomUUID()}`, 1]]);
  expect(afterSignIn({ join: "a".repeat(32) })).toBe(`/join/${"a".repeat(32)}`);
  for (const good of ["/new", `/buy/ada-fabrics?bag=${bag}`]) {
    expect(afterSignIn({ next: good })).toBe(good);
    // It survives the trip from the sign-in page to the sign-up page.
    expect(afterSignIn(Object.fromEntries(new URLSearchParams(carry(good).slice(1))))).toBe(good);
  }
  for (const bad of ["//evil.example", "https://evil.example", "../x", "", undefined, ["a"], "/new?x=1", "/stores/1", `/buy/ada?bag=${bag}&next=//evil.example`, `/buy/../stores?bag=${bag}`, `/buy//evil.example?bag=${bag}`, "/buy/ada?bag=", `/buy/ada?bag=${bag}\n`])
    expect([afterSignIn({ join: bad }), afterSignIn({ next: bad })], String(bad)).toEqual([null, null]);
});

test("a bag in a link is read back exactly, or not at all", () => {
  const [a, b] = [crypto.randomUUID(), crypto.randomUUID()];
  expect(readBag(writeBag([[a, 3], [`${a}.${b}`, 99]]))).toEqual({ [a]: 3, [`${a}.${b}`]: 99 });
  for (const bad of [undefined, "", a, `${a}~0`, `${a}~100`, `${a}~1,`, `x~1`, `${a}~1;drop`, Array(51).fill(`${a}~1`).join(",")]) expect(readBag(bad)).toBeNull();
});

describe("the product form", () => {
  const base = { name: "Shirt", price: "4,500" };
  const sizes = (rows: object[], options = ["Size"]) => readProductForm({ ...base, variants: JSON.stringify({ options, rows }) }, 2);
  test("reads sizes with their own price and stock", () => {
    expect(sizes([{ choices: ["S"], price: "", stock: "2" }, { choices: ["L"], price: "5000", stock: "" }])).toMatchObject({
      input: { priceMinor: 450_000, options: ["Size"], variants: [{ choices: ["S"], priceMinor: null, stock: 2 }, { choices: ["L"], priceMinor: 500_000, stock: null }] },
    });
  });
  test("refuses doubles, gaps and bad numbers", () => {
    for (const bad of [sizes([]), sizes([{ choices: ["S"], price: "", stock: "1" }, { choices: ["s"], price: "", stock: "1" }]), sizes([{ choices: ["S"], price: "x", stock: "" }]), sizes([{ choices: ["S"], price: "", stock: "-1" }]), sizes([{ choices: ["S", "Red"], price: "", stock: "" }]), readProductForm({ ...base, variants: "{" }, 2)])
      expect(bad).toMatchObject({ fields: { variants: expect.any(String) } });
  });
});
