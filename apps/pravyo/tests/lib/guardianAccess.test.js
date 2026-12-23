import { renderToStaticMarkup } from "react-dom/server";
import GuardianAccess from "@/components/school/GuardianAccess";

const draw = (permissions, props) => renderToStaticMarkup(<GuardianAccess permissions={permissions} onChange={() => {}} {...props} />);

it("keeps the choices closed until the school opens them", () => {
  const closed = draw({ canViewPortfolio: true });
  expect(closed).toContain("Change access");
  expect(closed).not.toMatch(/See results and progress|Cannot see results/);
  expect(draw({ canViewPortfolio: true }, { defaultOpen: true })).toContain("✓ See results and progress");
});

it("says so when a guardian cannot see results", () => {
  expect(draw({ canViewPortfolio: false })).toContain("Cannot see results");
});
