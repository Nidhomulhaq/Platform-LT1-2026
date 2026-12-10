"use client";

import * as React from "react";
import { Bot, MessageCircle, Send, X } from "lucide-react";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

const welcomeMessage: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Halo! Saya asisten bantuan LT-1. Ada yang ingin ditanyakan tentang penggunaan aplikasi?",
};

export function SupportChat() {
  const [isOpen, setIsOpen] = React.useState(false);
  const [messages, setMessages] = React.useState<ChatMessage[]>([
    welcomeMessage,
  ]);
  const [draft, setDraft] = React.useState("");
  const [isSending, setIsSending] = React.useState(false);
  const messageListRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!isOpen && !isSending) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isOpen, isSending]);

  React.useEffect(() => {
    messageListRef.current?.scrollTo({
      top: messageListRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, isSending]);

  const sendMessage = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const content = draft.trim();
    if (!content || isSending || content.length > 1200) return;

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content,
    };
    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setDraft("");
    setIsSending(true);

    try {
      const response = await fetch("/api/support-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages
            .filter((message) => message.id !== "welcome")
            .slice(-10)
            .map(({ role, content: messageContent }) => ({
              role,
              content: messageContent,
            })),
        }),
      });
      const result: unknown = await response.json();
      const reply =
        typeof result === "object" &&
        result !== null &&
        "reply" in result &&
        typeof result.reply === "string"
          ? result.reply
          : null;
      const error =
        typeof result === "object" &&
        result !== null &&
        "error" in result &&
        typeof result.error === "string"
          ? result.error
          : "Asisten tidak dapat membalas. Coba lagi nanti.";

      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: response.ok && reply ? reply : error,
        },
      ]);
    } catch (error) {
      console.error("Gagal mengirim pesan ke asisten bantuan.", error);
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: "Pesan gagal dikirim. Periksa koneksi lalu coba lagi.",
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="support-chat-root">
      {isOpen ? (
        <section
          aria-labelledby="support-chat-title"
          aria-modal="false"
          className="support-chat-panel"
          role="dialog"
        >
          <header className="support-chat-header">
            <span className="support-chat-avatar" aria-hidden="true">
              <Bot />
            </span>
            <div className="support-chat-heading">
              <strong id="support-chat-title">Bantuan LT-1</strong>
              <span>Asisten AI · Informasi bisa keliru</span>
            </div>
            <button
              aria-label="Tutup bantuan"
              className="support-chat-close"
              onClick={() => setIsOpen(false)}
              type="button"
            >
              <X aria-hidden="true" />
            </button>
          </header>

          <div
            aria-live="polite"
            className="support-chat-messages"
            ref={messageListRef}
          >
            {messages.map((message) => (
              <p
                className={`support-chat-message is-${message.role}`}
                key={message.id}
              >
                {message.content}
              </p>
            ))}
            {isSending ? (
              <p className="support-chat-message is-assistant" role="status">
                Sedang menyiapkan jawaban…
              </p>
            ) : null}
          </div>

          <p className="support-chat-privacy">
            Jangan kirim kata sandi, API key, atau data pribadi.
          </p>
          <form className="support-chat-form" onSubmit={sendMessage}>
            <label className="sr-only" htmlFor="support-chat-input">
              Tulis pertanyaan
            </label>
            <input
              autoComplete="off"
              id="support-chat-input"
              maxLength={1200}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Tulis pertanyaan..."
              value={draft}
            />
            <button
              aria-label="Kirim pertanyaan"
              className="support-chat-send"
              disabled={!draft.trim() || isSending}
              type="submit"
            >
              <Send aria-hidden="true" />
            </button>
          </form>
        </section>
      ) : null}

      <button
        aria-expanded={isOpen}
        aria-label={isOpen ? "Tutup bantuan LT-1" : "Buka bantuan LT-1"}
        className="support-chat-toggle"
        onClick={() => setIsOpen((open) => !open)}
        type="button"
      >
        {isOpen ? <X aria-hidden="true" /> : <MessageCircle aria-hidden="true" />}
        <span>{isOpen ? "Tutup" : "Butuh bantuan?"}</span>
      </button>
    </div>
  );
}
