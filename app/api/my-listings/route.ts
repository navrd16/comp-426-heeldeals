
import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { listings, listingImages } from "@/server/db/schema";
import { createClient } from "@/lib/supabase/server";
import { desc, eq, inArray } from "drizzle-orm";

// GET /api/my-listings
// Returns listings owned by the logged-in user.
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

    const myListings = await db
      .select()
      .from(listings)
      .where(eq(listings.sellerId, user.id))
      .orderBy(desc(listings.createdAt));

    if (myListings.length === 0) {
      return NextResponse.json([]);
    }

    const images = await db
      .select()
      .from(listingImages)
      .where(
        inArray(
          listingImages.listingId,
          myListings.map((listing) => listing.id)
        )
      );

    const result = myListings.map((listing) => {
      const firstImage = images.find(
        (image) => image.listingId === listing.id
      );

      const imageUrl = firstImage
        ? supabase.storage
            .from("listing-images")
            .getPublicUrl(firstImage.storagePath).data.publicUrl
        : null;

      return {
        ...listing,
        imageUrl,
      };
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error fetching my listings:", error);

    return NextResponse.json(
      { error: "Failed to load your listings." },
      { status: 500 }
    );
  }
}
