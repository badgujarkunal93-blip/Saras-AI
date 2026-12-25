import { ImageResponse } from "next/og";
export const size = { width: 180, height: 180 };
export default function Icon() {
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        background: "#b8ff3d",
        color: "#111218",
        fontSize: 130,
      }}
    >
      S
    </div>,
    size,
  );
}
