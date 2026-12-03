
import { NextResponse } from "next/server";
import { db } from "@/server/db";
import {
  listings,
  profiles,
  listingImages,
} from "@/server/db/schema";
import { createClient } from "@/lib/supabase/server";
import { and, eq } from "drizzle-orm";

type RouteContext = {
  params: Promise<{ id: string }>;
};

// GET /api/listings/[id]
// Returns one listing, its seller information, and photos.
export async function GET(
  _request: Request,
  { params }: RouteContext
) {
  try {
    const { id } = await params;

    // Verify the listing ID is a UUID.
    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!uuidPattern.test(id)) {
      return NextResponse.json(
        { error: "Invalid listing ID." },
        { status: 400 }
      );
    }

    // 1. Fetch the listing and seller information.
    const [result] = await db
      .select({
        id: listings.id,
        title: listings.title,
        description: listings.description,
        price: listings.price,
        category: listings.category,
        condition: listings.condition,
        status: listings.status,
        createdAt: listings.createdAt,
        sellerId: listings.sellerId,
        sellerName: profiles.name,
      })
      .from(listings)
      .innerJoin(
        profiles,
        eq(listings.sellerId, profiles.id)
      )
      .where(eq(listings.id, id))
      .limit(1);

    if (!result) {
      return NextResponse.json(
        { error: "Listing not found." },
        { status: 404 }
      );
    }

    // 2. Find all photos linked to this listing.
    const images = await db
      .select()
      .from(listingImages)
      .where(eq(listingImages.listingId, id));

    // 3. Convert storage paths into public photo URLs.
    const supabase = await createClient();

    const imageUrls = images.map((image) => {
      const { data } = supabase.storage
        .from("listing-images")
        .getPublicUrl(image.storagePath);

      return data.publicUrl;
    });

    // 4. Return listing details, seller, and photos.
    return NextResponse.json({
      ...result,
      imageUrls,
    });
  } catch (error) {
    console.error("Error fetching listing:", error);

    return NextResponse.json(
      { error: "Failed to fetch listing." },
      { status: 500 }
    );
  }
}


// PATCH /api/listings/[id]
// Allows the listing owner to edit details or change status.
export async function PATCH(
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

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!uuidPattern.test(id)) {
      return NextResponse.json(
        { error: "Invalid listing ID." },
        { status: 400 }
      );
    }

    // Check listing ownership.
    const [listing] = await db
      .select()
      .from(listings)
      .where(eq(listings.id, id))
      .limit(1);

    if (!listing) {
      return NextResponse.json(
        { error: "Listing not found." },
        { status: 404 }
      );
    }

    if (listing.sellerId !== user.id) {
      return NextResponse.json(
        { error: "You can only edit your own listings." },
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

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return NextResponse.json(
        { error: "Invalid listing data." },
        { status: 400 }
      );
    }

    const data = body as Record<string, unknown>;
    const changes: Partial<typeof listings.$inferInsert> = {};

    const allowedFields = new Set([
      "title",
      "description",
      "price",
      "category",
      "condition",
      "status",
    ]);

    if (
      Object.keys(data).some((field) => !allowedFields.has(field))
    ) {
      return NextResponse.json(
        { error: "Unsupported listing field." },
        { status: 400 }
      );
    }

    // Validate fields that are being updated.
    if ("title" in data) {
      if (
        typeof data.title !== "string" ||
        !data.title.trim() ||
        data.title.trim().length > 150
      ) {
        return NextResponse.json(
          { error: "Title must be 1-150 characters." },
          { status: 400 }
        );
      }

      changes.title = data.title.trim();
    }

    if ("description" in data) {
      if (
        typeof data.description !== "string" ||
        data.description.length > 5000
      ) {
        return NextResponse.json(
          { error: "Description must be under 5000 characters." },
          { status: 400 }
        );
      }

      changes.description = data.description.trim();
    }

    if ("price" in data) {
      const price = data.price;

      if (
        (typeof price !== "number" &&
          typeof price !== "string") ||
        String(price).trim() === "" ||
        !Number.isFinite(Number(price)) ||
        Number(price) < 0 ||
        Number(price) > 99999999.99 ||
        Math.round(Number(price) * 100) / 100 !== Number(price)
      ) {
        return NextResponse.json(
          { error: "Enter a valid price with up to 2 decimal places." },
          { status: 400 }
        );
      }

      changes.price = Number(price).toFixed(2);
    }

    if ("category" in data) {
      const categories = [
        "Furniture",
        "Electronics",
        "Textbooks",
        "Clothing",
        "Appliances",
        "Other",
      ];

      if (
        typeof data.category !== "string" ||
        !categories.includes(data.category)
      ) {
        return NextResponse.json(
          { error: "Invalid category." },
          { status: 400 }
        );
      }

      changes.category = data.category;
    }

    if ("condition" in data) {
      const conditions = ["New", "Like New", "Good", "Fair"];

      if (
        typeof data.condition !== "string" ||
        !conditions.includes(data.condition)
      ) {
        return NextResponse.json(
          { error: "Invalid condition." },
          { status: 400 }
        );
      }

      changes.condition = data.condition;
    }

    if ("status" in data) {
      if (
        data.status !== "available" &&
        data.status !== "sold"
      ) {
        return NextResponse.json(
          { error: "Invalid listing status." },
          { status: 400 }
        );
      }

      changes.status = data.status;
    }

    if (Object.keys(changes).length === 0) {
      return NextResponse.json(
        { error: "No changes provided." },
        { status: 400 }
      );
    }

    // Include ownership in the UPDATE condition too.
    const [updatedListing] = await db
      .update(listings)
      .set(changes)
      .where(
        and(
          eq(listings.id, id),
          eq(listings.sellerId, user.id)
        )
      )
      .returning();

    if (!updatedListing) {
      return NextResponse.json(
        { error: "Listing could not be updated." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      listing: updatedListing,
    });
  } catch (error) {
    console.error("Error updating listing:", error);

    return NextResponse.json(
      { error: "Failed to update listing." },
      { status: 500 }
    );
  }
}
