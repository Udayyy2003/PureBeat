import { NextRequest, NextResponse } from "next/server";
import { getValidSession } from "@/lib/auth";
import { generateUsernameAvatar } from "@/lib/avatar";
import {
  getUserById,
  hashSecret,
  sanitizePublicUser,
  updateUserRecord,
  verifySecret,
} from "@/lib/db";

export async function PATCH(request: NextRequest) {
  try {
    const { session } = await getValidSession();
    if (!session?.userId) {
      return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    }

    const existing = await getUserById(session.userId);
    if (!existing) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const body = (await request.json()) as {
      name?: string;
      picture?: string; // base64 image data URL OR "reset"
      currentPassword?: string;
      newPassword?: string;
      recoveryPin?: string;
    };

    const nextName =
      typeof body.name === "string" && body.name.trim()
        ? body.name.trim().slice(0, 60)
        : existing.name;

    let nextPicture = existing.picture;
    let nextCustomPhoto = Boolean(existing.customPhoto);

    if (body.picture === "reset") {
      nextPicture = generateUsernameAvatar(existing.username, nextName);
      nextCustomPhoto = false;
    } else if (typeof body.picture === "string" && body.picture.startsWith("data:image/")) {
      if (body.picture.length > 500_000) {
        return NextResponse.json(
          { error: "Profile photo is too large. Please pick a smaller image." },
          { status: 400 }
        );
      }
      nextPicture = body.picture;
      nextCustomPhoto = true;
    } else if (!existing.customPhoto && nextName !== existing.name) {
      // Refresh generated monogram if user changed display name without a custom photo
      nextPicture = generateUsernameAvatar(existing.username, nextName);
    }

    let nextPasswordHash = existing.passwordHash;
    let nextPinHash = existing.recoveryPinHash;

    if (body.newPassword) {
      if (body.newPassword.length < 6) {
        return NextResponse.json(
          { error: "New password must be at least 6 characters." },
          { status: 400 }
        );
      }
      if (existing.passwordHash) {
        if (
          !body.currentPassword ||
          !verifySecret(body.currentPassword, existing.passwordHash)
        ) {
          return NextResponse.json(
            { error: "Current password is incorrect." },
            { status: 400 }
          );
        }
      }
      nextPasswordHash = hashSecret(body.newPassword);
    }

    if (body.recoveryPin && body.recoveryPin.trim()) {
      if (body.recoveryPin.trim().length < 4) {
        return NextResponse.json(
          { error: "Recovery PIN must be at least 4 characters." },
          { status: 400 }
        );
      }
      nextPinHash = hashSecret(body.recoveryPin.trim());
    }

    const updated = await updateUserRecord(existing.id, (current) => ({
      ...current,
      name: nextName,
      picture: nextPicture,
      customPhoto: nextCustomPhoto,
      passwordHash: nextPasswordHash,
      recoveryPinHash: nextPinHash,
    }));

    if (!updated) {
      return NextResponse.json({ error: "Could not save profile." }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      user: sanitizePublicUser(updated),
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to update profile." },
      { status: 500 }
    );
  }
}
