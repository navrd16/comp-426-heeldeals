"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type FavoriteListing = {
  id: string;
  title: string;
  description: string | null;
  price: string;
  category: string;
  condition: string;
  status: string;
  imageUrl: string | null;
};

export default function FavoritesPage() {
  const router = useRouter();
  const [favorites, setFavorites] = useState<FavoriteListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadFavorites() {
      try {
        const supabase = createClient();
        const { data } = await supabase.auth.getUser();

        if (!data.user) {
          router.replace("/login");
          return;
        }

        const response = await fetch("/api/favorites", {
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("Failed to load favorites.");
        }

        const result: FavoriteListing[] = await response.json();

        if (active) setFavorites(result);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Something went wrong."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadFavorites();

    return () => {
      active = false;
    };
  }, [router]);

  return (
    <main className="min-h-screen bg-ice-blue">
      <nav className="bg-carolina px-6 py-5">
        <div className="max-w-6xl mx-auto">
          <Link
            href="/"
            className="text-white text-2xl font-extrabold"
          >
            HeelDeals
          </Link>
        </div>
      </nav>

      <section className="max-w-6xl mx-auto px-6 py-12">
        <h1 className="text-3xl font-bold text-unc-navy">
          My Favorites
        </h1>

        <p className="text-gray-600 mt-2 mb-8">
          Keep track of your favorite campus deals.
        </p>

        {loading ? (
          <p className="text-unc-navy">Loading favorites...</p>
        ) : error ? (
          <p className="text-red-600">{error}</p>
        ) : favorites.length === 0 ? (
          <div className="bg-white border border-blue-100 rounded-2xl p-12 text-center">
            <p className="text-gray-600">
              You haven't saved any listings yet.
            </p>

            <Link
              href="/"
              className="inline-block mt-5 text-carolina font-semibold hover:underline"
            >
              Explore Marketplace
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {favorites.map((listing) => (
              <Link
                key={listing.id}
                href={`/listing/${listing.id}`}
                className="bg-white rounded-2xl border border-blue-100 overflow-hidden shadow-sm hover:shadow-lg transition"
              >
                {/* Show the saved listing's real product photo. */}
                <div className="h-44 bg-blue-100 flex items-center justify-center overflow-hidden">
                  {listing.imageUrl ? (
                    <img
                      src={listing.imageUrl}
                      alt={listing.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-5xl">♥</span>
                  )}
                </div>

                <div className="p-5">
                  <p className="text-sm text-carolina font-medium">
                    {listing.category}
                  </p>

                  <h2 className="text-xl font-bold text-unc-navy mt-2">
                    {listing.title}
                  </h2>

                  <p className="text-2xl font-bold text-carolina mt-2">
                    ${Number(listing.price).toFixed(2)}
                  </p>

                  <p className="text-sm text-gray-500 mt-2">
                    {listing.condition} · {listing.status}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
