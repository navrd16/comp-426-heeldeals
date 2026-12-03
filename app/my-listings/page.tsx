
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type MyListing = {
  id: string;
  title: string;
  description: string | null;
  price: string;
  category: string;
  condition: string;
  status: string;
  createdAt: string;
  imageUrl: string | null;
};

export default function MyListingsPage() {
  const router = useRouter();

  const [listings, setListings] = useState<MyListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

const [updatingId, setUpdatingId] = useState<string | null>(null);

async function changeListingStatus(
  listingId: string,
  newStatus: "available" | "sold"
) {
  if (updatingId) return;

  const confirmed = window.confirm(
    newStatus === "sold"
      ? "Mark this item as sold? It will disappear from the public marketplace."
      : "Make this item available for sale again?"
  );

  if (!confirmed) return;

  setUpdatingId(listingId);
  setError("");

  try {
    const response = await fetch(
      `/api/listings/${listingId}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status: newStatus,
        }),
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.error || "Failed to update listing."
      );
    }

    // Update the dashboard immediately.
    setListings((previous) =>
      previous.map((listing) =>
        listing.id === listingId
          ? { ...listing, status: newStatus }
          : listing
      )
    );
  } catch (err) {
    setError(
      err instanceof Error
        ? err.message
        : "Could not update listing."
    );
  } finally {
    setUpdatingId(null);
  }
}


  useEffect(() => {
    let active = true;

    async function loadMyListings() {
      try {
        const supabase = createClient();

        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!active) return;

        // Only logged-in students can access their listings.
        if (!user) {
          router.replace("/login");
          return;
        }

        const response = await fetch("/api/my-listings", {
          cache: "no-store",
        });

        if (response.status === 401) {
          router.replace("/login");
          return;
        }

        if (!response.ok) {
          throw new Error("Failed to load your listings.");
        }

        const data: MyListing[] = await response.json();

        if (active) {
          setListings(data);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Something went wrong."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadMyListings();

    return () => {
      active = false;
    };
  }, [router]);

  const availableCount = listings.filter(
    (listing) => listing.status === "available"
  ).length;

  const soldCount = listings.filter(
    (listing) => listing.status === "sold"
  ).length;

  return (
    <main className="min-h-screen bg-ice-blue">
      {/* NAVIGATION */}
      <nav className="bg-carolina px-6 py-5">
        <div className="max-w-6xl mx-auto flex justify-between items-center gap-4">
          <Link
            href="/"
            className="text-2xl font-extrabold text-white"
          >
            HeelDeals
          </Link>

          <Link
            href="/"
            className="text-white font-medium hover:underline"
          >
            Marketplace
          </Link>
        </div>
      </nav>

      <section className="max-w-6xl mx-auto px-6 py-12">
        {/* PAGE HEADER */}
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-unc-navy">
              My Listings
            </h1>

            <p className="text-gray-600 mt-2">
              Manage the items you're selling on campus.
            </p>
          </div>

          <Link
            href="/sell"
            className="inline-block bg-carolina hover:bg-unc-navy text-white font-semibold px-6 py-3 rounded-xl transition text-center"
          >
            + Post New Listing
          </Link>
        </div>

        {/* LOADING / ERROR */}
        {loading ? (
          <p className="text-unc-navy">
            Loading your listings...
          </p>
        ) : error ? (
          <div className="bg-white border border-red-200 rounded-2xl p-8">
            <p className="text-red-600">{error}</p>
          </div>
        ) : (
          <>
            {/* STATS */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10">
              <div className="bg-white border border-blue-100 rounded-2xl p-6">
                <p className="text-gray-500 text-sm">
                  Total Listings
                </p>
                <p className="text-3xl font-bold text-unc-navy mt-2">
                  {listings.length}
                </p>
              </div>

              <div className="bg-white border border-blue-100 rounded-2xl p-6">
                <p className="text-gray-500 text-sm">
                  Available
                </p>
                <p className="text-3xl font-bold text-carolina mt-2">
                  {availableCount}
                </p>
              </div>

              <div className="bg-white border border-blue-100 rounded-2xl p-6">
                <p className="text-gray-500 text-sm">
                  Sold
                </p>
                <p className="text-3xl font-bold text-unc-navy mt-2">
                  {soldCount}
                </p>
              </div>
            </div>

            {/* EMPTY STATE */}
            {listings.length === 0 ? (
              <div className="bg-white border border-blue-100 rounded-2xl p-12 text-center">
                <h2 className="text-xl font-bold text-unc-navy">
                  You haven't posted anything yet.
                </h2>

                <p className="text-gray-600 mt-3">
                  Have something you no longer need?
                  Give it a new home with another Tar Heel.
                </p>

                <Link
                  href="/sell"
                  className="inline-block mt-6 bg-carolina hover:bg-unc-navy text-white font-semibold px-6 py-3 rounded-xl transition"
                >
                  Sell Your First Item
                </Link>
              </div>
            ) : (
              /* LISTING CARDS */
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {listings.map((listing) => (
                  <div
                    key={listing.id}
                    className="bg-white rounded-2xl border border-blue-100 overflow-hidden shadow-sm hover:shadow-lg transition"
                  >
                    {/* IMAGE */}
                    <div className="h-48 bg-blue-100 flex items-center justify-center overflow-hidden">
                      {listing.imageUrl ? (
                        <img
                          src={listing.imageUrl}
                          alt={listing.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-5xl">
                          🛍️
                        </span>
                      )}
                    </div>

                    {/* DETAILS */}
                    <div className="p-5">
                      <div className="flex justify-between items-center gap-2">
                        <p className="text-sm text-carolina font-semibold">
                          {listing.category}
                        </p>

                        <span
                          className={`text-xs font-semibold px-3 py-1 rounded-full capitalize ${
                            listing.status === "available"
                              ? "bg-green-100 text-green-700"
                              : listing.status === "sold"
                              ? "bg-gray-200 text-gray-700"
                              : "bg-yellow-100 text-yellow-800"
                          }`}
                        >
                          {listing.status}
                        </span>
                      </div>

                      <h2 className="text-xl font-bold text-unc-navy mt-3">
                        {listing.title}
                      </h2>

                      <p className="text-2xl font-bold text-carolina mt-2">
                        ${Number(listing.price).toFixed(2)}
                      </p>

                      <p className="text-sm text-gray-500 mt-2">
                        {listing.condition}
                      </p>

                      <p className="text-gray-600 text-sm mt-3 line-clamp-2">
                        {listing.description ||
                          "No description provided."}
                      </p>

                      <p className="text-xs text-gray-400 mt-4">
                        Posted{" "}
                        {new Date(
                          listing.createdAt
                        ).toLocaleDateString()}
                      </p>

                      
                      {/* SELLER CONTROLS */}
                      <div className="border-t border-blue-100 mt-5 pt-4 space-y-3">
                        <Link
                          href={`/listing/${listing.id}`}
                          className="block w-full bg-carolina hover:bg-unc-navy text-white text-center font-semibold py-3 rounded-xl transition"
                        >
                          View Listing
                        </Link>

                        <Link
                          href={`/my-listings/${listing.id}/edit`}
                          className="block w-full border-2 border-carolina text-carolina hover:bg-ice-blue text-center font-semibold py-3 rounded-xl transition"
                        >
                          Edit Listing
                        </Link>

                        <button
                          type="button"
                          onClick={() =>
                            changeListingStatus(
                              listing.id,
                              listing.status === "sold" ? "available" : "sold"
                            )
                          }
                          disabled={updatingId !== null}
                          className={`w-full font-semibold py-3 rounded-xl transition cursor-pointer disabled:opacity-50 ${
                            listing.status === "sold"
                              ? "bg-green-100 text-green-800 hover:bg-green-200"
                              : "bg-unc-navy text-white hover:bg-slate-700"
                          }`}
                        >
                          {updatingId === listing.id
                            ? "Updating..."
                            : listing.status === "sold"
                            ? "Relist Item"
                            : "Mark as Sold"}
                        </button>
                      </div>

                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}
