import { SessionRequest } from "./session-types";
export type { SessionRequest };
export function requireUser(sreq: SessionRequest): boolean {
  return Boolean(sreq.session.userId);
}
export function requireRole(sreq: SessionRequest, role: "admin" | "teacher"): boolean {
  return sreq.session.role === role;
}
