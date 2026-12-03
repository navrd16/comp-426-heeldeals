
"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import FavoriteButton from "@/components/FavoriteButton";
import ContactSellerButton from "@/components/ContactSellerButton";

type Listing = {
  id: string;
  title: string;
  description: string | null;
  price: string;
  category: string;
  condition: string;
  status: string;
  sellerId: string;
  sellerName: string;
  createdAt: string;
  imageUrls?: string[];
};

function ListingDetailsContent() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [listing, setListing] = useState<Listing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadListing() {
      setLoading(true);
      setError("");

      try {
        const response = await fetch(
          `/api/listings/${encodeURIComponent(id)}`
        );

        if (!response.ok) {
          if (response.status === 404) {
            throw new Error("This listing could not be found.");
          }

          throw new Error("Failed to load listing.");
        }

        const data: Listing = await response.json();
        setListing(data);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong."
        );
      } finally {
        setLoading(false);
      }
    }

    void loadListing();
  }, [id]);

  return (
    <main className="min-h-screen bg-ice-blue">
      {/* Navigation */}
      <nav className="bg-carolina px-6 py-5">
        <div className="max-w-6xl mx-auto flex justify-between items-center">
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
            Back to Marketplace
          </Link>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-6 py-10">
        <Link
          href="/"
          className="text-carolina font-semibold hover:underline"
        >
          ← Browse all listings
        </Link>

        {loading ? (
          <p className="mt-10 text-unc-navy">
            Loading listing...
          </p>
        ) : error ? (
          <div className="bg-white rounded-2xl p-10 mt-8">
            <p className="text-red-600">{error}</p>
          </div>
        ) : listing ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-8">
            {/* Image placeholder */}
            
            {/* Product Image */}
            <div className="bg-white rounded-2xl border border-blue-100 overflow-hidden shadow-sm">
              <div className="h-80 md:h-[440px] bg-blue-100 flex items-center justify-center overflow-hidden">
                {listing.imageUrls && listing.imageUrls.length > 0 ? (
                  <img
                    src={listing.imageUrls[0]}
                    alt={listing.title}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <span className="text-8xl">🛍️</span>
                )}
              </div>
            </div>


            {/* Product details */}
            <div className="bg-white rounded-2xl border border-blue-100 shadow-sm p-8">
              <p className="text-carolina font-semibold mb-3">
                {listing.category}
              </p>

              <h1 className="text-3xl md:text-4xl font-bold text-unc-navy">
                {listing.title}
              </h1>

              <p className="text-4xl font-bold text-carolina mt-5">
                ${Number(listing.price).toFixed(2)}
              </p>

              <div className="flex gap-3 mt-6 flex-wrap">
                <span className="bg-ice-blue text-unc-navy px-4 py-2 rounded-lg text-sm font-medium">
                  {listing.condition}
                </span>

                <span className="bg-ice-blue text-unc-navy px-4 py-2 rounded-lg text-sm font-medium capitalize">
                  {listing.status}
                </span>
              </div>

              <hr className="my-7 border-blue-100" />

              <h2 className="font-bold text-xl text-unc-navy mb-3">
                Description
              </h2>

              <p className="text-gray-600 whitespace-pre-wrap">
                {listing.description || "No description provided."}
              </p>

              <hr className="my-7 border-blue-100" />

              <h2 className="font-bold text-lg text-unc-navy mb-3">
                Seller Information
              </h2>

              <div className="bg-ice-blue rounded-xl p-4">
                <p className="font-semibold text-unc-navy">
                  {listing.sellerName}
                </p>

                <p className="text-sm text-gray-600 mt-1">
                  HeelDeals Seller
                </p>
              </div>

              <p className="text-sm text-gray-500 mt-6">
                Posted{" "}
                {new Date(listing.createdAt).toLocaleDateString()}
              </p>

              <div className="mt-6 space-y-3">
                <FavoriteButton listingId={listing.id} />

                <ContactSellerButton
                  listingId={listing.id}
                  sellerId={listing.sellerId}
                />
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}

import { Suspense } from "react";

export default function ListingDetailsPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-ice-blue p-10 text-unc-navy">
        Loading listing...
      </div>
    }>
      <ListingDetailsContent />
    </Suspense>
  );
}