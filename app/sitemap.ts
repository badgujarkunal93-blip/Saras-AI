import { origin, paths, preview } from "@/lib/site";
export default function sitemap() {
  return preview ? [] : paths.map((path) => ({ url: origin + path }));
}
