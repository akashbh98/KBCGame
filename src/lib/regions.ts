import type { RegionId } from "./types";

export const REGIONS: { id: RegionId; label: string; blurb: string }[] = [
  { id: "general", label: "General India", blurb: "Standard pan-India questions" },
  { id: "varanasi", label: "Varanasi", blurb: "Ghats, Sarnath, BHU & more" },
  { id: "muzaffarnagar", label: "Muzaffarnagar", blurb: "Gur mandi, Doab, Shukratal" },
  { id: "chandigarh", label: "Chandigarh", blurb: "Le Corbusier's planned city" },
  { id: "delhi", label: "Delhi", blurb: "Capital history & monuments" },
  { id: "jaipur", label: "Jaipur", blurb: "The Pink City" },
  { id: "mumbai", label: "Mumbai", blurb: "Seven islands to megacity" },
];

export function regionLabel(id: RegionId): string {
  return REGIONS.find((r) => r.id === id)?.label ?? "General India";
}
