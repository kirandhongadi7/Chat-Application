import axios from "axios";

export const API_URL =
  import.meta.env.VITE_API_URL || "https://chat-application-two-gamma.vercel.app";

const api = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const saved = localStorage.getItem("chat_user");
  if (saved) {
    try {
      const { token } = JSON.parse(saved);
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      localStorage.removeItem("chat_user");
    }
  }
  return config;
});

export default api;
