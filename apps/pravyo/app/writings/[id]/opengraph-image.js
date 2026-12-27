import { ImageResponse } from "next/og";
import mongoose from "mongoose";
import connectDB from "@/lib/infrastructure/db";
import { publicWriting } from "@/lib/public/publicWritings";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import { stripWritingMarkup } from "@/components/writing/WritingContent";
import { hidePhones } from "@/lib/writing/hidePhones";
import "@/models/Student";
import "@/models/User";

// A personalized share card for a published student writing.
export const runtime = "nodejs";
export const alt = "Student writing on Praavyo";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

function clamp(text, max) {
  const value = String(text || "").trim();
  return value.length > max ? `${value.slice(0, max - 3).trim()}...` : value;
}

async function getCardData(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) return null;
  await connectDB();

  const article = await SchoolMagazineArticle.findOne({ ...(await publicWriting()), _id: id })
    .select("title content authorStudent school")
    .populate("authorStudent", "name")
    .populate("school", "schoolName")
    .lean();
  if (!article) return null;

  return {
    title: hidePhones(article.title) || "Student Writing",
    author: article.authorStudent?.name || "A student",
    school: article.school?.schoolName || "Praavyo",
    excerpt: stripWritingMarkup(hidePhones(article.content)).replace(/\s+/g, " ").trim(),
  };
}

export default async function Image({ params }) {
  const { id } = await params;
  const data = await getCardData(id).catch(() => null);

  const title = clamp(data?.title || "Student Writing", 90);
  const excerpt = clamp(data?.excerpt || "", 150);
  const byline = data
    ? `by ${data.author} - ${data.school}`
    : "Read student voices on Praavyo";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#ffffff",
          color: "#10142f",
          padding: 72,
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", fontSize: 34, fontWeight: 800, letterSpacing: 3, color: "#1f4e79" }}>
            PRAVYO
          </div>
          <div
            style={{
              display: "flex",
              background: "#f1edff",
              color: "#1f4e79",
              padding: "10px 24px",
              borderRadius: 999,
              fontSize: 22,
              fontWeight: 800,
              letterSpacing: 1,
            }}
          >
            STUDENT WRITING
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", fontSize: 64, fontWeight: 800, lineHeight: 1.08 }}>
            {title}
          </div>
          {excerpt ? (
            <div style={{ display: "flex", fontSize: 30, lineHeight: 1.35, color: "#46536b" }}>
              {excerpt}
            </div>
          ) : null}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "2px solid #eceef8",
            paddingTop: 28,
          }}
        >
          <div style={{ display: "flex", fontSize: 28, fontWeight: 700, color: "#526071" }}>
            {byline}
          </div>
          <div style={{ display: "flex", fontSize: 26, fontWeight: 800, color: "#1f4e79" }}>
            Read on Praavyo
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
