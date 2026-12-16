import { useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useChat } from "../context/ChatContext";
import EmojiPicker from "./EmojiPicker";

function formatTime(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatDateLabel(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";

  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function ChatWindow() {
  const { user } = useAuth();
  const {
    selectedUser,
    messages,
    isPartnerTyping,
    loadingMessages,
    error,
    sendMessage,
    notifyTyping,
  } = useChat();

  const [text, setText] = useState("");
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const prevCountRef = useRef(0);

  useEffect(() => {
    if (messages.length > prevCountRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
    prevCountRef.current = messages.length;
  }, [messages]);

  useEffect(() => {
    prevCountRef.current = 0;
  }, [selectedUser]);

  const handleChange = (e) => {
    setText(e.target.value);
    if (e.target.value.trim()) {
      notifyTyping();
    }
  };

  const handleEmojiSelect = (emoji) => {
    setText((prev) => prev + emoji);
    notifyTyping();
    inputRef.current?.focus();
  };

  const handleSend = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    sendMessage(text);
    setText("");
  };

  if (!selectedUser) {
    return (
      <div className="card shadow-sm h-100 d-flex justify-content-center align-items-center text-muted">
        <p className="mb-0">Select a user on the left to start chatting.</p>
      </div>
    );
  }

  return (
    <div className="card shadow-sm h-100 d-flex flex-column">
      <div className="card-header bg-white d-flex align-items-center gap-2">
        <span
          className="rounded-circle bg-primary text-white d-inline-flex justify-content-center align-items-center fw-semibold"
          style={{ width: "36px", height: "36px" }}
        >
          {selectedUser[0]?.toUpperCase()}
        </span>
        <div>
          <div className="fw-semibold lh-sm">{selectedUser}</div>
          {isPartnerTyping && (
            <small className="text-success fst-italic">typing...</small>
          )}
        </div>
      </div>

      <div className="card-body overflow-auto flex-grow-1 bg-light">
        {error && (
          <div className="alert alert-danger py-2 small" role="alert">
            {error}
          </div>
        )}

        {loadingMessages ? (
          <div className="text-center text-muted py-4 small">
            Loading messages...
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center text-muted py-4 small">
            No messages yet. Say hello!
          </div>
        ) : (
          <div className="d-flex flex-column gap-2">
            {messages.map((msg, idx) => {
              const isMine = msg.sender === user?.username;
              const dateLabel = formatDateLabel(msg.createdAt);
              const prevDateLabel =
                idx > 0 ? formatDateLabel(messages[idx - 1].createdAt) : "";
              const showDateDivider = dateLabel && dateLabel !== prevDateLabel;

              return (
                <div key={msg._id || `${msg.createdAt}-${idx}`}>
                  {showDateDivider && (
                    <div className="text-center my-2">
                      <span className="badge bg-secondary-subtle text-secondary fw-normal">
                        {dateLabel}
                      </span>
                    </div>
                  )}

                  <div
                    className={`d-flex ${
                      isMine ? "justify-content-end" : "justify-content-start"
                    }`}
                  >
                    <div
                      className={`px-3 py-2 rounded-3 shadow-sm ${
                        isMine
                          ? "bg-primary text-white"
                          : "bg-white text-dark border"
                      }`}
                      style={{ maxWidth: "75%" }}
                    >
                      <div className="text-break">{msg.message}</div>
                      <div
                        className={`d-flex align-items-center justify-content-end gap-1 mt-1 ${
                          isMine ? "text-white-50" : "text-muted"
                        }`}
                        style={{ fontSize: "0.7rem" }}
                      >
                        <span
                          title={
                            msg.createdAt
                              ? new Date(msg.createdAt).toLocaleString()
                              : ""
                          }
                        >
                          {formatTime(msg.createdAt)}
                        </span>
                        {isMine && (
                          <span
                            title={msg.read ? "Read" : "Sent"}
                            className={
                              msg.read ? "text-info fw-bold" : "text-white-50"
                            }
                          >
                            {msg.read ? "✓✓" : "✓"}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {isPartnerTyping && (
        <div className="px-3 py-1 bg-white border-top small text-muted fst-italic">
          {selectedUser} is typing...
        </div>
      )}

      <div className="card-footer bg-white">
        <form onSubmit={handleSend} className="d-flex gap-2 align-items-center">
          <EmojiPicker onSelect={handleEmojiSelect} />
          <input
            ref={inputRef}
            type="text"
            className="form-control"
            placeholder={`Message ${selectedUser}...`}
            value={text}
            onChange={handleChange}
          />
          <button
            type="submit"
            className="btn btn-primary px-4"
            disabled={!text.trim()}
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
