import { Request } from "express";
import { Role } from "./types";

export interface SessionRequest extends Request {
  session: Request["session"] & {
    userId?: string;
    role?: Role;
  };
}
