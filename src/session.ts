import { SessionRequest } from "./session-types";
import { Role } from "./types";
export type { SessionRequest };
export function requireUser(sreq: SessionRequest): boolean {
  return Boolean(sreq.session.userId);
}
export function requireRole(sreq: SessionRequest, role: Role): boolean {
  return sreq.session.role === role;
}
