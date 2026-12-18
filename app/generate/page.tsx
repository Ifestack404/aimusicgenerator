import type { Metadata } from "next";
import { GenerateStudio } from "../../components/generate-studio";
export const metadata: Metadata = {
  title: "Generate Music — Soundforge",
  description: "Generate an original instrumental from a prompt, then publish it to the Soundforge catalog.",
};
export default function GeneratePage() { return <GenerateStudio />; }
