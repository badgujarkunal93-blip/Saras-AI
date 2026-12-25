import { extractYouTubeId } from "./utils";

// Only the browser contacts a user-provided media host.
export function mediaUrl(raw: string) {
  try {
    const url = new URL(raw);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      !/\.(mp4|webm|ogg|ogv|mov)$/i.test(url.pathname)
    )
      return null;
    url.hash = "";
    return url.href;
  } catch {
    return null;
  }
}
export function isLecture(raw: string) {
  return Boolean(extractYouTubeId(raw) || mediaUrl(raw));
}
export function mediaDuration(src: string) {
  return new Promise<number>((resolve, reject) => {
    const el = document.createElement("video");
    const timer = setTimeout(failed, 12000);
    function close() {
      clearTimeout(timer);
      el.onloadedmetadata = null;
      el.onerror = null;
      el.removeAttribute("src");
      el.load();
    }
    function failed() {
      close();
      reject(
        Error(
          "Could not read the video. Use a public, playable HTTPS video file.",
        ),
      );
    }
    el.onloadedmetadata = () => {
      const duration = Math.ceil(el.duration);
      if (!Number.isFinite(duration) || duration < 1) return failed();
      close();
      resolve(duration);
    };
    el.onerror = failed;
    el.preload = "metadata";
    el.src = src;
  });
}
