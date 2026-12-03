
import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { listings } from "@/server/db/schema";
import { createClient } from "@/lib/supabase/server";
import { desc, eq } from "drizzle-orm";
import { listingImages } from "@/server/db/schema";
import { inArray } from "drizzle-orm";

const categories = [
  "Furniture",
  "Electronics",
  "Textbooks",
  "Clothing",
  "Appliances",
  "Other",
];

const conditions = [
  "New",
  "Like New",
  "Good",
  "Fair",
];

// POST /api/listings
// Creates a new marketplace listing.
export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    // Verify the logged-in user.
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

    const { title, description, price, category, condition } =
      body;

    // Validate submitted information.
    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.length > 150 ||
      (description !== undefined &&
        (typeof description !== "string" ||
          description.length > 5000)) ||
      typeof price !== "number" ||
      !Number.isFinite(price) ||
      price < 0 ||
      price > 99999999.99 ||
      !categories.includes(category) ||
      !conditions.includes(condition)
    ) {
      return NextResponse.json(
        { error: "Please enter valid listing information." },
        { status: 400 }
      );
    }

    // Insert listing into PostgreSQL.
    const [newListing] = await db
      .insert(listings)
      .values({
        sellerId: user.id,
        title: title.trim(),
        description: description?.trim() ?? "",
        price: price.toFixed(2),
        category,
        condition,
        status: "available",
      })
      .returning();

    return NextResponse.json(
      {
        success: true,
        listing: newListing,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error creating listing:", error);

    return NextResponse.json(
      { error: "Failed to create listing." },
      { status: 500 }
    );
  }
}



export async function GET() {
  try {
    const supabase = await createClient();

    const allListings = await db
      .select()
      .from(listings)
      .where(eq(listings.status, "available"))
      .orderBy(desc(listings.createdAt));

    if (allListings.length === 0) {
      return NextResponse.json([]);
    }

    // Find photos associated with these listings.
    const images = await db
      .select()
      .from(listingImages)
      .where(
        inArray(
          listingImages.listingId,
          allListings.map((listing) => listing.id)
        )
      );

    // Attach the first photo URL to each listing.
    const listingsWithImages = allListings.map((listing) => {
      const image = images.find(
        (item) => item.listingId === listing.id
      );

      const imageUrl = image
        ? supabase.storage
            .from("listing-images")
            .getPublicUrl(image.storagePath).data.publicUrl
        : null;

      return {
        ...listing,
        imageUrl,
      };
    });

    return NextResponse.json(listingsWithImages);
  } catch (error) {
    console.error("Error fetching listings:", error);

    return NextResponse.json(
      { error: "Failed to fetch listings." },
      { status: 500 }
    );
  }
}

