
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

      // Create or retrieve an existing conversation.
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

      if (!conversationId) {
        throw new Error("Conversation ID was not returned.");
      }

      // Navigate to the conversation.
      router.push(`/messages/${conversationId}`);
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
        {loading ? "Opening Conversation..." : "Contact Seller"}
      </button>

      {error && (
        <p className="text-red-600 text-sm mt-2">
          {error}
        </p>
      )}
    </div>
  );
}
