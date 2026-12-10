import axios from "axios";
import { EZAPP_MASTER_SIM } from "../constants";

// Relative URL on purpose: the EZApp API has no CORS headers, so requests go
// through this site (Vite proxy in dev, Nginx or `vite preview` on the server).
const ezapp = axios.create({
  baseURL: "/api/ezapp",
});

const sim = EZAPP_MASTER_SIM;
const asList = (data) => (Array.isArray(data) ? data : []);

// [{ master_sim, balance }]
export const getBalance = async () => {
  const res = await ezapp.get(`/${sim}/balance`);
  return asList(res.data);
};

// params: { year: "YYYY" } | { month: "YYYYMM" } | { from: "YYYYMMDD", to?: "YYYYMMDD" }
// Returns a summary of successful transfers only: { QTY, Years_total }
export const getTransfers = async (params) => {
  const res = await ezapp.get(`/${sim}/transfers`, { params });
  return res.data;
};

// One row per transfer, failed ones included (RCODE 100 = success).
// from / to: "YYYYMMDD", both required. This endpoint has no number in its path.
export const getTransferLogs = async (from, to) => {
  const res = await ezapp.get("/transfer-logs", { params: { from, to } });
  return asList(res.data);
};

// month: "YYYYMM" (the API accepts month only)
export const getRecharges = async (month) => {
  const res = await ezapp.get(`/${sim}/recharges`, { params: { month } });
  return asList(res.data);
};

// The API ignores date filters and returns its own list.
export const getCreditLogs = async () => {
  const res = await ezapp.get(`/${sim}/credit-logs`);
  return asList(res.data);
};
