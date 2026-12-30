import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import Settings from "@/lib/models/Settings";
import { getUserId } from "@/lib/auth";

/**
 * Small notes about time rather than money: days marked "spent nothing" and
 * the closing note of a month. Each change is one atomic update.
 */
export async function PATCH(request: NextRequest) {
  try {
    const userId = await getUserId();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = (await request.json()) as Record<string, unknown>;
    let update: Record<string, unknown> | null = null;

    if (
      typeof body.noSpendDay === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(body.noSpendDay)
    ) {
      update =
        body.marked === false
          ? { $pull: { noSpendDays: body.noSpendDay } }
          : { $addToSet: { noSpendDays: body.noSpendDay } };
    } else if (
      typeof body.closeMonth === "string" &&
      /^\d{4}-\d{2}$/.test(body.closeMonth)
    ) {
      const note = String(body.note ?? "").trim().slice(0, 500);
      update = { $set: { [`monthNotes.${body.closeMonth}`]: note } };
    }
    if (!update) {
      return NextResponse.json({ error: "Invalid check-in" }, { status: 400 });
    }

    await connectToDatabase();
    const result = await Settings.collection.updateOne(
      { userId: new mongoose.Types.ObjectId(userId) },
      update,
    );
    if (result.matchedCount === 0) {
      return NextResponse.json({ error: "Settings not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("PATCH /api/checkins error:", error);
    return NextResponse.json({ error: "Failed to save" }, { status: 500 });
  }
}
