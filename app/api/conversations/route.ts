
import { NextResponse } from "next/server";
import { db } from "@/server/db";
import {
  conversations,
  listings,
  messages,
} from "@/server/db/schema";
import { createClient } from "@/lib/supabase/server";
import { and, desc, eq, inArray, or } from "drizzle-orm";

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
        and(
          or(
            eq(conversations.buyerId, user.id),
            eq(conversations.sellerId, user.id)
          ),
          inArray(
            conversations.id,
            db.select({ conversationId: messages.conversationId }).from(messages)
          )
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
// Looks up an existing conversation without creating a new one.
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

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    const listingId =
      body && typeof body === "object" && "listingId" in body
        ? body.listingId
        : undefined;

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
      const [firstMessage] = await db
        .select({ id: messages.id })
        .from(messages)
        .where(eq(messages.conversationId, existingConversation.id))
        .limit(1);

      if (firstMessage) {
        return NextResponse.json({
          success: true,
          conversation: existingConversation,
          existing: true,
        });
      }
    }

    if (listing.sellerId === user.id) {
      return NextResponse.json(
        { error: "You cannot message yourself." },
        { status: 400 }
      );
    }

    if (listing.status !== "available") {
      return NextResponse.json(
        { error: "This listing is no longer available." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      conversation: null,
      existing: false,
    });
  } catch (error) {
    console.error("Error looking up conversation:", error);

    return NextResponse.json(
      { error: "Failed to check for an existing conversation." },
      { status: 500 }
    );
  }
}
