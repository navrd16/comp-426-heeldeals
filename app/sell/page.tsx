
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

const supabase = createClient();

export default function SellPage() {
  const router = useRouter();

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState("Furniture");
  const [condition, setCondition] = useState("Good");
  const [image, setImage] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [uploadSuccess, setUploadSuccess] = useState(false);

  // Check whether the visitor is logged in.
  useEffect(() => {
    async function checkAuth() {
      const { data } = await supabase.auth.getUser();

      if (!data.user) {
        router.replace("/login");
      } else {
        setCheckingAuth(false);
      }
    }

    void checkAuth();
  }, [router]);

  async function handleSubmit(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();
    setError("");
    setUploadSuccess(false);
    setLoading(true);

    let createdListingId: string | null = null;

    try {
      // Step 1: Create the listing in PostgreSQL.
      const response = await fetch("/api/listings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title,
          description,
          price: Number(price),
          category,
          condition,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Failed to create listing."
        );
      }

      const listingId = result.listing?.id;

      if (!listingId) {
        throw new Error(
          "Listing created, but no listing ID was returned. Check Supabase before trying again."
        );
      }

      createdListingId = listingId;

      // Step 2: Upload the photo using the new listing ID.
      if (image) {
        const formData = new FormData();
        formData.append("file", image);

        const uploadResponse = await fetch(
          `/api/listings/${listingId}/images`,
          {
            method: "POST",
            body: formData,
          }
        );

        if (!uploadResponse.ok) {
          let uploadMessage = "Photo upload failed.";

          try {
            const uploadResult = await uploadResponse.json();
            uploadMessage = uploadResult.error || uploadMessage;
          } catch {
            // Use the default message if the response is not JSON.
          }

          throw new Error(uploadMessage);
        }
      }

      setUploadSuccess(true);

      alert("Your item has been listed successfully!");

      router.push("/");
      router.refresh();
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Something went wrong.";

      if (createdListingId) {
        setError(
          `Your listing was created, but the photo upload did not finish: ${message}. Do not submit again, or you may create a duplicate listing.`
        );
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  }

  if (checkingAuth) {
    return (
      <main className="min-h-screen bg-ice-blue flex items-center justify-center">
        <p className="text-unc-navy">
          Checking your account...
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-ice-blue">
      {/* NAVIGATION */}
      <nav className="bg-carolina px-6 py-5">
        <div className="max-w-4xl mx-auto">
          <Link
            href="/"
            className="text-2xl font-bold text-white"
          >
            HeelDeals
          </Link>
        </div>
      </nav>

      <div className="max-w-2xl mx-auto px-6 py-12">
        <h1 className="text-3xl font-bold text-unc-navy mb-2">
          Sell an Item
        </h1>

        <p className="text-gray-600 mb-8">
          Give your item a new home with a fellow Tar Heel.
        </p>

        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl shadow-sm border border-blue-100 p-8 space-y-6"
        >
          {/* ITEM TITLE */}
          <div>
            <label className="block font-medium text-unc-navy mb-2">
              Item Title
            </label>

            <input
              type="text"
              required
              maxLength={150}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. IKEA Study Desk"
              className="w-full border rounded-lg p-3 text-gray-900"
            />
          </div>

          {/* DESCRIPTION */}
          <div>
            <label className="block font-medium text-unc-navy mb-2">
              Description
            </label>

            <textarea
              value={description}
              maxLength={5000}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe your item..."
              rows={4}
              className="w-full border rounded-lg p-3 text-gray-900"
            />
          </div>

          {/* PRICE */}
          <div>
            <label className="block font-medium text-unc-navy mb-2">
              Price ($)
            </label>

            <input
              type="number"
              required
              min="0"
              max="99999999.99"
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="45.00"
              className="w-full border rounded-lg p-3 text-gray-900"
            />
          </div>

          {/* CATEGORY */}
          <div>
            <label className="block font-medium text-unc-navy mb-2">
              Category
            </label>

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full border rounded-lg p-3 text-gray-900"
            >
              <option>Furniture</option>
              <option>Electronics</option>
              <option>Textbooks</option>
              <option>Clothing</option>
              <option>Appliances</option>
              <option>Other</option>
            </select>
          </div>

          {/* CONDITION */}
          <div>
            <label className="block font-medium text-unc-navy mb-2">
              Condition
            </label>

            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value)}
              className="w-full border rounded-lg p-3 text-gray-900"
            >
              <option>New</option>
              <option>Like New</option>
              <option>Good</option>
              <option>Fair</option>
            </select>
          </div>

          {/* PRODUCT PHOTO */}
          <div>
            <label className="block font-medium text-unc-navy mb-2">
              Product Photo
            </label>

            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;

                if (
                  file &&
                  (!["image/jpeg", "image/png", "image/webp"].includes(
                    file.type
                  ) ||
                    file.size > 5 * 1024 * 1024)
                ) {
                  setError(
                    "Please select a JPG, PNG, or WebP image under 5 MB."
                  );
                  setImage(null);
                  e.target.value = "";
                  return;
                }

                setError("");
                setImage(file);
              }}
              className="w-full border rounded-lg p-3 text-gray-900 bg-white"
            />

            <p className="text-sm text-gray-500 mt-2">
              JPG, PNG, or WebP. Maximum size: 5 MB.
            </p>

            {image && (
              <div className="mt-3 bg-ice-blue rounded-lg p-3">
                <p className="text-sm text-unc-navy font-medium">
                  Selected photo: {image.name}
                </p>

                <p className="text-xs text-gray-500 mt-1">
                  {(image.size / (1024 * 1024)).toFixed(2)} MB
                </p>
              </div>
            )}
          </div>

          {/* ERROR */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-red-600 text-sm">
                {error}
              </p>
            </div>
          )}

          {/* SUCCESS */}
          {uploadSuccess && (
            <p className="text-green-700 text-sm">
              Your listing and photo were saved successfully!
            </p>
          )}

          {/* SUBMIT */}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-carolina hover:bg-unc-navy text-white font-semibold py-4 rounded-xl transition disabled:opacity-50 cursor-pointer"
          >
            {loading
              ? "Creating Listing..."
              : "Post Listing"}
          </button>
        </form>
      </div>
    </main>
  );
}
