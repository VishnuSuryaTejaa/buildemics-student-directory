/**
 * Canonical public URL of the directory. Used for canonical tags, sitemap,
 * JSON-LD, llms.txt and OG images, so previews never compete with production.
 */
export const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000")
).replace(/\/$/, "");

/** URL of the deployment currently serving the request (auth callbacks, origin checks). */
export const deploymentUrl =
  process.env.BETTER_AUTH_URL ??
  (process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000");

export const site = {
  name: "Buildemics Student Directory",
  shortName: "Student Directory",
  org: "Buildemics",
  orgUrl: "https://www.buildemics.com",
  repoUrl: "https://github.com/VishnuSuryaTejaa/buildemics-student-directory",
  description:
    "A public, searchable directory of Buildemics students: school students in Grades 6 to 12 who do real research with PhD mentors. Browse their research questions, projects and skills.",
};

export function absoluteUrl(path = "/") {
  return `${siteUrl}${path.startsWith("/") ? path : `/${path}`}`;
}
