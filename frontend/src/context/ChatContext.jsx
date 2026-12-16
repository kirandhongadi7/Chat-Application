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

const MESSAGE_POLL_MS = 1500;
const SIDEBAR_POLL_MS = 3000;
const TYPING_THROTTLE_MS = 1500;
const TYPING_STOP_DELAY_MS = 2000;

function haveMessagesChanged(prev, next) {
  const prevSynced = prev.filter(
    (m) => !(typeof m._id === "string" && m._id.startsWith("temp-"))
  );
  if (prevSynced.length !== next.length) return true;
  if (next.length === 0) return false;
  if (prevSynced[prevSynced.length - 1]._id !== next[next.length - 1]._id) {
    return true;
  }
  return prevSynced.some((m, i) => Boolean(m.read) !== Boolean(next[i]?.read));
}

export function ChatProvider({ children }) {
  const { user } = useAuth();
  const [rawUsers, setRawUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [unreadCounts, setUnreadCounts] = useState({});
  const [latestIncomingAt, setLatestIncomingAt] = useState({});
  const [isPartnerTyping, setIsPartnerTyping] = useState(false);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [error, setError] = useState("");

  const selectedUserRef = useRef(selectedUser);
  const lastTypingSentAtRef = useRef(0);
  const typingStopTimerRef = useRef(null);

  useEffect(() => {
    selectedUserRef.current = selectedUser;
  }, [selectedUser]);

  const sendTypingStatus = useCallback(
    async (partner, isTyping) => {
      if (!user?.username || !partner) return;
      try {
        await api.post("/typing", {
          sender: user.username,
          receiver: partner,
          isTyping,
        });
      } catch {
        // Ignore transient typing update errors
      }
    },
    [user?.username]
  );

  const stopTyping = useCallback(
    (partner = selectedUserRef.current) => {
      if (typingStopTimerRef.current) {
        clearTimeout(typingStopTimerRef.current);
        typingStopTimerRef.current = null;
      }
      if (lastTypingSentAtRef.current > 0 && partner) {
        lastTypingSentAtRef.current = 0;
        sendTypingStatus(partner, false);
      }
    },
    [sendTypingStatus]
  );

  const notifyTyping = useCallback(() => {
    const partner = selectedUserRef.current;
    if (!user?.username || !partner) return;

    const now = Date.now();
    if (now - lastTypingSentAtRef.current >= TYPING_THROTTLE_MS) {
      lastTypingSentAtRef.current = now;
      sendTypingStatus(partner, true);
    }

    if (typingStopTimerRef.current) {
      clearTimeout(typingStopTimerRef.current);
    }
    typingStopTimerRef.current = setTimeout(() => {
      lastTypingSentAtRef.current = 0;
      sendTypingStatus(partner, false);
    }, TYPING_STOP_DELAY_MS);
  }, [user?.username, sendTypingStatus]);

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

      const nextUnread = {};
      const nextLatest = {};

      for (const item of data) {
        if (!item?.sender || !item?.createdAt) continue;
        const msgTime = new Date(item.createdAt).getTime();
        if (!Number.isNaN(msgTime)) {
          if (!nextLatest[item.sender] || msgTime > nextLatest[item.sender]) {
            nextLatest[item.sender] = msgTime;
          }
        }

        if (item.sender !== selectedUserRef.current && item.read === false) {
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
        const [messagesRes, typingRes] = await Promise.all([
          api.get("/messages", {
            params: { sender: user.username, receiver: partner },
          }),
          api.get("/typing", {
            params: { sender: partner, receiver: user.username },
          }),
        ]);

        if (selectedUserRef.current !== partner) return;

        const serverMessages = Array.isArray(messagesRes.data)
          ? messagesRes.data
          : [];
        setIsPartnerTyping(Boolean(typingRes.data?.isTyping));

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
    [user?.username]
  );

  const selectUser = useCallback(
    async (username) => {
      if (!user?.username || !username) return;
      if (selectedUserRef.current && selectedUserRef.current !== username) {
        stopTyping(selectedUserRef.current);
      }
      setSelectedUser(username);
      selectedUserRef.current = username;
      setIsPartnerTyping(false);
      setUnreadCounts((prev) => {
        if (!prev[username]) return prev;
        const next = { ...prev };
        delete next[username];
        return next;
      });
      await fetchConversation(username, { showLoader: true });
    },
    [user?.username, stopTyping, fetchConversation]
  );

  useEffect(() => {
    if (!user?.username) {
      setRawUsers([]);
      setSelectedUser(null);
      setMessages([]);
      setUnreadCounts({});
      setLatestIncomingAt({});
      setIsPartnerTyping(false);
      return;
    }

    fetchUsers({ showLoader: true });
    fetchIncoming();

    const sidebarTimer = setInterval(() => {
      fetchUsers({ showLoader: false });
      fetchIncoming();
    }, SIDEBAR_POLL_MS);

    return () => {
      clearInterval(sidebarTimer);
      stopTyping();
    };
  }, [user?.username, fetchUsers, fetchIncoming, stopTyping]);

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
    stopTyping(targetUser);

    const optimisticMsg = {
      _id: tempId,
      sender: user.username,
      receiver: targetUser,
      message: trimmed,
      read: false,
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
        isPartnerTyping,
        loadingUsers,
        loadingMessages,
        error,
        fetchUsers,
        selectUser,
        sendMessage,
        notifyTyping,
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
