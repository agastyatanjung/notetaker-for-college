import { Router } from "express";
import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { prisma } from "../lib/prisma.js";
import { setAuthCookie, clearAuthCookie, requireAuth } from "../middleware/auth.js";

export const authRouter = Router();

function googleReady() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

if (googleReady()) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: process.env.GOOGLE_CALLBACK_URL,
      },
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const googleId = profile.id;
          const email = profile.emails?.[0]?.value;
          const name = profile.displayName || null;
          const picture = profile.photos?.[0]?.value || null;
          if (!email) {
            return done(new Error("Google account has no email"));
          }
          const user = await prisma.user.upsert({
            where: { googleId },
            update: { email, name, picture },
            create: { googleId, email, name, picture },
          });
          done(null, user);
        } catch (err) {
          done(err);
        }
      }
    )
  );
}

authRouter.get("/google", (req, res, next) => {
  if (!googleReady()) {
    return res
      .status(503)
      .send("Google sign-in is not configured. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env");
  }
  passport.authenticate("google", { scope: ["profile", "email"], session: false })(req, res, next);
});

authRouter.get(
  "/google/callback",
  (req, res, next) => {
    if (!googleReady()) {
      return res.redirect(`${process.env.CLIENT_URL}/login?error=oauth`);
    }
    passport.authenticate("google", { session: false, failWithError: true })(req, res, next);
  },
  (req, res) => {
    setAuthCookie(res, req.user.id);
    res.redirect(process.env.CLIENT_URL || "http://localhost:5173");
  },
  (_err, _req, res, _next) => {
    res.redirect(`${process.env.CLIENT_URL}/login?error=oauth`);
  }
);

authRouter.post("/logout", (req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.userId },
    select: { id: true, email: true, name: true, picture: true },
  });
  if (!user) {
    return res.status(401).json({ error: "Sign in required" });
  }
  res.json(user);
});
