
import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { listings, listingImages } from "@/server/db/schema";
import { createClient } from "@/lib/supabase/server";
import { eq } from "drizzle-orm";

type RouteContext = {
  params: Promise<{ id: string }>;
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const allowedTypes: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

// POST /api/listings/[id]/images
export async function POST(
  request: Request,
  { params }: RouteContext
) {
  try {
    const { id } = await params;
    const supabase = await createClient();

    // 1. Verify user authentication.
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

    // 2. Verify the listing belongs to this user.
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
        { error: "You can only upload to your own listings." },
        { status: 403 }
      );
    }

    // 3. Read the uploaded file.
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please select an image." },
        { status: 400 }
      );
    }

    if (
      !allowedTypes[file.type] ||
      file.size === 0 ||
      file.size > MAX_FILE_SIZE
    ) {
      return NextResponse.json(
        { error: "Use a JPG, PNG, or WebP image under 5 MB." },
        { status: 400 }
      );
    }

    const extension = allowedTypes[file.type];

    // Verify the file signature, not just the declared MIME type.
    const bytes = new Uint8Array(await file.arrayBuffer());

    const isJpeg =
      file.type === "image/jpeg" &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff;

    const isPng =
      file.type === "image/png" &&
      [137, 80, 78, 71, 13, 10, 26, 10]
        .every((byte, i) => bytes[i] === byte);

    const isWebp =
      file.type === "image/webp" &&
      String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";

    if (!isJpeg && !isPng && !isWebp) {
      return NextResponse.json(
        { error: "Invalid image file." },
        { status: 400 }
      );
    }

    // 4. Generate a unique storage path.
    const fileName = `${crypto.randomUUID()}.${extension}`;

    const storagePath = `${user.id}/${id}/${fileName}`;

    // 5. Upload to Supabase Storage using the
    // authenticated user's session.
    const { error: uploadError } = await supabase.storage
      .from("listing-images")
      .upload(storagePath, bytes, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      console.error("Storage upload failed:", uploadError);

      return NextResponse.json(
        { error: "Failed to upload image." },
        { status: 500 }
      );
    }

    // 6. Save the image's storage path in PostgreSQL.
    const [newImage] = await db
      .insert(listingImages)
      .values({
        listingId: id,
        storagePath,
      })
      .returning();

    // 7. Generate a public image URL.
    const { data: publicData } = supabase.storage
      .from("listing-images")
      .getPublicUrl(storagePath);

    return NextResponse.json(
      {
        success: true,
        image: newImage,
        url: publicData.publicUrl,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Image upload error:", error);

    return NextResponse.json(
      { error: "Failed to upload image." },
      { status: 500 }
    );
  }
}
