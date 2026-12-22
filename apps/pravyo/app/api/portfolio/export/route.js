import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import { buildPortfolioExportData } from "@/lib/portfolio/portfolioExport";
import { buildZip } from "@/lib/shared/zipStore";
import mongoose from "mongoose";

export const dynamic = "force-dynamic";

const ROLES = ["STUDENT", "TEACHER"];

function selectedIds(request) {
  return [...new Set(new URL(request.url).searchParams.getAll("entry").map((id) => String(id).trim()).filter((id) => mongoose.Types.ObjectId.isValid(id)))].slice(0, 200);
}

export const GET = defineRoute({ roles: ROLES, errorMessage: "Failed to prepare your portfolio export" }, async ({ request, session }) => {
  const format = String(new URL(request.url).searchParams.get("format") || "json").toLowerCase();
  if (!["json", "zip"].includes(format)) throw new APIError("Choose JSON or ZIP export", 400, "VALIDATION_ERROR");
  const data = await buildPortfolioExportData(session, selectedIds(request));
  if (format === "json") return successResponse(200, "Portfolio export ready", { export: data });

  const name = String(data.profile.name || "portfolio").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "portfolio";
  const readme = "Praavyo portfolio export\n\nThis bundle contains the selected portfolio data as JSON. Links to supporting evidence and certificates are preserved as URLs; private records are never included for another account.\n";
  const zip = buildZip([
    { name: "portfolio.json", content: JSON.stringify(data, null, 2) },
    { name: "README.txt", content: readme },
  ]);
  return new Response(zip, { status: 200, headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${name}-portfolio.zip"`, "Content-Length": String(zip.length), "Cache-Control": "no-store" } });
});
