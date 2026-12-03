
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Conversation = {
  id: string;
  listingId: string;
  buyerId: string;
  sellerId: string;
  createdAt: string;
  listingTitle: string;
  listingPrice: string;
  listingStatus: string;
};

export default function MessagesPage() {
  const router = useRouter();

  const [conversations, setConversations] = useState<
    Conversation[]
  >([]);
  const [currentUserId, setCurrentUserId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadConversations() {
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

        setCurrentUserId(user.id);

        const response = await fetch("/api/conversations", {
          cache: "no-store",
        });

        if (response.status === 401) {
          router.replace("/login");
          return;
        }

        if (!response.ok) {
          throw new Error("Failed to load conversations.");
        }

        const data: Conversation[] = await response.json();

        if (active) {
          setConversations(data);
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

    void loadConversations();

    return () => {
      active = false;
    };
  }, [router]);

  return (
    <main className="min-h-screen bg-ice-blue">
      {/* NAVBAR */}
      <nav className="bg-carolina px-6 py-5">
        <div className="max-w-6xl mx-auto flex justify-between items-center gap-4">
          <Link
            href="/"
            className="text-white text-2xl font-extrabold"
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

      {/* INBOX */}
      <section className="max-w-4xl mx-auto px-6 py-12">
        <h1 className="text-3xl font-bold text-unc-navy">
          My Messages
        </h1>

        <p className="text-gray-600 mt-2 mb-8">
          Keep track of your conversations with buyers and
          sellers.
        </p>

        {loading ? (
          <p className="text-unc-navy">
            Loading conversations...
          </p>
        ) : error ? (
          <div className="bg-white border border-red-200 rounded-2xl p-8">
            <p className="text-red-600">
              {error}
            </p>
          </div>
        ) : conversations.length === 0 ? (
          <div className="bg-white border border-blue-100 rounded-2xl p-12 text-center">
            <div className="text-5xl mb-4">
              💬
            </div>

            <h2 className="text-xl font-bold text-unc-navy">
              No conversations yet
            </h2>

            <p className="text-gray-600 mt-2">
              Find something you like and contact the seller
              to start chatting.
            </p>

            <Link
              href="/"
              className="inline-block mt-6 bg-carolina hover:bg-unc-navy text-white font-semibold px-6 py-3 rounded-xl transition"
            >
              Explore Marketplace
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {conversations.map((conversation) => {
              const isBuyer =
                conversation.buyerId === currentUserId;

              return (
                <Link
                  key={conversation.id}
                  href={`/messages/${conversation.id}`}
                  className="block bg-white rounded-2xl border border-blue-100 p-6 shadow-sm hover:shadow-lg hover:border-carolina transition"
                >
                  <div className="flex items-center gap-5">
                    {/* LISTING ICON */}
                    <div className="hidden sm:flex w-16 h-16 shrink-0 bg-ice-blue rounded-xl items-center justify-center text-3xl">
                      💬
                    </div>

                    {/* CONVERSATION DETAILS */}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-carolina font-semibold">
                        {isBuyer
                          ? "Chatting with Seller"
                          : "Chatting with Buyer"}
                      </p>

                      <h2 className="text-xl font-bold text-unc-navy mt-1 truncate">
                        {conversation.listingTitle}
                      </h2>

                      <p className="text-carolina font-bold mt-1">
                        $
                        {Number(
                          conversation.listingPrice
                        ).toFixed(2)}
                      </p>

                      <p className="text-sm text-gray-500 mt-2">
                        Started{" "}
                        {new Date(
                          conversation.createdAt
                        ).toLocaleDateString()}
                      </p>
                    </div>

                    {/* STATUS */}
                    <div className="text-right shrink-0">
                      <span className="text-xs font-medium bg-ice-blue text-unc-navy rounded-full px-3 py-2 capitalize">
                        {conversation.listingStatus}
                      </span>

                      <p className="text-sm text-carolina font-semibold mt-4">
                        Open Chat →
                      </p>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
