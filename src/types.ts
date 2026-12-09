export type Role = "admin" | "teacher";

export interface User {
  id: string;
  username: string;
  passwordHash: string;
  salt: string;
  role: Role;
  createdAt: string;
}

export interface Election {
  id: string;
  title: string;
  description: string;
  options: string[];
  createdBy: string;
  createdAt: string;
  open: boolean;
}

export interface VoteCode {
  id: string;
  code: string;
  electionId: string;
  createdBy: string;
  createdAt: string;
  used: boolean;
}

export interface Vote {
  id: string;
  electionId: string;
  codeId: string;
  option: string;
  createdAt: string;
}

export interface Database {
  users: User[];
  elections: Election[];
  codes: VoteCode[];
  votes: Vote[];
}

export interface SessionData {
  userId?: string;
  codeId?: string;
  role?: Role;
}
