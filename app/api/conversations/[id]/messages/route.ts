
import { NextResponse } from "next/server";
import { db } from "@/server/db";
import {
  conversations,
  listings,
  messages,
} from "@/server/db/schema";
import { createClient } from "@/lib/supabase/server";
import { eq, asc } from "drizzle-orm";

type RouteContext = {
  params: Promise<{ id: string }>;
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// GET /api/conversations/[id]/messages
// Only conversation participants can read messages.
export async function GET(
  _request: Request,
  { params }: RouteContext
) {
  try {
    const { id } = await params;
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

    if (!uuidPattern.test(id)) {
      return NextResponse.json(
        { error: "Invalid conversation ID." },
        { status: 400 }
      );
    }

    // Find the conversation and its associated listing.
    const [conversation] = await db
      .select({
        id: conversations.id,
        listingId: conversations.listingId,
        buyerId: conversations.buyerId,
        sellerId: conversations.sellerId,
        listingTitle: listings.title,
      })
      .from(conversations)
      .innerJoin(
        listings,
        eq(conversations.listingId, listings.id)
      )
      .where(eq(conversations.id, id))
      .limit(1);

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found." },
        { status: 404 }
      );
    }

    // Block anyone who is not the buyer or seller.
    if (
      conversation.buyerId !== user.id &&
      conversation.sellerId !== user.id
    ) {
      return NextResponse.json(
        { error: "You cannot access this conversation." },
        { status: 403 }
      );
    }

    const conversationMessages = await db
      .select({
        id: messages.id,
        conversationId: messages.conversationId,
        senderId: messages.senderId,
        content: messages.content,
        createdAt: messages.createdAt,
      })
      .from(messages)
      .where(eq(messages.conversationId, id))
      .orderBy(asc(messages.createdAt), asc(messages.id));

    return NextResponse.json({
      conversation,
      messages: conversationMessages,
      currentUserId: user.id,
    });
  } catch (error) {
    console.error("Error fetching messages:", error);

    return NextResponse.json(
      { error: "Failed to load messages." },
      { status: 500 }
    );
  }
}

// POST /api/conversations/[id]/messages
// Only participants can send messages.
export async function POST(
  request: Request,
  { params }: RouteContext
) {
  try {
    const { id } = await params;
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

    if (!uuidPattern.test(id)) {
      return NextResponse.json(
        { error: "Invalid conversation ID." },
        { status: 400 }
      );
    }

    const [conversation] = await db
      .select()
      .from(conversations)
      .where(eq(conversations.id, id))
      .limit(1);

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found." },
        { status: 404 }
      );
    }

    if (
      conversation.buyerId !== user.id &&
      conversation.sellerId !== user.id
    ) {
      return NextResponse.json(
        { error: "You cannot send messages here." },
        { status: 403 }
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

    const content =
      body &&
      typeof body === "object" &&
      "content" in body &&
      typeof body.content === "string"
        ? body.content.trim()
        : "";

    if (content.length === 0 || content.length > 2000) {
      return NextResponse.json(
        { error: "Message must be between 1 and 2000 characters." },
        { status: 400 }
      );
    }

    // Sender ID always comes from the authenticated user,
    // never from user-supplied JSON.
    const [newMessage] = await db
      .insert(messages)
      .values({
        conversationId: id,
        senderId: user.id,
        content,
      })
      .returning();

    return NextResponse.json(
      {
        success: true,
        message: newMessage,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error sending message:", error);

    return NextResponse.json(
      { error: "Failed to send message." },
      { status: 500 }
    );
  }
}
