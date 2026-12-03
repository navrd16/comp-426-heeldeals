
"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Listing = {
  id: string;
  sellerId: string;
  title: string;
  description: string | null;
  price: string;
  category: string;
  condition: string;
};

function EditListingContent() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState("Furniture");
  const [condition, setCondition] = useState("Good");

  useEffect(() => {
    let active = true;

    async function loadListing() {
      try {
        const supabase = createClient();

        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!active) return;

        if (!user) {
          router.replace("/login");
          return;
        }

        const response = await fetch(
          `/api/listings/${encodeURIComponent(id)}`,
          { cache: "no-store" }
        );

        if (!response.ok) {
          throw new Error("Could not load this listing.");
        }

        const listing: Listing = await response.json();

        if (listing.sellerId !== user.id) {
          throw new Error("You cannot edit another seller's listing.");
        }

        if (!active) return;

        setTitle(listing.title);
        setDescription(listing.description ?? "");
        setPrice(listing.price);
        setCategory(listing.category);
        setCondition(listing.condition);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load listing."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadListing();

    return () => {
      active = false;
    };
  }, [id, router]);

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        `/api/listings/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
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
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Failed to update listing."
        );
      }

      router.push("/my-listings");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-ice-blue">
      <nav className="bg-carolina px-6 py-5">
        <div className="max-w-4xl mx-auto">
          <Link
            href="/"
            className="text-white text-2xl font-extrabold"
          >
            HeelDeals
          </Link>
        </div>
      </nav>

      <section className="max-w-2xl mx-auto px-6 py-12">
        <Link
          href="/my-listings"
          className="text-carolina font-semibold hover:underline"
        >
          ← Back to My Listings
        </Link>

        <h1 className="text-3xl font-bold text-unc-navy mt-6 mb-2">
          Edit Listing
        </h1>

        <p className="text-gray-600 mb-8">
          Update your product details.
        </p>

        {loading ? (
          <p className="text-unc-navy">Loading listing...</p>
        ) : error && !title ? (
          <p className="text-red-600">{error}</p>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl border border-blue-100 shadow-sm p-8 space-y-6"
          >
            <div>
              <label className="block font-medium text-unc-navy mb-2">
                Item Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={150}
                required
                className="w-full border rounded-lg p-3 text-gray-900"
              />
            </div>

            <div>
              <label className="block font-medium text-unc-navy mb-2">
                Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={5000}
                rows={4}
                className="w-full border rounded-lg p-3 text-gray-900"
              />
            </div>

            <div>
              <label className="block font-medium text-unc-navy mb-2">
                Price ($)
              </label>
              <input
                type="number"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                min="0"
                max="99999999.99"
                step="0.01"
                required
                className="w-full border rounded-lg p-3 text-gray-900"
              />
            </div>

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

            {error && (
              <p className="text-sm text-red-600">{error}</p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full bg-carolina hover:bg-unc-navy text-white font-semibold py-4 rounded-xl transition disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Saving Changes..." : "Save Changes"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}

export default function EditListingPage() {
  return (
    <Suspense
      fallback={
        <p className="p-10 text-unc-navy">
          Loading listing editor...
        </p>
      }
    >
      <EditListingContent />
    </Suspense>
  );
}
