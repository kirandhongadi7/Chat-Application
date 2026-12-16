import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { io } from "socket.io-client";
import api, { API_URL } from "../api/axios";
import { useAuth } from "./AuthContext";

const ChatContext = createContext(null);

export function ChatProvider({ children }) {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [unreadCounts, setUnreadCounts] = useState({});
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [error, setError] = useState("");

  const socketRef = useRef(null);
  const selectedUserRef = useRef(selectedUser);

  useEffect(() => {
    selectedUserRef.current = selectedUser;
  }, [selectedUser]);

  const fetchUsers = useCallback(async () => {
    if (!user?.username) return;
    setLoadingUsers(true);
    setError("");
    try {
      const { data } = await api.get("/users", {
        params: { currentUser: user.username },
      });
      setUsers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load users.");
    } finally {
      setLoadingUsers(false);
    }
  }, [user?.username]);

  const selectUser = useCallback(
    async (username) => {
      if (!user?.username || !username) return;
      setSelectedUser(username);
      setUnreadCounts((prev) => {
        if (!prev[username]) return prev;
        const next = { ...prev };
        delete next[username];
        return next;
      });

      setLoadingMessages(true);
      setError("");
      try {
        const { data } = await api.get("/messages", {
          params: { sender: user.username, receiver: username },
        });
        setMessages(Array.isArray(data) ? data : []);
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load messages.");
        setMessages([]);
      } finally {
        setLoadingMessages(false);
      }
    },
    [user?.username]
  );

  useEffect(() => {
    if (!user?.username) {
      setUsers([]);
      setSelectedUser(null);
      setMessages([]);
      setUnreadCounts({});
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      return;
    }

    fetchUsers();

    const socket = io(API_URL);
    socketRef.current = socket;

    socket.on("receive_message", (data) => {
      if (!data || data.receiver !== user.username) return;

      if (data.sender === selectedUserRef.current) {
        setMessages((prev) => [
          ...prev,
          { ...data, createdAt: data.createdAt || new Date().toISOString() },
        ]);
      } else {
        setUnreadCounts((prev) => ({
          ...prev,
          [data.sender]: (prev[data.sender] || 0) + 1,
        }));
      }
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [user?.username, fetchUsers]);

  const sendMessage = (text) => {
    const trimmed = text.trim();
    if (!trimmed || !user?.username || !selectedUser || !socketRef.current) {
      return;
    }

    const payload = {
      sender: user.username,
      receiver: selectedUser,
      message: trimmed,
    };

    socketRef.current.emit("send_message", payload);
    setMessages((prev) => [
      ...prev,
      { ...payload, createdAt: new Date().toISOString() },
    ]);
  };

  return (
    <ChatContext.Provider
      value={{
        users,
        selectedUser,
        messages,
        unreadCounts,
        loadingUsers,
        loadingMessages,
        error,
        fetchUsers,
        selectUser,
        sendMessage,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) {
    throw new Error("useChat must be used inside ChatProvider");
  }
  return ctx;
}
