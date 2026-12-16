import { useEffect, useRef, useState } from "react";

const EMOJIS = [
  "😀", "😂", "😊", "😍", "🥳", "😎",
  "🤔", "😅", "🤣", "😢", "🙏", "👍",
  "👎", "❤️", "🔥", "🎉", "✨", "💯",
  "🙌", "🤝", "👋", "✅", "🚀", "💬",
];

export default function EmojiPicker({ onSelect }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  return (
    <div ref={containerRef} className="position-relative">
      <button
        type="button"
        className="btn btn-outline-secondary"
        title="Add emoji"
        onClick={() => setOpen((prev) => !prev)}
      >
        😊
      </button>

      {open && (
        <div
          className="card shadow position-absolute bottom-100 start-0 mb-2 p-2"
          style={{ width: "240px", zIndex: 20 }}
        >
          <div className="d-flex flex-wrap gap-1">
            {EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                className="btn btn-light btn-sm fs-5 p-1"
                style={{ width: "34px", height: "34px", lineHeight: 1 }}
                onClick={() => {
                  onSelect(emoji);
                  setOpen(false);
                }}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
