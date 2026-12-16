import { useState } from "react";
import { useChat } from "../context/ChatContext";

export default function UserList() {
  const {
    users,
    selectedUser,
    unreadCounts,
    loadingUsers,
    fetchUsers,
    selectUser,
  } = useChat();
  const [search, setSearch] = useState("");

  const filteredUsers = users.filter((u) =>
    u.username.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div className="card shadow-sm h-100">
      <div className="card-header bg-white d-flex justify-content-between align-items-center">
        <span className="fw-semibold">Chats</span>
        <button
          type="button"
          className="btn btn-sm btn-outline-secondary"
          onClick={fetchUsers}
          disabled={loadingUsers}
        >
          {loadingUsers ? "..." : "Refresh"}
        </button>
      </div>

      <div className="p-2 border-bottom">
        <input
          type="search"
          className="form-control form-control-sm"
          placeholder="Search users..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="list-group list-group-flush overflow-auto flex-grow-1">
        {loadingUsers && users.length === 0 ? (
          <div className="text-center text-muted py-4 small">
            Loading users...
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="text-center text-muted py-4 small">
            No users found
          </div>
        ) : (
          filteredUsers.map((u) => {
            const isActive = selectedUser === u.username;
            const unread = unreadCounts[u.username] || 0;

            return (
              <button
                key={u._id || u.username}
                type="button"
                className={`list-group-item list-group-item-action d-flex justify-content-between align-items-center ${
                  isActive ? "active" : ""
                }`}
                onClick={() => selectUser(u.username)}
              >
                <div className="d-flex align-items-center gap-2 text-truncate">
                  <span
                    className={`rounded-circle d-inline-flex justify-content-center align-items-center fw-semibold ${
                      isActive
                        ? "bg-white text-primary"
                        : "bg-primary text-white"
                    }`}
                    style={{ width: "32px", height: "32px", flexShrink: 0 }}
                  >
                    {u.username[0]?.toUpperCase()}
                  </span>
                  <span className="text-truncate">{u.username}</span>
                </div>

                {unread > 0 && (
                  <span className="badge bg-danger rounded-pill">{unread}</span>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
