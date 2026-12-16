import { useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useChat } from "../context/ChatContext";

function formatTime(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function ChatWindow() {
  const { user } = useAuth();
  const { selectedUser, messages, loadingMessages, error, sendMessage } =
    useChat();
  const [text, setText] = useState("");
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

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
          style={{ width: "32px", height: "32px" }}
        >
          {selectedUser[0]?.toUpperCase()}
        </span>
        <span className="fw-semibold">{selectedUser}</span>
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
              return (
                <div
                  key={msg._id || `${msg.createdAt}-${idx}`}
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
                      className={`small mt-1 text-end ${
                        isMine ? "text-white-50" : "text-muted"
                      }`}
                      style={{ fontSize: "0.7rem" }}
                    >
                      {formatTime(msg.createdAt)}
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      <div className="card-footer bg-white">
        <form onSubmit={handleSend} className="d-flex gap-2">
          <input
            type="text"
            className="form-control"
            placeholder={`Message ${selectedUser}...`}
            value={text}
            onChange={(e) => setText(e.target.value)}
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
