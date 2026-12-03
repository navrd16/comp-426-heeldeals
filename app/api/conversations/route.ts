
import { NextResponse } from "next/server";
import { db } from "@/server/db";
import {
  conversations,
  listings,
} from "@/server/db/schema";
import { createClient } from "@/lib/supabase/server";
import { and, desc, eq, or } from "drizzle-orm";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// GET /api/conversations
// Returns conversations involving the logged-in user.
export async function GET() {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "You must be logged in." },
        { status: 401 }
      );
    }

    const userConversations = await db
      .select({
        id: conversations.id,
        listingId: conversations.listingId,
        buyerId: conversations.buyerId,
        sellerId: conversations.sellerId,
        createdAt: conversations.createdAt,
        listingTitle: listings.title,
        listingPrice: listings.price,
        listingStatus: listings.status,
      })
      .from(conversations)
      .innerJoin(
        listings,
        eq(conversations.listingId, listings.id)
      )
      .where(
        or(
          eq(conversations.buyerId, user.id),
          eq(conversations.sellerId, user.id)
        )
      )
      .orderBy(desc(conversations.createdAt));

    return NextResponse.json(userConversations);
  } catch (error) {
    console.error("Error fetching conversations:", error);

    return NextResponse.json(
      { error: "Failed to load conversations." },
      { status: 500 }
    );
  }
}

// POST /api/conversations
// Starts a new conversation about a listing.
export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "You must be logged in." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const listingId = body?.listingId;

    if (
      typeof listingId !== "string" ||
      !uuidPattern.test(listingId)
    ) {
      return NextResponse.json(
        { error: "Invalid listing ID." },
        { status: 400 }
      );
    }

    // Find the listing and its seller.
    const [listing] = await db
      .select({
        id: listings.id,
        sellerId: listings.sellerId,
        status: listings.status,
      })
      .from(listings)
      .where(eq(listings.id, listingId))
      .limit(1);

    if (!listing) {
      return NextResponse.json(
        { error: "Listing not found." },
        { status: 404 }
      );
    }

    // Check whether this buyer already has a conversation.
    const [existingConversation] = await db
      .select()
      .from(conversations)
      .where(
        and(
          eq(conversations.listingId, listingId),
          eq(conversations.buyerId, user.id)
        )
      )
      .limit(1);

    if (existingConversation) {
      return NextResponse.json({
        success: true,
        conversation: existingConversation,
        existing: true,
      });
    }

    if (listing.status !== "available") {
      return NextResponse.json(
        { error: "This listing is no longer available." },
        { status: 400 }
      );
    }

    // Users should not contact themselves.
    if (listing.sellerId === user.id) {
      return NextResponse.json(
        { error: "You cannot message yourself." },
        { status: 400 }
      );
    }

    // Create the conversation.
    // The database uniqueness constraint prevents duplicates.
    const [newConversation] = await db
      .insert(conversations)
      .values({
        listingId,
        buyerId: user.id,
        sellerId: listing.sellerId,
      })
      .onConflictDoNothing()
      .returning();

    // If two requests happened simultaneously,
    // retrieve the conversation that was created first.
    const conversation =
      newConversation ??
      (
        await db
          .select()
          .from(conversations)
          .where(
            and(
              eq(conversations.listingId, listingId),
              eq(conversations.buyerId, user.id)
            )
          )
          .limit(1)
      )[0];

    if (!conversation) {
      throw new Error("Could not retrieve conversation.");
    }

    return NextResponse.json(
      {
        success: true,
        conversation,
        existing: !newConversation,
      },
      { status: newConversation ? 201 : 200 }
    );
  } catch (error) {
    console.error("Error creating conversation:", error);

    return NextResponse.json(
      { error: "Failed to create conversation." },
      { status: 500 }
    );
  }
}
