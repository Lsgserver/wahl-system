export type Role = "admin" | "teacher" | "student";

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

export type VoteStatus = "open" | "in-progress" | "done" | "rejected";

export interface Ticket {
  id: string;
  title: string;
  description: string;
  status: VoteStatus;
  response: string;
  createdBy: string;
  createdByName: string;
  createdAt: string;
}

export interface Vote {
  id: string;
  electionId: string;
  userId: string;
  option: string;
  createdAt: string;
}

export interface Database {
  users: User[];
  elections: Election[];
  tickets: Ticket[];
  votes: Vote[];
}
