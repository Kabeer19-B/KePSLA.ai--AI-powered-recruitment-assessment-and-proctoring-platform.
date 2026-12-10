import jwt from "jsonwebtoken";
import RefreshSession from "../models/refreshSessionModel.js";
import { hashToken, newTokenId } from "./tokenSecurity.js";

const generateToken = async (res, user) => {
  const userId = user._id || user;
  const token = jwt.sign({ userId, tokenVersion: user.tokenVersion || 0, type: "access" }, process.env.JWT_SECRET, {
    expiresIn: "15m",
  });

  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.COOKIE_SAMESITE || (process.env.NODE_ENV === "production" ? "none" : "lax"),
    maxAge: 15 * 60 * 1000,
  };
  res.cookie("jwt", token, cookieOptions);
  const tokenId = newTokenId();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const refresh = jwt.sign({ userId, tokenId, type: "refresh" }, process.env.JWT_SECRET, { expiresIn: "7d" });
  await RefreshSession.create({ userId, tokenId, tokenHash: hashToken(refresh), expiresAt });
  res.cookie("refreshToken", refresh, { ...cookieOptions, maxAge: 7 * 24 * 60 * 60 * 1000 });
};

export default generateToken;
