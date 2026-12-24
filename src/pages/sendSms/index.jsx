import React, { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import InsertDriveFileOutlinedIcon from "@mui/icons-material/InsertDriveFileOutlined";
import ListAltOutlinedIcon from "@mui/icons-material/ListAltOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import SmsOutlinedIcon from "@mui/icons-material/SmsOutlined";
import UploadFileOutlinedIcon from "@mui/icons-material/UploadFileOutlined";
import {
  Box,
  Button,
  CircularProgress,
  IconButton,
  LinearProgress,
  Pagination,
  Paper,
  Skeleton,
  Stack,
  Step,
  StepLabel,
  Stepper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { toast } from "react-toastify";
import { color } from "../../constants";
import {
  getLatestSms,
  getSmsSummary,
  importSms,
  SMS_PAGE_SIZE,
  verifySms,
} from "../../services/sms.services";

const STEPS = ["ອັບໂຫຼດໄຟລ໌", "ຢືນຢັນ OTP"];
const SMS_LIST_KEY = ["sms", "list"];
const SMS_SUMMARY_KEY = ["sms", "summary"];
// The last sender number that passed the OTP, kept so the table survives a reload.
const SENDER_STORAGE_KEY = "sendSms.sender";

// Shared look for both cards and the table.
const INK = "#212121";
const BORDER = "#E8E8E8";
const ROW_BORDER = "#F1F1F1";
const BRAND_SOFT = "#FFF9D6"; // pale tint of color.BASE
const BRAND_HOVER = "#F0D000";

// The API's own wording, replaced where we want different text on screen.
const MESSAGE_TEXT = {
  "import started": "Import successful",
};

// The API's response format is not documented: show its message when it sends one.
const serverMessage = (data) => {
  const message =
    typeof data === "string" && data.trim() ? data : data?.message || data?.msg || null;
  if (!message) return null;
  return MESSAGE_TEXT[message.trim().toLowerCase()] ?? message;
};

const errorMessage = (error) => serverMessage(error?.response?.data) || "ບໍ່ສຳເລັດ";

const digitsOnly = (value) => value.replace(/\D/g, "");

// The API marks times with "Z", but they are already Laos local time,
// so drop the "Z" instead of converting (converting would add 7 hours).
const parseLocalDate = (value) => {
  if (!value) return null;
  const date = dayjs(String(value).replace(/Z$/, ""));
  return date.isValid() ? date : null;
};

const formatSize = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

const formatCount = (n) => Number(n).toLocaleString("en-US");

// Dark focus ring instead of the theme's blue, to match the yellow and black design.
const fieldSx = {
  "& .MuiOutlinedInput-root": { borderRadius: 2, backgroundColor: "#fff" },
  "& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: INK },
  "& .MuiInputLabel-root.Mui-focused": { color: INK },
};

const stepperSx = {
  mb: 3,
  "& .MuiStepIcon-root": { color: "#DADADA" },
  "& .MuiStepIcon-root.Mui-active, & .MuiStepIcon-root.Mui-completed": { color: INK },
  "& .MuiStepIcon-root.Mui-active .MuiStepIcon-text": { fill: color.BASE },
  "& .MuiStepLabel-label": { fontSize: 14 },
  "& .MuiStepLabel-label.Mui-active, & .MuiStepLabel-label.Mui-completed": { fontWeight: 600 },
};

const primaryButtonSx = {
  py: 1.1,
  borderRadius: 2,
  fontSize: 15,
  fontWeight: 700,
  color: "#000",
  backgroundColor: color.BASE,
  "&:hover": { backgroundColor: BRAND_HOVER },
};

const neutralButtonSx = {
  py: 1.1,
  borderRadius: 2,
  fontSize: 15,
  color: INK,
  borderColor: "#D5D5D5",
  "&:hover": { borderColor: INK, backgroundColor: "#FAFAFA" },
};

const headCellSx = {
  backgroundColor: "#FAFAFA",
  color: "text.secondary",
  fontSize: 13,
  fontWeight: 600,
  whiteSpace: "nowrap",
  borderBottom: `1px solid ${BORDER}`,
  py: 1.25,
};

const bodyCellSx = { fontSize: 14, borderBottom: `1px solid ${ROW_BORDER}`, py: 1.25 };

const COLUMNS = [
  { label: "ລຳດັບ", align: "center", width: 64 },
  { label: "ເບີຜູ້ຮັບ" },
  { label: "ຂໍ້ຄວາມ" },
  { label: "ເບີຜູ້ສົ່ງ" },
  { label: "ວັນທີ" },
];

// White card with an icon, title and optional action in its header: used by both sections.
function Card({ icon, title, subtitle, action, children, sx }) {
  return (
    <Paper
      elevation={0}
      sx={{
        border: `1px solid ${BORDER}`,
        borderRadius: 3,
        overflow: "hidden",
        boxShadow: "0 1px 3px rgba(0, 0, 0, 0.05)",
        minWidth: 0,
        ...sx,
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        spacing={1.5}
        sx={{ px: 2.5, py: 2, borderBottom: `1px solid ${BORDER}` }}
      >
        <Box
          sx={{
            width: 40,
            height: 40,
            flexShrink: 0,
            borderRadius: 2,
            backgroundColor: color.BASE,
            color: "#000",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {icon}
        </Box>
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography fontSize={17} fontWeight={700} lineHeight={1.35}>
            {title}
          </Typography>
          {subtitle && (
            <Box
              sx={{
                typography: "body2",
                color: "text.secondary",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                columnGap: 1,
                rowGap: 0.5,
                mt: 0.25,
              }}
            >
              {subtitle}
            </Box>
          )}
        </Box>
        {action}
      </Stack>
      {children}
    </Paper>
  );
}

function PrimaryButton({ loading, icon, children, sx }) {
  return (
    <Button
      type="submit"
      variant="contained"
      disableElevation
      disabled={loading}
      startIcon={loading ? <CircularProgress size={18} color="inherit" /> : icon}
      sx={{ ...primaryButtonSx, ...sx }}
    >
      {children}
    </Button>
  );
}

// Click to choose a file, or drag one onto the box.
function FilePicker({ file, onChange, inputRef }) {
  const [dragging, setDragging] = useState(false);
  const active = dragging || Boolean(file);

  return (
    <Box
      component="label"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const dropped = e.dataTransfer.files?.[0];
        if (dropped) onChange(dropped);
      }}
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1.5,
        p: 1.75,
        borderRadius: 2,
        border: "1.5px dashed",
        borderColor: active ? INK : "#CFCFCF",
        backgroundColor: active ? BRAND_SOFT : "#FAFAFA",
        cursor: "pointer",
        transition: "border-color 0.15s, background-color 0.15s",
        "&:hover": { borderColor: INK, backgroundColor: BRAND_SOFT },
        // Children ignore the pointer so dragging over them does not fire dragleave.
        "& > *": { pointerEvents: "none" },
      }}
    >
      <input
        ref={inputRef}
        type="file"
        hidden
        onChange={(e) => onChange(e.target.files?.[0] ?? null)}
      />
      <Box
        sx={{
          width: 40,
          height: 40,
          flexShrink: 0,
          borderRadius: 1.5,
          backgroundColor: "#fff",
          border: `1px solid ${BORDER}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {file ? <InsertDriveFileOutlinedIcon /> : <UploadFileOutlinedIcon />}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography fontSize={14} fontWeight={600} noWrap>
          {file ? file.name : "ເລືອກໄຟລ໌"}
        </Typography>
        <Typography variant="caption" color="text.secondary" noWrap component="div">
          {file ? `${formatSize(file.size)} · ກົດເພື່ອປ່ຽນໄຟລ໌` : "ກົດເພື່ອເລືອກ ຫຼື ລາກໄຟລ໌ມາວາງ"}
        </Typography>
      </Box>
    </Box>
  );
}

function SendCard({ onVerified }) {
  const queryClient = useQueryClient();
  const fileInput = useRef(null);
  const [step, setStep] = useState(0); // 0 = upload, 1 = verify OTP, 2 = done
  const [msisdn, setMsisdn] = useState("");
  const [file, setFile] = useState(null);
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [doneText, setDoneText] = useState("");

  const reset = () => {
    setStep(0);
    setMsisdn("");
    setFile(null);
    setOtp("");
    setDoneText("");
    if (fileInput.current) fileInput.current.value = "";
  };

  const handleImport = async (e) => {
    e.preventDefault();
    if (!msisdn) return toast.warning("ກະລຸນາປ້ອນເບີໂທ");
    if (!file) return toast.warning("ກະລຸນາເລືອກໄຟລ໌");

    setLoading(true);
    try {
      const data = await importSms(file, msisdn);
      toast.success(serverMessage(data) || `ສົ່ງ OTP ໄປເບີ ${msisdn} ແລ້ວ`);
      setStep(1);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    if (!otp) return toast.warning("ກະລຸນາປ້ອນ OTP");

    setLoading(true);
    try {
      const data = await verifySms(msisdn, otp);
      setDoneText(serverMessage(data) || "ສົ່ງ SMS ສຳເລັດ");
      setStep(2);
      // Show this sender's SMS in the table, reloaded even if it was already the one shown.
      onVerified(msisdn);
      queryClient.invalidateQueries({ queryKey: [...SMS_LIST_KEY, msisdn] });
      queryClient.invalidateQueries({ queryKey: SMS_SUMMARY_KEY });
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card
      icon={<SmsOutlinedIcon />}
      title="ສົ່ງ SMS"
      subtitle="ອັບໂຫຼດໄຟລ໌ ແລະ ຢືນຢັນດ້ວຍ OTP"
      sx={{ position: { lg: "sticky" }, top: { lg: 110 } }}
    >
      <Box sx={{ p: 2.5 }}>
        <Stepper activeStep={step} sx={stepperSx}>
          {STEPS.map((label) => (
            <Step key={label}>
              <StepLabel>{label}</StepLabel>
            </Step>
          ))}
        </Stepper>

        {step === 0 && (
          <Stack component="form" spacing={2} onSubmit={handleImport}>
            <TextField
              label="ປ້ອນເບີໂທຜູ້ສົ່ງ"
              value={msisdn}
              onChange={(e) => setMsisdn(digitsOnly(e.target.value))}
              placeholder="20XXXXXXXX"
              inputProps={{ inputMode: "numeric" }}
              fullWidth
              sx={fieldSx}
            />
            <FilePicker file={file} onChange={setFile} inputRef={fileInput} />
            <PrimaryButton loading={loading} icon={<SendRoundedIcon />}>
              ສົ່ງ
            </PrimaryButton>
          </Stack>
        )}

        {step === 1 && (
          <Stack component="form" spacing={2} onSubmit={handleVerify}>
            <Stack
              direction="row"
              spacing={1.5}
              alignItems="center"
              sx={{ p: 1.75, borderRadius: 2, backgroundColor: BRAND_SOFT }}
            >
              <LockOutlinedIcon fontSize="small" />
              <Typography fontSize={14}>
                ປ້ອນລະຫັດ OTP ທີ່ສົ່ງໄປເບີ <b>{msisdn}</b>
              </Typography>
            </Stack>
            <TextField
              label="OTP"
              value={otp}
              onChange={(e) => setOtp(e.target.value.trim())}
              inputProps={{
                inputMode: "numeric",
                autoComplete: "one-time-code",
                style: { textAlign: "center", fontSize: 22, letterSpacing: 8, fontWeight: 600 },
              }}
              autoFocus
              fullWidth
              sx={fieldSx}
            />
            <Stack direction="row" spacing={1.5}>
              <Button variant="outlined" onClick={reset} disabled={loading} sx={neutralButtonSx}>
                ເລີ່ມໃໝ່
              </Button>
              <PrimaryButton loading={loading} sx={{ flexGrow: 1 }}>
                ຢືນຢັນ
              </PrimaryButton>
            </Stack>
          </Stack>
        )}

        {step === 2 && (
          <Stack alignItems="center" spacing={1} sx={{ textAlign: "center", py: 1 }}>
            <CheckCircleRoundedIcon sx={{ fontSize: 56, color: "success.main" }} />
            <Typography fontSize={18} fontWeight={700}>
              {doneText}
            </Typography>
            <Typography variant="body2" color="text.secondary" pb={1.5}>
              ລາຍການ SMS ຈະສະແດງໃນຕາຕະລາງ
            </Typography>
            <Button variant="outlined" onClick={reset} fullWidth sx={neutralButtonSx}>
              ສົ່ງໃໝ່
            </Button>
          </Stack>
        )}
      </Box>
    </Card>
  );
}

// One full-width row for the error and empty states.
function MessageRow({ children }) {
  return (
    <TableRow>
      <TableCell colSpan={COLUMNS.length} align="center" sx={{ py: 6, border: 0 }}>
        {children}
      </TableCell>
    </TableRow>
  );
}

const PILL_TONES = {
  total: { bg: "#EEF0F2", fg: INK, dot: "#607D8B" },
  sent: { bg: "#E8F5E9", fg: "#1B5E20", dot: "#2E7D32" },
  pending: { bg: "#FFF3E0", fg: "#8A4500", dot: "#EF6C00" },
};

// Small rounded count, e.g. "ຈໍານວນລາຍການທີ່ສົ່ງສໍາເລັດ 1".
function CountPill({ tone, label, value }) {
  const t = PILL_TONES[tone];
  return (
    <Box
      component="span"
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: 0.75,
        px: 1.1,
        py: 0.2,
        borderRadius: 999,
        backgroundColor: t.bg,
        color: t.fg,
        fontSize: 13,
        whiteSpace: "nowrap",
      }}
    >
      <Box component="span" sx={{ width: 7, height: 7, borderRadius: "50%", backgroundColor: t.dot }} />
      {label}
      <Box component="span" sx={{ fontWeight: 700 }}>
        {formatCount(value)}
      </Box>
    </Box>
  );
}

// The latest SMS of one sender number, 15 a page. Empty until a sender has passed the OTP.
function SmsTable({ shortcode }) {
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: [...SMS_LIST_KEY, shortcode, page],
    queryFn: () => getLatestSms(shortcode, page),
    enabled: Boolean(shortcode),
    keepPreviousData: true, // keep the current page on screen while the next one loads
    retry: 1,
  });

  const summaryQuery = useQuery({
    queryKey: [...SMS_SUMMARY_KEY, shortcode],
    queryFn: () => getSmsSummary(shortcode),
    enabled: Boolean(shortcode),
    retry: 1,
  });
  const summary = summaryQuery.data;
  const refreshing = query.isFetching || summaryQuery.isFetching;
  const refresh = () => {
    query.refetch();
    summaryQuery.refetch();
  };

  const total = query.data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / SMS_PAGE_SIZE));
  const firstRow = (page - 1) * SMS_PAGE_SIZE;
  // Without paging from the API, the whole list came back: show this page's part of it.
  const allRows = query.data?.rows ?? [];
  const rows =
    query.data?.paged === false ? allRows.slice(firstRow, firstRow + SMS_PAGE_SIZE) : allRows;
  const loadingMore = query.isFetching && !query.isInitialLoading;

  let body;
  if (!shortcode) {
    body = (
      <MessageRow>
        <SmsOutlinedIcon sx={{ fontSize: 40, color: "#C4C4C4" }} />
        <Typography color="text.secondary">
          ຢືນຢັນ OTP ຂອງເບີຜູ້ສົ່ງ ເພື່ອເບິ່ງລາຍການ SMS ລ່າສຸດ
        </Typography>
      </MessageRow>
    );
  } else if (query.isInitialLoading) {
    body = Array.from({ length: 6 }, (_, r) => (
      <TableRow key={r}>
        {COLUMNS.map((col, c) => (
          <TableCell key={c} sx={bodyCellSx}>
            <Skeleton height={22} width={c === 2 ? "90%" : "70%"} />
          </TableCell>
        ))}
      </TableRow>
    ));
  } else if (query.isError) {
    body = (
      <MessageRow>
        <Typography color="error" mb={1.5}>
          ໂຫຼດຂໍ້ມູນບໍ່ສຳເລັດ
        </Typography>
        <Button variant="outlined" size="small" onClick={() => query.refetch()} sx={neutralButtonSx}>
          ລອງໃໝ່
        </Button>
      </MessageRow>
    );
  } else if (rows.length === 0) {
    body = (
      <MessageRow>
        <ListAltOutlinedIcon sx={{ fontSize: 40, color: "#C4C4C4" }} />
        <Typography color="text.secondary">ບໍ່ມີຂໍ້ມູນ</Typography>
      </MessageRow>
    );
  } else {
    body = rows.map((row, i) => {
      const date = parseLocalDate(row.add_date);
      return (
        <TableRow
          key={`${page}-${i}`}
          sx={{
            "&:hover": { backgroundColor: "#FFFDF2" },
            "&:last-of-type td": { borderBottom: 0 },
          }}
        >
          <TableCell align="center" sx={{ ...bodyCellSx, color: "text.secondary", fontSize: 13 }}>
            {firstRow + i + 1}
          </TableCell>
          <TableCell sx={{ ...bodyCellSx, fontWeight: 600, whiteSpace: "nowrap" }}>
            {row.msisdn || "-"}
          </TableCell>
          <TableCell sx={{ ...bodyCellSx, minWidth: 260 }}>
            <Tooltip title={row.text || ""} placement="top-start" enterDelay={400}>
              <Box
                sx={{
                  display: "-webkit-box",
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                  lineHeight: 1.6,
                }}
              >
                {row.text || "-"}
              </Box>
            </Tooltip>
          </TableCell>
          <TableCell sx={{ ...bodyCellSx, color: "text.secondary", whiteSpace: "nowrap" }}>
            {row.shortcode || "-"}
          </TableCell>
          <TableCell sx={{ ...bodyCellSx, whiteSpace: "nowrap" }}>
            {date ? (
              <>
                {date.format("DD/MM/YYYY")}
                <Typography variant="caption" color="text.secondary" component="div">
                  {date.format("HH:mm:ss")}
                </Typography>
              </>
            ) : (
              "-"
            )}
          </TableCell>
        </TableRow>
      );
    });
  }

  return (
    <Card
      icon={<ListAltOutlinedIcon />}
      title="ລາຍການ SMS ລ່າສຸດ"
      subtitle={
        shortcode ? (
          <>
            <span>
              ເບີຜູ້ສົ່ງ {shortcode}
              {total > 0 && ` · ສົ່ງຮອບນີ້ ${formatCount(total)} ລາຍການ`}
            </span>
            {summary && (
              <>
                <CountPill tone="total" label="ຈໍານວນທັງໝົດ" value={summary.total} />
                <CountPill tone="sent" label="ຈໍານວນລາຍການທີ່ສົ່ງສໍາເລັດ" value={summary.sent} />
                <CountPill tone="pending" label="ຈໍານວນລາຍການທີ່ຍັງບໍ່ທັນສົ່ງ" value={summary.unsent} />
              </>
            )}
          </>
        ) : (
          "ຍັງບໍ່ໄດ້ຢືນຢັນເບີຜູ້ສົ່ງ"
        )
      }
      action={
        <Tooltip title="ໂຫຼດໃໝ່">
          <span>
            <IconButton onClick={refresh} disabled={!shortcode || refreshing}>
              <RefreshRoundedIcon />
            </IconButton>
          </span>
        </Tooltip>
      }
    >
      {/* Thin bar while a page loads; the box keeps its height so nothing jumps. */}
      <Box sx={{ height: 3 }}>
        {loadingMore && (
          <LinearProgress
            sx={{
              height: 3,
              backgroundColor: BRAND_SOFT,
              "& .MuiLinearProgress-bar": { backgroundColor: INK },
            }}
          />
        )}
      </Box>

      <TableContainer sx={{ opacity: query.isPreviousData ? 0.55 : 1, transition: "opacity 0.15s" }}>
        <Table>
          <TableHead>
            <TableRow>
              {COLUMNS.map((col) => (
                <TableCell key={col.label} align={col.align} sx={{ ...headCellSx, width: col.width }}>
                  {col.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>{body}</TableBody>
        </Table>
      </TableContainer>

      {shortcode && total > 0 && (
        <Stack
          direction={{ xs: "column", sm: "row" }}
          justifyContent="space-between"
          alignItems="center"
          spacing={1.5}
          sx={{ px: 2.5, py: 1.75, borderTop: `1px solid ${BORDER}` }}
        >
          <Typography variant="body2" color="text.secondary">
            ສະແດງ {formatCount(firstRow + 1)}–{formatCount(firstRow + rows.length)} ຈາກ{" "}
            {formatCount(total)}
          </Typography>
          <Pagination
            count={pageCount}
            page={Math.min(page, pageCount)}
            onChange={(_, next) => setPage(next)}
            shape="rounded"
            siblingCount={1}
            sx={{
              "& .MuiPaginationItem-root": { fontWeight: 500 },
              "& .MuiPaginationItem-root.Mui-selected": {
                backgroundColor: color.BASE,
                color: "#000",
                fontWeight: 700,
                "&:hover": { backgroundColor: BRAND_HOVER },
              },
            }}
          />
        </Stack>
      )}
    </Card>
  );
}

const readSender = () => {
  try {
    return localStorage.getItem(SENDER_STORAGE_KEY) || "";
  } catch {
    return "";
  }
};

export default function SendSms() {
  const [sender, setSender] = useState(readSender);

  const handleVerified = (msisdn) => {
    setSender(msisdn);
    try {
      localStorage.setItem(SENDER_STORAGE_KEY, msisdn);
    } catch {
      // Storage unavailable (private mode): the table still works until the page is reloaded.
    }
  };

  return (
    <Box
      sx={{
        width: "100%",
        maxWidth: 1440,
        mx: "auto",
        my: 3,
        boxSizing: "border-box",
        display: "grid",
        gap: 3,
        // Form beside the table on wide screens, above it on narrow ones.
        gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "380px minmax(0, 1fr)" },
        alignItems: "start",
      }}
    >
      <SendCard onVerified={handleVerified} />
      {/* key: a new sender starts the table again at page 1 */}
      <SmsTable key={sender} shortcode={sender} />
    </Box>
  );
}
