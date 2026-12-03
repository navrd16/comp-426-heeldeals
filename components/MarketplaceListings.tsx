
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Listing = {
  id: string;
  title: string;
  description: string | null;
  price: string;
  category: string;
  condition: string;
  status: string;
  imageUrl: string | null;
};

export default function MarketplaceListings() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadListings() {
      try {
        const response = await fetch("/api/listings");

        if (!response.ok) {
          throw new Error("Failed to load listings");
        }

        const data: Listing[] = await response.json();
        setListings(data);
      } catch {
        setError("Could not load marketplace listings.");
      } finally {
        setLoading(false);
      }
    }

    void loadListings();
  }, []);

  if (loading) {
    return (
      <p className="text-unc-navy">
        Loading listings...
      </p>
    );
  }

  if (error) {
    return (
      <p className="text-red-600">
        {error}
      </p>
    );
  }

  if (listings.length === 0) {
    return (
      <div className="bg-white p-12 rounded-xl text-center">
        <p className="text-gray-600">
          No listings yet. Be the first to sell something!
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      {listings.map((listing) => (
        <Link
          key={listing.id}
          href={`/listing/${listing.id}`}
          className="block bg-white rounded-2xl border border-blue-100 overflow-hidden shadow-sm hover:shadow-lg transition"
        >
          {/* PRODUCT IMAGE */}
          <div className="h-44 bg-blue-100 flex items-center justify-center overflow-hidden">
            {listing.imageUrl ? (
              <img
                src={listing.imageUrl}
                alt={listing.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-5xl">🛍️</span>
            )}
          </div>

          {/* LISTING DETAILS */}
          <div className="p-5">
            <p className="text-sm text-carolina font-medium">
              {listing.category}
            </p>

            <h3 className="text-xl font-bold text-unc-navy mt-2">
              {listing.title}
            </h3>

            <p className="text-2xl font-bold text-carolina mt-2">
              ${Number(listing.price).toFixed(2)}
            </p>

            <p className="text-sm text-gray-500 mt-2">
              Condition: {listing.condition}
            </p>

            <p className="text-gray-600 text-sm mt-3 line-clamp-2">
              {listing.description || "No description provided."}
            </p>
          </div>
        </Link>
      ))}
    </div>
  );
}
