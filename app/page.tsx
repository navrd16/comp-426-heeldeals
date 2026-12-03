
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";
import "@/app/globals.css";
import MarketplaceListings from "@/components/MarketplaceListings";

const supabase = createClient();

export default function Home() {
  const router = useRouter();

  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Check whether the visitor is logged in.
  useEffect(() => {
    async function checkUser() {
      const { data } = await supabase.auth.getUser();
      setUser(data.user);
      setLoading(false);
    }

    void checkUser();

    const { data: listener } =
      supabase.auth.onAuthStateChange((_event, session) => {
        setUser(session?.user ?? null);
      });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  // Log the user out.
  async function handleLogout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      alert(error.message);
      return;
    }

    setUser(null);
    router.refresh();
  }

  const displayName =
    user?.user_metadata?.name || user?.email || "Tar Heel";

  return (
    <main className="min-h-screen bg-ice-blue">

      {/* NAVIGATION */}
      <nav className="bg-carolina border-b border-white/20">
        <div className="max-w-7xl mx-auto px-6 py-5 flex items-center justify-between">

          <Link href="/" className="text-2xl font-extrabold text-white">
            HeelDeals
          </Link>

          <div className="flex items-center gap-5 text-sm font-medium text-white">

            {loading ? (
              <span>Loading...</span>
            ) : user ? (
              <>
                <span className="hidden md:inline">
                  Hi, {displayName}!
                </span>

                <Link href="/favorites" className="hover:underline">
                  Favorites
                </Link>

                <Link
                  href="/messages"
                  className="text-white font-semibold hover:underline"
                >
                  Messages
                </Link>

                <Link
                  href="/my-listings"
                  className="text-white font-semibold hover:underline"
                >
                  My Listings
                </Link>

                <Link href="/sell" className="hover:underline">
                  Sell
                </Link>

                <button
                  onClick={handleLogout}
                  className="bg-white text-unc-navy px-4 py-2 rounded-lg hover:bg-ice-blue cursor-pointer"
                >
                  Log Out
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className="hover:underline">
                  Log In
                </Link>

                <Link
                  href="/signup"
                  className="bg-white text-unc-navy px-4 py-2 rounded-lg hover:bg-ice-blue"
                >
                  Sign Up
                </Link>
              </>
            )}

          </div>
        </div>
      </nav>

      {/* HERO SECTION */}
      <section className="bg-carolina text-white">
        <div className="max-w-7xl mx-auto px-6 py-24 text-center">

          <p className="uppercase tracking-widest text-sm font-semibold mb-5">
            The UNC Student Marketplace
          </p>

          <h1 className="text-4xl md:text-6xl font-extrabold mb-6">
            Your Campus.
            <br />
            Your Marketplace.
          </h1>

          <p className="text-lg md:text-xl max-w-2xl mx-auto mb-9 text-white/90">
            Buy, sell, and discover deals with fellow Tar Heels.
            From textbooks to furniture, find everything you need
            right here in Chapel Hill.
          </p>

          <Link
            href={user ? "/sell" : "/signup"}
            className="inline-block bg-white text-unc-navy px-8 py-4 rounded-xl font-bold hover:bg-ice-blue transition"
          >
            {user ? "Sell an Item" : "Get Started"}
          </Link>

        </div>
      </section>

      {/* MARKETPLACE SECTION */}
      <section className="max-w-7xl mx-auto px-6 py-16">

        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-3xl font-bold text-unc-navy">
              Explore HeelDeals
            </h2>

            <p className="text-gray-600 mt-2">
              Great finds from students around campus.
            </p>
          </div>
        </div>

        <MarketplaceListings />
      </section>

      {/* FOOTER */}
      <footer className="bg-unc-navy text-white py-8 text-center">
        <p className="font-bold text-lg">HeelDeals</p>
        <p className="text-sm text-white/70 mt-2">
          Made for Tar Heels, by Tar Heels.
        </p>
      </footer>

    </main>
  );
}
