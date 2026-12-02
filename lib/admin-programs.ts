import { BELIEVERS } from "./program-membership";
import { PROGRAMS, type ProgramSummary } from "./programs";

export type ProgramKey = ProgramSummary["key"];
export function programKey(value?: string): ProgramKey {
  return PROGRAMS.find(p => p.key === value)?.key ?? "advanced";
}

export function enrollmentProgram(product: string): ProgramKey {
  if (product === BELIEVERS) return "believers";
  if (product.startsWith("basic-")) return "basic";
  if (product.startsWith("academy-")) return "specialized";
  return "advanced";
}
