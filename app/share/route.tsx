import { ImageResponse } from "next/og";
export const dynamic = "force-static";
export function GET() {
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: 90,
        width: "100%",
        height: "100%",
        background: "#111218",
        color: "#b8ff3d",
        fontSize: 145,
      }}
    >
      SarasAI
      <span style={{ color: "#F5F3EC", fontSize: 56 }}>
        Learn. Recall. Understand.
      </span>
    </div>,
    { width: 1200, height: 630 },
  );
}
