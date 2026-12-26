const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL || "https://www.praavyo.com";

export default function robots() {
  return {
    rules: {
      userAgent: "*",
      // Logos and photos of public pages live under /api/media; a private one still asks for a sign-in.
      allow: ["/", "/api/media/"],
      disallow: [
        "/admin/",
        "/school/",
        "/student/",
        "/teacher/",
        "/api/",
      ],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
