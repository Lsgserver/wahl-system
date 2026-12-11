import express from "express";
import session from "express-session";
import path from "path";
import crypto from "crypto";
import { load } from "./store";
import authRoutes from "./routes/auth";
import electionRoutes from "./routes/elections";
import ticketRoutes from "./routes/tickets";
import voteRoutes from "./routes/vote";

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), "data");

const app = express();
app.use(express.json());
app.use(
  session({
    secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex"),
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: "lax", maxAge: 1000 * 60 * 60 * 8 },
  })
);

app.use("/api/auth", authRoutes);
app.use("/api/elections", electionRoutes);
app.use("/api/tickets", ticketRoutes);
app.use("/api/vote", voteRoutes);

app.use(express.static(path.join(__dirname, "..", "public")));
app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "index.html"));
});

load();
app.listen(PORT, () => {
  console.log(`Wahl-Website läuft auf Port ${PORT} (Daten in ${DATA_DIR})`);
});
