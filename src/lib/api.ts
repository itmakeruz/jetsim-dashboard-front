import { Transaction, TransactionsListResponse } from "@/types/transactions";
import { UsersListResponse } from "@/types/users";
import axios from "./axios";
export interface GetParams {
  [key: string]: any;
  page?: number;
}
const getList = <T>(url: string, params: GetParams = {}) => {
  const { page, ...rest } = params;
  const finalParams = { ...rest, ...(page && page > 1 ? { page } : {}) };
  return axios.get<T>(url, { params: finalParams }).then((res) => res.data);
};
const get = <T>(url: string) => axios.get<T>(url).then((res) => res.data);
export const reportsAPI = {
  getSales: (params?: GetParams) => getList<any>("/reports/sales", params),
  getSalesExcel: (params?: GetParams) =>
    axios.get("/reports/sales/excel", { params, responseType: "blob" }),
};

// Auth API - Exact match from api-data.json
export const authAPI = {
  login: (data) => axios.post("/auth/login", data),
  logout: () => axios.post("/auth/logout"),
  getProfile: () => axios.get("/auth/me-staff"),
};

// News API - Exact match from api-data.json
export const newsAPI = {
  getNews: () => axios.get("/news"),
  createNews: (data) => axios.post("/news", data),
  getNewsById: (id) => axios.get(`/news/${id}`),
  updateNews: (id, data) => axios.put(`/news/${id}`, data),
  deleteNews: (id) => axios.delete(`/news/${id}`),
};

// FAQs API - Exact match from api-data.json
export const faqsAPI = {
  getFaqs: () => axios.get("/faqs"),
  createFaq: (data) => axios.post("/faqs", data),
  getFaqById: (id) => axios.get(`/faqs/${id}`),
  updateFaq: (id, data) => axios.put(`/faqs/${id}`, data),
  deleteFaq: (id) => axios.delete(`/faqs/${id}`),
};

// Dashboard API
export const dashboardAPI = {
  getDashboard: (params?: any) => axios.get("/dashboard", { params }),
};

// Site API - Exact match from api-data.json
export const siteAPI = {
  // News
  getNews: () => axios.get("/news"),
  createNews: (data) => axios.post("/news", data),
  updateNews: (id, data) => axios.put(`/news/${id}`, data),
  deleteNews: (id) => axios.delete(`/news/${id}`),
  getNewsById: (id) => axios.get(`/news/${id}`),

  // FAQ
  getFaq: () => axios.get("/faqs"),
  createFaq: (data) => axios.post("/faqs", data),
  updateFaq: (id, data) => axios.put(`/faqs/${id}`, data),
  deleteFaq: (id) => axios.delete(`/faqs/${id}`),
  getFaqById: (id) => axios.get(`/faqs/${id}`),
};

export const ordersAPI = {
  // Admin Orders
  getOrders: (params) => axios.get("/order/admin", { params }),

  // Заказ из админки: сотрудник сам принял оплату, eSIM выдаётся как после онлайн-оплаты
  createAdminOrder: (data: {
    tariff_id: number;
    quantity: number;
    client_email: string;
    client_name?: string;
    client_phone?: string;
    payment_method: "CASH" | "CARD" | "TRANSFER" | "OTHER";
    comment?: string;
    request_id: string;
  }) => axios.post("/order/admin", data),
  searchTariffsForOrder: (search: string) =>
    axios.get("/tariff/admin", { params: { search: search || undefined, size: 20 } }),

  // Отмена заказа сотрудником: причина обязательна, пишется в историю заказа
  cancelAdminOrder: (id: number | string, reason: string) =>
    axios.post(`/order/admin/${id}/cancel`, { reason }),

  // Пошаговая история выдачи: что отправили партнёру, что он ответил, где застряло
  getOrderHistory: (id: number | string) =>
    axios.get(`/order/admin/${id}/history`),

  // QR-код eSIM: эндпоинт закрыт гардом, поэтому тянем блобом через axios,
  // а не подставляем в <img src> напрямую
  getSimQrCode: (simId: number | string) =>
    axios.get(`/sims/${simId}/qr`, { responseType: "blob" }),

  // Product Orders
  getProductOrders: (params) => axios.get("/product-orders", { params }),
  createProductOrder: (data) => axios.post("/product-orders/create", data),
  getProductOrderById: (id) => axios.get(`/product-orders/${id}`),
  updateProductOrder: (id, data) => axios.put(`/product-orders/${id}`, data),
  deleteProductOrder: (id) => axios.delete(`/product-orders/${id}`),

  // Customer Orders
  getCustomerOrders: () => axios.get("/customer/order-simcard/my-orders"),
  getCustomerArchiveOrders: () =>
    axios.get("/customer/order-simcard/my-archive-orders"),
  checkOrderBalance: (id) => axios.get(`/customer/order-simcard/balance/${id}`),

  // Sim Card Orders
  getSimOrders: () => axios.get("/order-simcard/all"),
  createSimOrder: (data) => axios.post("/order-simcard/create", data),
  updateSimOrder: (id, data) => axios.put(`/order-simcard/${id}`, data),
  deleteSimOrder: (id) => axios.delete(`/order-simcard/${id}`),
};

// Legacy API exports for backward compatibility
export const referenceAPI = {
  get: (endpoint, params) => axios.get(endpoint, { params }),
  // Region Groups (Categories)
  getRegionGroups: (search: string | null, page: number = 1, size?: number) => {
    const params: {
      search?: string | null;
      page?: number;
      size?: number;
    } = {};

    if (search) params.search = search;
    if (page > 1) params.page = page;
    if (size) params.size = size;
    return axios.get("/region-group/admin", { params });
  },
  createRegionGroup: (data) =>
    axios.post("/region-group", data, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  updateRegionGroup: (id, data) =>
    axios.patch(`/region-group/${id}`, data, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  deleteRegionGroup: (id) => axios.delete(`/region-group/${id}`),

  // Regions
  getRegions: (
    search?: string | null,
    page: number = 1,
    size: number = 500,
  ) => {
    const params: {
      search?: string | null;
      page?: number;
      size?: number;
    } = {};

    if (search) params.search = search;
    if (page > 1) params.page = page;
    if (size) params.size = size;
    return axios.get("/region/admin", { params });
  },
  createRegion: (data) =>
    axios.post("/region", data, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  updateRegion: (id, data) =>
    axios.patch(`/region/${id}`, data, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  deleteRegion: (id) => axios.delete(`/region/${id}`),
  getRegionById: (id) => axios.get(`/region/${id}`),

  // Tariffs
  getTariffs: (search: string | null, page: number = 1, withoutHidden = false) => {
    const params: {
      search?: string | null;
      page?: number;
      hide_site?: "false";
    } = {};

    if (search) params.search = search;
    if (withoutHidden) params.hide_site = "false";
    if (page > 1) params.page = page;
    return axios.get("/tariff/admin", { params });
  },
  createTariff: (data) => axios.post("/tariff", data),
  updateTariff: (id, data) => axios.patch(`/tariff/${id}`, data),
  deleteTariff: (id) => axios.delete(`/tariff/${id}`),

  // Tariff Types
  getTariffTypes: () => {
    return axios.get("/statics/tariff-type");
  },
  createTariffType: (data) => axios.post("/statics/tariff-type", data),
  updateTariffType: (id, data) => axios.put(`/statics/tariff-type/${id}`, data),
  deleteTariffType: (id) => axios.delete(`/statics/tariff-type/${id}`),

  // Partners
  getPartners: (params) => axios.get("/partner", { params }),
  createPartner: (data) => axios.post("/partner", data),
  updatePartner: (id, data) => axios.patch(`/partner/${id}`, data),
  deletePartner: (id) => axios.delete(`/partner/${id}`),

  // Users
  getUsers: (params?: GetParams) =>
    getList<UsersListResponse>("/users", params),
  getUserById: (id: string | number) => axios.get(`/users/${id}`),

  // Transactions
  getTransactions: (params?: GetParams) =>
    getList<TransactionsListResponse>("/transaction", params),
  getTransactionById: (id: string | number) =>
    get<Transaction>(`/transaction/${id}`),
  getTransactionsExcel: (params?: GetParams) =>
    axios.get("/transaction/export/excel", { params, responseType: "blob" }),

  // Staff (Employees)
  getStaff: () => axios.get("/staff"),
  createStaff: (data) => axios.post("/staff", data),
  updateStaff: (id, data) => axios.patch(`/staff/${id}`, data),
  deleteStaff: (id) => axios.delete(`/staff/${id}`),

  // Promocodes
  getMyPromocodes: (params?: GetParams) =>
    axios.get("/promocode/my", { params }),
  getMyPromocodeSettings: () => axios.get("/promocode/my/settings"),
  createMyPromocode: (data) => axios.post("/promocode/my", data),
  getMyPromocodeStatistics: (params?: GetParams) =>
    axios.get("/promocode/my/statistics", { params }),
  getMyPromocodeReportExcel: (params?: GetParams) =>
    axios.get("/promocode/my/report/excel", { params, responseType: "blob" }),
  getAdminPromocodes: (params?: GetParams) =>
    axios.get("/promocode/admin", { params }),
  createAdminPromocode: (data) => axios.post("/promocode/admin", data),
  updateAdminPromocode: (id, data) => axios.patch(`/promocode/admin/${id}`, data),
  changeAdminPromocodeStatus: (id, data) =>
    axios.patch(`/promocode/admin/${id}/status`, data),
  getAdminPromocodeStatistics: (params?: GetParams) =>
    axios.get("/promocode/admin/statistics", { params }),
  getAdminPromocodeReportExcel: (params?: GetParams) =>
    axios.get("/promocode/admin/report/excel", {
      params,
      responseType: "blob",
    }),
  getPromocodeSettings: () => axios.get("/promocode/settings"),
  updatePromocodeSettings: (data) => axios.patch("/promocode/settings", data),
};

// Support API
export const supportAPI = {
  // Operators
  getOperators: () =>
    axios.get("https://support-api.jetsim.ru/chat/dashboard/operators"),
  createOperator: (data) =>
    axios.post("https://support-api.jetsim.ru/chat/auth/signup", data),
  updateOperator: (id, data) =>
    axios.put(
      `https://support-api.jetsim.ru/chat/dashboard/operators/${id}`,
      data,
    ),
  deleteOperator: (id) =>
    axios.delete(
      `https://support-api.jetsim.ru/chat/dashboard/operators/${id}`,
    ),

  // Categories
  getCategories: () =>
    axios.get("https://support-api.jetsim.ru/chat/dashboard/category"),
  createCategory: (data) =>
    axios.post("https://support-api.jetsim.ru/chat/dashboard/category", data),
  updateCategory: (id, data) =>
    axios.put(
      `https://support-api.jetsim.ru/chat/dashboard/category/${id}`,
      data,
    ),
  deleteCategory: (id) =>
    axios.delete(`https://support-api.jetsim.ru/chat/dashboard/category/${id}`),
};
