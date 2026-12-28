import crypto from "crypto";
import path from "path";
import { fileURLToPath } from "url";
import express from "express";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set("trust proxy", 1);
const PORT = Number(process.env.PORT) || 3000;

const DISCORD_CLIENT_ID = process.env.DISCORD_CLIENT_ID || "";
const DISCORD_CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET || "";
const DISCORD_REDIRECT_URI =
  process.env.DISCORD_REDIRECT_URI || `http://localhost:${PORT}/auth/discord/callback`;
const DISCORD_BOT_TOKEN = process.env.DISCORD_BOT_TOKEN || "";

const SESSION_COOKIE = "hp_session";
const STATE_COOKIE = "hp_oauth_state";
const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 วัน
const STATE_MAX_AGE_MS = 5 * 60 * 1000; // 5 นาที
const COOKIE_SECURE =
  process.env.NODE_ENV === "production" || DISCORD_REDIRECT_URI.startsWith("https://");

// เก็บ Session ใน memory (ถ้าใช้จริงขนาดใหญ่หรือ deploy หลาย instance ให้เปลี่ยนเป็น Redis / DB)
const sessions = new Map();

function parseCookies(cookieHeader = "") {
  const cookies = {};
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    cookies[key] = decodeURIComponent(val);
  }
  return cookies;
}

function getActiveSession(req) {
  const sid = parseCookies(req.headers.cookie)[SESSION_COOKIE];
  if (!sid) return null;
  const session = sessions.get(sid);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    sessions.delete(sid);
    return null;
  }
  return { sid, session };
}

function buildAvatarUrl(user) {
  if (!user.avatar) {
    const idx = (BigInt(user.id) >> 22n) % 6n;
    return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
  }
  const ext = user.avatar.startsWith("a_") ? "gif" : "png";
  return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=128`;
}

function buildBannerUrl(user) {
  if (!user.banner) return null;
  const ext = user.banner.startsWith("a_") ? "gif" : "png";
  return `https://cdn.discordapp.com/banners/${user.id}/${user.banner}.${ext}?size=1024`;
}

function baseCookieOptions(maxAge) {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: COOKIE_SECURE,
    path: "/",
    maxAge
  };
}

// ป้องกันการเข้าถึงไฟล์ระบบผ่าน static middleware
app.use((req, res, next) => {
  const p = req.path.toLowerCase();
  if (
    p.startsWith("/.") ||
    p.startsWith("/node_modules") ||
    p === "/node.js" ||
    p === "/package.json" ||
    p === "/package-lock.json"
  ) {
    return res.status(404).end();
  }
  next();
});

app.use(express.static(__dirname));

// 1) เริ่มต้น Discord OAuth2 -> พาไปหน้า discord.com/oauth2/authorize
app.get("/auth/discord", (req, res) => {
  if (!DISCORD_CLIENT_ID || !DISCORD_CLIENT_SECRET) {
    return res
      .status(500)
      .send("Discord OAuth2 is not configured. Please set DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET in .env");
  }

  const state = crypto.randomBytes(16).toString("hex");
  res.cookie(STATE_COOKIE, state, baseCookieOptions(STATE_MAX_AGE_MS));

  const params = new URLSearchParams({
    client_id: DISCORD_CLIENT_ID,
    redirect_uri: DISCORD_REDIRECT_URI,
    response_type: "code",
    scope: "identify",
    state
  });

  res.redirect(`https://discord.com/oauth2/authorize?${params.toString()}`);
});

// 2) Discord redirect กลับมาที่นี่พร้อม ?code=...&state=...
app.get("/auth/discord/callback", async (req, res) => {
  const { code, state, error } = req.query;
  const savedState = parseCookies(req.headers.cookie)[STATE_COOKIE];

  res.clearCookie(STATE_COOKIE, { path: "/" });

  if (error) {
    return res.redirect("/?auth=cancelled");
  }

  if (!code || !state || !savedState || state !== savedState) {
    return res.status(400).send("Invalid OAuth2 state. Please try logging in again.");
  }

  try {
    // แลก code เป็น access_token
    const tokenRes = await fetch("https://discord.com/api/v10/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: DISCORD_CLIENT_ID,
        client_secret: DISCORD_CLIENT_SECRET,
        grant_type: "authorization_code",
        code: String(code),
        redirect_uri: DISCORD_REDIRECT_URI
      })
    });

    if (!tokenRes.ok) {
      const errText = await tokenRes.text();
      console.error("Discord token exchange failed:", tokenRes.status, errText);
      return res.status(502).send("Failed to exchange Discord authorization code.");
    }

    const tokenData = await tokenRes.json();

    // ดึงข้อมูลผู้ใช้ Discord (@me)
    const userRes = await fetch("https://discord.com/api/v10/users/@me", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` }
    });

    if (!userRes.ok) {
      const errText = await userRes.text();
      console.error("Discord user fetch failed:", userRes.status, errText);
      return res.status(502).send("Failed to fetch Discord user profile.");
    }

    const u = await userRes.json();
    const user = {
      id: u.id,
      username: u.username,
      name: u.global_name || u.username,
      avatarUrl: buildAvatarUrl(u),
      bannerUrl: buildBannerUrl(u)
    };

    // สร้าง Session ID แบบสุ่มแล้วเก็บไว้ใน HttpOnly Cookie
    const sid = crypto.randomBytes(32).toString("hex");
    sessions.set(sid, {
      user,
      accessToken: tokenData.access_token,
      expiresAt: Date.now() + SESSION_MAX_AGE_MS
    });

    res.cookie(SESSION_COOKIE, sid, baseCookieOptions(SESSION_MAX_AGE_MS));
    res.redirect("/");
  } catch (err) {
    console.error("Discord OAuth callback error:", err);
    res.status(500).send("Internal server error during Discord login.");
  }
});

// 3) Frontend เรียกเช็กว่าล็อกอินอยู่หรือไม่
app.get("/api/me", (req, res) => {
  const active = getActiveSession(req);
  if (!active) {
    return res.json({ loggedIn: false, user: null });
  }
  res.json({ loggedIn: true, user: active.session.user });
});

// 4) Logout -> ลบ Session และล้าง Cookie
app.post("/auth/logout", (req, res) => {
  const active = getActiveSession(req);
  if (active) {
    sessions.delete(active.sid);
  }
  res.clearCookie(SESSION_COOKIE, { path: "/" });
  res.json({ ok: true });
});

// Endpoint เดิม: ดึงข้อมูลผู้ใช้จาก Discord Bot Token
app.get("/api/discord/:id", async (req, res) => {
  const { id } = req.params;
  if (!/^\d{17,20}$/.test(id)) {
    return res.status(400).json({ error: "Invalid Discord ID" });
  }

  if (!DISCORD_BOT_TOKEN) {
    return res.status(500).json({ error: "DISCORD_BOT_TOKEN is not set" });
  }

  try {
    const r = await fetch(`https://discord.com/api/v10/users/${id}`, {
      headers: { Authorization: `Bot ${DISCORD_BOT_TOKEN}` }
    });

    if (!r.ok) return res.status(r.status).json({ error: "Discord API error" });
    const u = await r.json();

    const name = u.global_name || u.username;
    res.json({
      id: u.id,
      name,
      avatarUrl: buildAvatarUrl(u),
      bannerUrl: buildBannerUrl(u)
    });
  } catch (err) {
    console.error("Discord Bot API error:", err);
    res.status(500).json({ error: "Failed to fetch Discord user" });
  }
});

app.listen(PORT, () => {
  console.log(`Hyper Production server running at http://localhost:${PORT}`);
});
