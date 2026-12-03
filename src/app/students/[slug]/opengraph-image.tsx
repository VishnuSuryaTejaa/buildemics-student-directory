import { ImageResponse } from "next/og";
import { getPublicProfile } from "@/lib/profile/queries";
import { gradeLabel } from "@/lib/profile/taxonomy";

export const alt = "Student profile on the Buildemics Student Directory";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 3600;

const LOGO_PATHS = [
  "M464,763 L464,490 A110,110 0 1 1 555,598 L531,594 L527,616 L595,629 A115,115 0 0 1 684,737 L684,805 Z",
  "M706,809 L706,782 A115,115 0 0 1 835,675 L858,679 L862,658 L838,653 A165,165 0 0 1 706,491 A165,165 0 0 1 1036,491 L1036,873 Z",
];

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getPublicProfile(slug);
  const name = p?.name ?? "Buildemics Student Directory";
  const headline = p?.headline ?? "Students doing real research";
  const meta = p ? [gradeLabel(p.grade), p.school].filter(Boolean).join(" · ") : "";
  const skills = p?.skills.slice(0, 4) ?? [];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "linear-gradient(160deg, #ffffff 0%, #f4f2ff 45%, #dccbfa 100%)",
          color: "#252829",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <svg width="44" height="44" viewBox="440 300 620 600" fill="#5C1FD0">
              <path d={LOGO_PATHS[0]} />
              <path d={LOGO_PATHS[1]} />
            </svg>
            <span style={{ fontSize: 34, fontWeight: 700, letterSpacing: "-0.03em" }}>buildemics</span>
            <span style={{ fontSize: 26, color: "#6b6d7e", marginLeft: 8 }}>Student Directory</span>
          </div>
          {p?.isResearcher ? (
            <div
              style={{
                display: "flex",
                padding: "10px 22px",
                borderRadius: 999,
                background: "#5C1FD0",
                color: "#fff",
                fontSize: 24,
                fontWeight: 600,
              }}
            >
              Buildemics Researcher
            </div>
          ) : null}
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          {meta ? <div style={{ fontSize: 30, color: "#5C1FD0", fontWeight: 600 }}>{meta}</div> : null}
          <div style={{ fontSize: 84, fontWeight: 700, letterSpacing: "-0.04em", lineHeight: 1.02, marginTop: 10 }}>
            {name}
          </div>
          <div
            style={{
              fontSize: 36,
              lineHeight: 1.3,
              color: "#44464d",
              marginTop: 18,
              maxWidth: 1000,
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
          >
            {headline}
          </div>
        </div>

        <div style={{ display: "flex", gap: 12 }}>
          {skills.map((s) => (
            <div
              key={s}
              style={{
                display: "flex",
                padding: "8px 20px",
                borderRadius: 999,
                background: "#ffffff",
                border: "1px solid #e4e4ea",
                fontSize: 24,
                color: "#2F1AA3",
              }}
            >
              {s}
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
