import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import api from "../api/axios";
import { useAuth } from "./AuthContext";

const ChatContext = createContext(null);

const MESSAGE_POLL_MS = 2000;
const SIDEBAR_POLL_MS = 3000;

function getReadMapKey(username) {
  return `chat_last_read_${username}`;
}

function loadReadMap(username) {
  if (!username) return {};
  try {
    const raw = localStorage.getItem(getReadMapKey(username));
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveReadMap(username, map) {
  if (!username) return;
  localStorage.setItem(getReadMapKey(username), JSON.stringify(map));
}

function haveMessagesChanged(prev, next) {
  const prevSynced = prev.filter(
    (m) => !(typeof m._id === "string" && m._id.startsWith("temp-"))
  );
  if (prevSynced.length !== next.length) return true;
  if (next.length === 0) return false;
  return prevSynced[prevSynced.length - 1]._id !== next[next.length - 1]._id;
}

export function ChatProvider({ children }) {
  const { user } = useAuth();
  const [rawUsers, setRawUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [unreadCounts, setUnreadCounts] = useState({});
  const [latestIncomingAt, setLatestIncomingAt] = useState({});
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [error, setError] = useState("");

  const selectedUserRef = useRef(selectedUser);

  useEffect(() => {
    selectedUserRef.current = selectedUser;
  }, [selectedUser]);

  const markUserRead = useCallback(
    (partner, timestampMs = Date.now()) => {
      if (!user?.username || !partner) return;
      const readMap = loadReadMap(user.username);
      if ((readMap[partner] || 0) < timestampMs) {
        readMap[partner] = timestampMs;
        saveReadMap(user.username, readMap);
      }
      setUnreadCounts((prev) => {
        if (!prev[partner]) return prev;
        const next = { ...prev };
        delete next[partner];
        return next;
      });
    },
    [user?.username]
  );

  const fetchUsers = useCallback(
    async ({ showLoader = true } = {}) => {
      if (!user?.username) return;
      if (showLoader) {
        setLoadingUsers(true);
        setError("");
      }
      try {
        const { data } = await api.get("/users", {
          params: { currentUser: user.username },
        });
        setRawUsers(Array.isArray(data) ? data : []);
      } catch (err) {
        if (showLoader) {
          setError(err.response?.data?.message || "Failed to load users.");
        }
      } finally {
        if (showLoader) {
          setLoadingUsers(false);
        }
      }
    },
    [user?.username]
  );

  const fetchIncoming = useCallback(async () => {
    if (!user?.username) return;
    try {
      const { data } = await api.get("/messages/incoming", {
        params: { receiver: user.username },
      });
      if (!Array.isArray(data)) return;

      const readMap = loadReadMap(user.username);
      const nextUnread = {};
      const nextLatest = {};

      for (const item of data) {
        if (!item?.sender || !item?.createdAt) continue;
        const msgTime = new Date(item.createdAt).getTime();
        if (Number.isNaN(msgTime)) continue;

        if (!nextLatest[item.sender] || msgTime > nextLatest[item.sender]) {
          nextLatest[item.sender] = msgTime;
        }

        if (item.sender === selectedUserRef.current) {
          if ((readMap[item.sender] || 0) < msgTime) {
            readMap[item.sender] = msgTime;
            saveReadMap(user.username, readMap);
          }
          continue;
        }

        const lastRead = readMap[item.sender] || 0;
        if (msgTime > lastRead) {
          nextUnread[item.sender] = (nextUnread[item.sender] || 0) + 1;
        }
      }

      setLatestIncomingAt(nextLatest);
      setUnreadCounts(nextUnread);
    } catch {
      // Ignore transient background poll errors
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

        const latestServerTime = serverMessages.reduce((max, m) => {
          const t = m?.createdAt ? new Date(m.createdAt).getTime() : 0;
          return t > max ? t : max;
        }, 0);
        if (latestServerTime > 0) {
          markUserRead(partner, latestServerTime);
        }

        setMessages((prev) => {
          if (!showLoader && !haveMessagesChanged(prev, serverMessages)) {
            return prev;
          }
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
    [user?.username, markUserRead]
  );

  const selectUser = useCallback(
    async (username) => {
      if (!user?.username || !username) return;
      setSelectedUser(username);
      selectedUserRef.current = username;
      markUserRead(username, Date.now());
      await fetchConversation(username, { showLoader: true });
    },
    [user?.username, markUserRead, fetchConversation]
  );

  useEffect(() => {
    if (!user?.username) {
      setRawUsers([]);
      setSelectedUser(null);
      setMessages([]);
      setUnreadCounts({});
      setLatestIncomingAt({});
      return;
    }

    fetchUsers({ showLoader: true });
    fetchIncoming();

    const sidebarTimer = setInterval(() => {
      fetchUsers({ showLoader: false });
      fetchIncoming();
    }, SIDEBAR_POLL_MS);

    return () => clearInterval(sidebarTimer);
  }, [user?.username, fetchUsers, fetchIncoming]);

  useEffect(() => {
    if (!user?.username || !selectedUser) return;

    const messageTimer = setInterval(() => {
      fetchConversation(selectedUser, { showLoader: false });
    }, MESSAGE_POLL_MS);

    return () => clearInterval(messageTimer);
  }, [user?.username, selectedUser, fetchConversation]);

  const users = useMemo(() => {
    return [...rawUsers].sort((a, b) => {
      const timeA = latestIncomingAt[a.username] || 0;
      const timeB = latestIncomingAt[b.username] || 0;
      if (timeB !== timeA) return timeB - timeA;
      return a.username.localeCompare(b.username);
    });
  }, [rawUsers, latestIncomingAt]);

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
