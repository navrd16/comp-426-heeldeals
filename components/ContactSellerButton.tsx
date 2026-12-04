
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Props = {
  listingId: string;
  sellerId: string;
};

export default function ContactSellerButton({
  listingId,
  sellerId,
}: Props) {
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleContactSeller() {
    if (loading) return;

    setLoading(true);
    setError("");

    try {
      // Check whether the buyer is logged in.
      const supabase = createClient();

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login");
        return;
      }

      // Prevent students from contacting themselves.
      if (user.id === sellerId) {
        setError("You cannot message yourself.");
        return;
      }

      // Reuse a conversation only if a message has already been sent.
      const response = await fetch("/api/conversations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          listingId,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Failed to start conversation."
        );
      }

      const conversationId = result.conversation?.id;

      if (conversationId) {
        router.push(`/messages/${conversationId}`);
      } else {
        router.push(
          `/messages/new?listingId=${encodeURIComponent(listingId)}`
        );
      }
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

  return (
    <div>
      <button
        type="button"
        onClick={handleContactSeller}
        disabled={loading}
        className="w-full bg-unc-navy hover:bg-carolina text-white font-semibold px-6 py-4 rounded-xl transition disabled:opacity-50 cursor-pointer"
      >
        {loading ? "Opening Messages..." : "Contact Seller"}
      </button>

      {error && (
        <p className="text-red-600 text-sm mt-2">
          {error}
        </p>
      )}
    </div>
  );
}
