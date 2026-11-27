import { secureHttp } from "../security/browser";
import { tokenMemory } from "../security/browser";
import axios from "axios";

const instance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL, // .env dan oladi
});

secureHttp(instance);

instance.interceptors.request.use((config) => {
  const token = tokenMemory.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  const lang = localStorage.getItem("lang");
  if (lang) {
    config.headers["Accept-Language"] = lang;
  }

  // Set Content-Type to application/json only if not FormData
  if (!(config.data instanceof FormData)) {
    config.headers["Content-Type"] = "application/json";
  }

  return config;
});

export default instance;
