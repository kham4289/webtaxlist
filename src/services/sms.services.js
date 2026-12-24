import axios from "axios";

// Relative URL, like the EZApp API: requests go through this site
// (the "/api/sms" proxy in vite.config.js, used by both `vite` and `vite preview`),
// so the SMS API does not need CORS headers.
const sms = axios.create({
  baseURL: "/api/sms",
});

// Step 1: upload the file for a phone number. The API then sends an OTP to that number.
// Sent as multipart form-data: file, msisdn.
export const importSms = async (file, msisdn) => {
  const form = new FormData();
  form.append("file", file);
  form.append("msisdn", msisdn);
  const res = await sms.post("/import", form);
  return res.data;
};

// Step 2: confirm the OTP received on that phone number.
export const verifySms = async (msisdn, otp) => {
  const res = await sms.post("/import/verify", { msisdn, otp });
  return res.data;
};

// The API's own default is 50 rows a page, so the page size is always sent.
export const SMS_PAGE_SIZE = 15;

// Latest SMS of one sender (shortcode = the sender number that passed the OTP).
// page starts at 1. Rows: { shortcode, msisdn, text, add_date }.
// Accepts { data, pagination } (the API pages) or a list without paging info
// (then paged: false, and the rows are the whole list for the page to split).
export const getLatestSms = async (shortcode, page) => {
  const res = await sms.get("/getSms/latest", {
    params: { shortcode, page, limit: SMS_PAGE_SIZE },
  });
  const body = res.data;
  const rows = Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : [];
  const total = Number(body?.pagination?.total);
  if (Number.isFinite(total)) return { rows, total, paged: true };
  return { rows, total: rows.length, paged: false };
};

// How many SMS there are in all, sent and not sent yet.
// The API answers { data: { total, sent, unsent } }.
// shortcode is sent for when the API filters by sender: today it ignores it and counts every sender.
export const getSmsSummary = async (shortcode) => {
  const res = await sms.get("/summary", { params: { shortcode } });
  const data = res.data?.data ?? {};
  return {
    total: Number(data.total) || 0,
    sent: Number(data.sent) || 0,
    unsent: Number(data.unsent) || 0,
  };
};
