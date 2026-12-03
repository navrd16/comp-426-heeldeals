
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Props = {
  listingId: string;
};

export default function FavoriteButton({ listingId }: Props) {
  const router = useRouter();
  const [isFavorite, setIsFavorite] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function checkFavorite() {
      try {
        const supabase = createClient();
        const { data } = await supabase.auth.getUser();

        if (!data.user) {
          if (active) setLoading(false);
          return;
        }

        const response = await fetch("/api/favorites");

        if (!response.ok) throw new Error("Could not load favorites");

        const favorites = await response.json();

        if (active) {
          setIsFavorite(
            favorites.some(
              (item: { id: string }) => item.id === listingId
            )
          );
        }
      } catch {
        if (active) setError("Could not check favorites.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void checkFavorite();

    return () => {
      active = false;
    };
  }, [listingId]);

  async function toggleFavorite() {
    if (saving) return;

    setSaving(true);
    setError("");

    try {
      const supabase = createClient();
      const { data } = await supabase.auth.getUser();

      if (!data.user) {
        router.push("/login");
        return;
      }

      const response = await fetch(
        isFavorite
          ? `/api/favorites?listingId=${listingId}`
          : "/api/favorites",
        {
          method: isFavorite ? "DELETE" : "POST",
          ...(isFavorite
            ? {}
            : {
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ listingId }),
              }),
        }
      );

      if (!response.ok) {
        throw new Error("Failed to update favorites.");
      }

      setIsFavorite(!isFavorite);
    } catch {
      setError("Could not update favorites.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={toggleFavorite}
        disabled={loading || saving}
        aria-pressed={isFavorite}
        className={`w-full rounded-xl px-6 py-4 font-semibold transition cursor-pointer disabled:opacity-50 ${
          isFavorite
            ? "bg-red-50 text-red-600 border border-red-200"
            : "bg-carolina text-white hover:bg-unc-navy"
        }`}
      >
        {loading
          ? "Loading..."
          : saving
          ? "Saving..."
          : isFavorite
          ? "♥ Saved to Favorites"
          : "♡ Save to Favorites"}
      </button>

      {error && (
        <p className="mt-2 text-sm text-red-600">{error}</p>
      )}
    </div>
  );
}
