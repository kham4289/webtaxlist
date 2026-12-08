import axios from "axios";
import { EZAPP_MASTER_SIM } from "../constants";

// Relative URL on purpose: the EZApp API has no CORS headers, so requests go
// through this site (Vite proxy in dev, Nginx on the server).
const ezapp = axios.create({
  baseURL: `/api/ezapp/${EZAPP_MASTER_SIM}`,
});

const asList = (data) => (Array.isArray(data) ? data : []);

// [{ master_sim, balance }]
export const getBalance = async () => {
  const res = await ezapp.get("/balance");
  return asList(res.data);
};

// params: { year: "YYYY" } | { month: "YYYYMM" } | { from: "YYYYMMDD", to?: "YYYYMMDD" }
// Returns a summary only: { QTY, Years_total }
export const getTransfers = async (params) => {
  const res = await ezapp.get("/transfers", { params });
  return res.data;
};

// month: "YYYYMM" (the API accepts month only)
export const getRecharges = async (month) => {
  const res = await ezapp.get("/recharges", { params: { month } });
  return asList(res.data);
};

// The API ignores date filters and returns its own list.
export const getCreditLogs = async () => {
  const res = await ezapp.get("/credit-logs");
  return asList(res.data);
};
