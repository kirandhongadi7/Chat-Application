import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import api from "../api/axios";
import { useAuth } from "./AuthContext";

const ChatContext = createContext(null);

const POLL_INTERVAL_MS = 2500;

export function ChatProvider({ children }) {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [unreadCounts, setUnreadCounts] = useState({});
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [error, setError] = useState("");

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

  const fetchConversation = useCallback(
    async (partner, { showLoader = false } = {}) => {
      if (!user?.username || !partner) return;
      if (showLoader) {
        setLoadingMessages(true);
        setError("");
      }
      try {
        const { data } = await api.get("/messages", {
          params: { sender: user.username, receiver: partner },
        });
        if (selectedUserRef.current !== partner) return;
        const serverMessages = Array.isArray(data) ? data : [];
        setMessages((prev) => {
          const pending = prev.filter(
            (m) => typeof m._id === "string" && m._id.startsWith("temp-")
          );
          return [...serverMessages, ...pending];
        });
      } catch (err) {
        if (showLoader && selectedUserRef.current === partner) {
          setError(err.response?.data?.message || "Failed to load messages.");
          setMessages([]);
        }
      } finally {
        if (showLoader && selectedUserRef.current === partner) {
          setLoadingMessages(false);
        }
      }
    },
    [user?.username]
  );

  const selectUser = useCallback(
    async (username) => {
      if (!user?.username || !username) return;
      setSelectedUser(username);
      selectedUserRef.current = username;
      setUnreadCounts((prev) => {
        if (!prev[username]) return prev;
        const next = { ...prev };
        delete next[username];
        return next;
      });
      await fetchConversation(username, { showLoader: true });
    },
    [user?.username, fetchConversation]
  );

  useEffect(() => {
    if (!user?.username) {
      setUsers([]);
      setSelectedUser(null);
      setMessages([]);
      setUnreadCounts({});
      return;
    }

    fetchUsers();
  }, [user?.username, fetchUsers]);

  useEffect(() => {
    if (!user?.username || !selectedUser) return;

    const timerId = setInterval(() => {
      fetchConversation(selectedUser, { showLoader: false });
    }, POLL_INTERVAL_MS);

    return () => clearInterval(timerId);
  }, [user?.username, selectedUser, fetchConversation]);

  const sendMessage = async (text) => {
    const trimmed = text.trim();
    if (!trimmed || !user?.username || !selectedUser) {
      return;
    }

    const tempId = `temp-${Date.now()}`;
    const targetUser = selectedUser;
    const optimisticMsg = {
      _id: tempId,
      sender: user.username,
      receiver: targetUser,
      message: trimmed,
      createdAt: new Date().toISOString(),
    };

    setError("");
    setMessages((prev) => [...prev, optimisticMsg]);

    try {
      const { data } = await api.post("/messages", {
        sender: user.username,
        receiver: targetUser,
        message: trimmed,
      });
      setMessages((prev) =>
        prev.map((m) => (m._id === tempId ? data : m))
      );
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m._id !== tempId));
      setError(err.response?.data?.message || "Failed to send message.");
    }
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
