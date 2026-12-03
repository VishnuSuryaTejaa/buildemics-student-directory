import { ImageResponse } from "next/og";

export const alt = "Buildemics Student Directory: students doing real research";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px",
          background: "linear-gradient(140deg, #2F1AA3 0%, #171133 65%, #252829 100%)",
          color: "#fff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <svg width="48" height="48" viewBox="440 300 620 600" fill="#BA8CEE">
            <path d="M464,763 L464,490 A110,110 0 1 1 555,598 L531,594 L527,616 L595,629 A115,115 0 0 1 684,737 L684,805 Z" />
            <path d="M706,809 L706,782 A115,115 0 0 1 835,675 L858,679 L862,658 L838,653 A165,165 0 0 1 706,491 A165,165 0 0 1 1036,491 L1036,873 Z" />
          </svg>
          <span style={{ fontSize: 36, fontWeight: 700, letterSpacing: "-0.03em" }}>buildemics</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 30, color: "#BA8CEE", fontWeight: 600 }}>Student Directory</div>
          <div style={{ fontSize: 80, fontWeight: 700, letterSpacing: "-0.04em", lineHeight: 1.05, marginTop: 12 }}>
            Meet school students doing real research.
          </div>
        </div>
        <div style={{ fontSize: 28, color: "#A9A6BC" }}>Search by skill, subject, grade or project · Grades 6–12</div>
      </div>
    ),
    size,
  );
}
