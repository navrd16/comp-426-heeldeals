
"use client";

import {
  Suspense,
  useEffect,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import {
  useParams,
  useRouter,
  useSearchParams,
} from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Conversation = {
  id: string;
  listingId: string;
  buyerId: string;
  sellerId: string;
  listingTitle: string;
};

type Message = {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  createdAt: string;
};

type ChatResponse = {
  conversation: Conversation;
  messages: Message[];
  currentUserId: string;
};

function ChatContent() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const searchParams = useSearchParams();
  const listingId = searchParams.get("listingId");

  const [conversation, setConversation] =
    useState<Conversation | null>(null);

  const [messages, setMessages] = useState<Message[]>([]);
  const [currentUserId, setCurrentUserId] = useState("");
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const bottomRef = useRef<HTMLDivElement | null>(null);

  // Load messages and refresh them every 5 seconds.
  useEffect(() => {
    let active = true;
    let fetching = false;

    async function loadMessages() {
      if (fetching) return;
      fetching = true;

      try {
        if (id === "new") {
          if (!listingId) {
            throw new Error("A listing is required to start a chat.");
          }

          const supabase = createClient();
          const {
            data: { user },
          } = await supabase.auth.getUser();

          if (!user) {
            router.replace("/login");
            return;
          }

          const response = await fetch(
            `/api/listings/${encodeURIComponent(listingId)}`,
            { cache: "no-store" }
          );
          const data = await response.json();

          if (!response.ok) {
            throw new Error(data.error || "Failed to load listing.");
          }

          if (!active) return;

          setConversation({
            id: "new",
            listingId: data.id,
            buyerId: user.id,
            sellerId: data.sellerId,
            listingTitle: data.title,
          });
          setMessages([]);
          setCurrentUserId(user.id);
          setError("");
          return;
        }

        const response = await fetch(
          `/api/conversations/${encodeURIComponent(id)}/messages`,
          { cache: "no-store" }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error || "Failed to load conversation."
          );
        }

        if (!active) return;

        const result = data as ChatResponse;

        setConversation(result.conversation);
        setMessages(result.messages);
        setCurrentUserId(result.currentUserId);
        setError("");
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Something went wrong."
          );
        }
      } finally {
        fetching = false;
        if (active) setLoading(false);
      }
    }

    void loadMessages();

    const interval =
      id === "new"
        ? null
        : setInterval(() => {
            void loadMessages();
          }, 5000);

    return () => {
      active = false;
      if (interval) clearInterval(interval);
    };
  }, [id, listingId, router]);

  // Scroll down when a new message arrives.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages]);

  async function handleSend(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    const content = draft.trim();

    if (!content || sending) return;

    setSending(true);
    setError("");

    try {
      const response = await fetch(
        `/api/conversations/${encodeURIComponent(id)}/messages`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(
            id === "new" ? { content, listingId } : { content }
          ),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Failed to send message."
        );
      }

      const newMessage: Message = result.message;

      setMessages((previous) =>
        previous.some((message) => message.id === newMessage.id)
          ? previous
          : [...previous, newMessage]
      );

      setDraft("");

      if (id === "new" && result.conversation?.id) {
        router.replace(`/messages/${result.conversation.id}`);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to send message."
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="min-h-screen bg-ice-blue">
      {/* Navigation */}
      <nav className="bg-carolina px-6 py-5">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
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

      <div className="max-w-3xl mx-auto px-4 py-8">
        {loading ? (
          <p className="text-unc-navy">
            Loading conversation...
          </p>
        ) : !conversation ? (
          <div className="bg-white rounded-2xl p-8">
            <p className="text-red-600">
              {error || "Conversation not found."}
            </p>

            <Link
              href="/"
              className="inline-block mt-4 text-carolina font-semibold"
            >
              Back to Marketplace
            </Link>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-blue-100 shadow-sm overflow-hidden">
            {/* Conversation header */}
            <div className="border-b border-blue-100 p-5">
              <p className="text-sm text-carolina font-semibold">
                HeelDeals Messages
              </p>

              <h1 className="text-2xl font-bold text-unc-navy mt-1">
                {conversation.listingTitle}
              </h1>

              <p className="text-sm text-gray-500 mt-2">
                {currentUserId === conversation.buyerId
                  ? "Chatting with the seller"
                  : "Chatting with the buyer"}
              </p>

              <Link
                href={`/listing/${conversation.listingId}`}
                className="inline-block mt-3 text-sm text-carolina font-semibold hover:underline"
              >
                View Listing
              </Link>
            </div>

            {/* Messages */}
            <div className="h-[420px] overflow-y-auto bg-slate-50 p-5 space-y-4">
              {messages.length === 0 ? (
                <div className="h-full flex items-center justify-center text-center">
                  <div>
                    <p className="text-unc-navy font-semibold">
                      No messages yet
                    </p>

                    <p className="text-gray-500 text-sm mt-2">
                      Send a message to start this conversation. It will appear in your inbox after you send it.
                    </p>
                  </div>
                </div>
              ) : (
                messages.map((message) => {
                  const mine =
                    message.senderId === currentUserId;

                  return (
                    <div
                      key={message.id}
                      className={`flex ${
                        mine
                          ? "justify-end"
                          : "justify-start"
                      }`}
                    >
                      <div
                        className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                          mine
                            ? "bg-unc-navy text-white"
                            : "bg-white border border-blue-100 text-unc-navy"
                        }`}
                      >
                        <p className="text-sm whitespace-pre-wrap break-words">
                          {message.content}
                        </p>

                        <p
                          className={`text-xs mt-2 ${
                            mine
                              ? "text-blue-200"
                              : "text-gray-400"
                          }`}
                        >
                          {new Date(
                            message.createdAt
                          ).toLocaleTimeString([], {
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}

              <div ref={bottomRef} />
            </div>

            {/* Error */}
            {error && (
              <div className="px-5 pt-3">
                <p className="text-sm text-red-600">
                  {error}
                </p>
              </div>
            )}

            {/* Message input */}
            <form
              onSubmit={handleSend}
              className="border-t border-blue-100 p-4 flex items-center gap-3"
            >
              <input
                type="text"
                value={draft}
                maxLength={2000}
                onChange={(event) =>
                  setDraft(event.target.value)
                }
                placeholder="Type your message..."
                aria-label="Message"
                className="flex-1 min-w-0 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-carolina"
              />

              <button
                type="submit"
                disabled={sending || !draft.trim()}
                className="bg-carolina hover:bg-unc-navy text-white font-semibold px-5 py-3 rounded-xl transition disabled:opacity-50 cursor-pointer"
              >
                {sending ? "Sending..." : "Send"}
              </button>
            </form>
          </div>
        )}
      </div>
    </main>
  );
}

export default function ChatPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-ice-blue p-10 text-unc-navy">
          Loading conversation...
        </main>
      }
    >
      <ChatContent />
    </Suspense>
  );
}
