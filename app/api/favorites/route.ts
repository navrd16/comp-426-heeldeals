import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { favorites, listings, listingImages } from "@/server/db/schema";
import { createClient } from "@/lib/supabase/server";
import { eq, and, desc, inArray } from "drizzle-orm";

// GET /api/favorites
// Returns the logged-in user's saved listings with photo URLs.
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

    const savedListings = await db
      .select({
        id: listings.id,
        title: listings.title,
        description: listings.description,
        price: listings.price,
        category: listings.category,
        condition: listings.condition,
        status: listings.status,
      })
      .from(favorites)
      .innerJoin(listings, eq(favorites.listingId, listings.id))
      .where(eq(favorites.userId, user.id))
      .orderBy(desc(favorites.createdAt));

    if (savedListings.length === 0) {
      return NextResponse.json([]);
    }

    // Find images belonging to saved listings.
    const images = await db
      .select({
        listingId: listingImages.listingId,
        storagePath: listingImages.storagePath,
      })
      .from(listingImages)
      .where(
        inArray(
          listingImages.listingId,
          savedListings.map((listing) => listing.id)
        )
      );

    // Use the first image for each listing, matching the homepage cards.
    const firstImageByListing = new Map<string, string>();
    for (const image of images) {
      if (!firstImageByListing.has(image.listingId)) {
        const { data } = supabase.storage
          .from("listing-images")
          .getPublicUrl(image.storagePath);
        firstImageByListing.set(image.listingId, data.publicUrl);
      }
    }

    return NextResponse.json(
      savedListings.map((listing) => ({
        ...listing,
        imageUrl: firstImageByListing.get(listing.id) ?? null,
      }))
    );
  } catch (error) {
    console.error("Error fetching favorites:", error);

    return NextResponse.json(
      { error: "Failed to load favorites." },
      { status: 500 }
    );
  }
}

// POST /api/favorites
// Saves a listing to the logged-in user's favorites.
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

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (
      typeof listingId !== "string" ||
      !uuidPattern.test(listingId)
    ) {
      return NextResponse.json(
        { error: "Invalid listing ID." },
        { status: 400 }
      );
    }

    const [listing] = await db
      .select({ id: listings.id })
      .from(listings)
      .where(
        and(
          eq(listings.id, listingId),
          eq(listings.status, "available")
        )
      )
      .limit(1);

    if (!listing) {
      return NextResponse.json(
        { error: "Listing not found or unavailable." },
        { status: 404 }
      );
    }

    await db
      .insert(favorites)
      .values({
        userId: user.id,
        listingId,
      })
      .onConflictDoNothing();

    return NextResponse.json({
      success: true,
      message: "Listing saved to favorites.",
    });
  } catch (error) {
    console.error("Error saving favorite:", error);

    return NextResponse.json(
      { error: "Failed to save favorite." },
      { status: 500 }
    );
  }
}

// DELETE /api/favorites?listingId=...
// Removes an item from the logged-in user's favorites.
export async function DELETE(request: Request) {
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

    const url = new URL(request.url);
    const listingId = url.searchParams.get("listingId");

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!listingId || !uuidPattern.test(listingId)) {
      return NextResponse.json(
        { error: "Invalid listing ID." },
        { status: 400 }
      );
    }

    await db
      .delete(favorites)
      .where(
        and(
          eq(favorites.userId, user.id),
          eq(favorites.listingId, listingId)
        )
      );

    return NextResponse.json({
      success: true,
      message: "Listing removed from favorites.",
    });
  } catch (error) {
    console.error("Error removing favorite:", error);

    return NextResponse.json(
      { error: "Failed to remove favorite." },
      { status: 500 }
    );
  }
}
