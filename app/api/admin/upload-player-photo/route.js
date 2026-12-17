import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isAdminRole, hasPermission, PERMISSIONS } from "@/lib/permissions";

const ALLOWED_MIME = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};
const MAX_BYTES = 2 * 1024 * 1024; // 2MB

export async function POST(request) {
  try {
    const user = await getCurrentUser();
    if (!user || !isAdminRole(user.role) || !hasPermission(user.role, PERMISSIONS.PLAYERS_MANAGE)) {
      return NextResponse.json({ ok: false, error: "Forbidden: Players management permission required." }, { status: 403 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!file || typeof file === "string") {
      return NextResponse.json({ ok: false, error: "No image file provided." }, { status: 400 });
    }

    const ext = ALLOWED_MIME[String(file.type || "").toLowerCase()];
    if (!ext) {
      return NextResponse.json(
        { ok: false, error: "Only JPG, PNG, or WebP images are supported." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    if (buffer.length === 0 || buffer.length > MAX_BYTES) {
      return NextResponse.json(
        { ok: false, error: "Image must be smaller than 2 MB." },
        { status: 400 }
      );
    }

    const safePrefix = String(formData.get("slug") || "player")
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "player";

    const filename = `${safePrefix}-${crypto.randomBytes(4).toString("hex")}${ext}`;
    const outDir = path.join(process.cwd(), "public", "images", "players");
    await fs.mkdir(outDir, { recursive: true });
    await fs.writeFile(path.join(outDir, filename), buffer);

    return NextResponse.json({
      ok: true,
      url: `/images/players/${filename}`,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to upload player photo." },
      { status: 500 }
    );
  }
}
