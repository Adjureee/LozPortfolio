import { ImageResponse } from "next/og";

export const alt = "John Lyold Lozada — Creative Developer";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0e1011",
          color: "#eeebe3",
          padding: "64px",
          fontFamily: "system-ui, sans-serif",
          border: "1px solid #303538"
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: "1px solid #303538",
            paddingBottom: "28px"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "12px",
                height: "12px",
                borderRadius: "9999px",
                backgroundColor: "#5ecabf"
              }}
            />
            <span
              style={{
                fontSize: "20px",
                letterSpacing: "0.22em",
                textTransform: "uppercase",
                color: "#959a96"
              }}
            >
              Portfolio Index
            </span>
          </div>
          <span
            style={{
              fontSize: "18px",
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: "#959a96"
            }}
          >
            Philippines
          </span>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "24px",
            marginTop: "24px",
            marginBottom: "24px"
          }}
        >
          <div
            style={{
              fontSize: "96px",
              lineHeight: 0.96,
              letterSpacing: "-0.03em",
              color: "#eeebe3",
              display: "flex"
            }}
          >
            John Lyold Lozada
          </div>
          <div
            style={{
              fontSize: "34px",
              lineHeight: 1.25,
              color: "#959a96",
              display: "flex",
              alignItems: "center",
              gap: "16px"
            }}
          >
            <span style={{ color: "#5ecabf" }}>Creative Developer</span>
            <span>&amp; Full-Stack Engineer</span>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid #303538",
            paddingTop: "28px"
          }}
        >
          <span
            style={{
              fontSize: "22px",
              color: "#eeebe3",
              letterSpacing: "0.04em"
            }}
          >
            johnlozada.is-a.dev
          </span>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              fontSize: "18px",
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: "#5ecabf"
            }}
          >
            <div
              style={{
                width: "40px",
                height: "2px",
                backgroundColor: "#5ecabf"
              }}
            />
            <span>Next.js · WebGL2 · Motion</span>
          </div>
        </div>
      </div>
    ),
    {
      ...size
    }
  );
}
