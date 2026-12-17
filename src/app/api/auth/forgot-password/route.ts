import { NextRequest, NextResponse } from "next/server";
import {
  findUserByIdentifier,
  hashSecret,
  updateUserRecord,
  verifySecret,
} from "@/lib/db";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      identifier?: string;
      recoveryPin?: string;
      newPassword?: string;
    };

    const identifier = body.identifier?.trim() || "";
    const recoveryPin = body.recoveryPin?.trim() || "";
    const newPassword = body.newPassword || "";

    if (!identifier || !recoveryPin || !newPassword) {
      return NextResponse.json(
        { error: "Please fill in email/username, Recovery PIN, and new password." },
        { status: 400 }
      );
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: "New password must be at least 6 characters." },
        { status: 400 }
      );
    }

    const user = await findUserByIdentifier(identifier);
    if (!user || !user.recoveryPinHash || !verifySecret(recoveryPin, user.recoveryPinHash)) {
      return NextResponse.json(
        { error: "Account not found or Recovery PIN is incorrect." },
        { status: 400 }
      );
    }

    await updateUserRecord(user.id, (current) => ({
      ...current,
      passwordHash: hashSecret(newPassword),
    }));

    return NextResponse.json({
      ok: true,
      message: "Password updated! You can now log in.",
    });
  } catch {
    return NextResponse.json(
      { error: "Could not reset password right now." },
      { status: 500 }
    );
  }
}
