import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import { NumericFormat } from "react-number-format";
import * as XLSX from "xlsx";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Grid,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { color, EZAPP_MASTER_SIM } from "../../constants";
import {
  getBalance,
  getCreditLogs,
  getRecharges,
  getTransferLogs,
  getTransfers,
} from "../../services/ezapp.services";
import { toast } from "react-toastify";

const ERROR_TEXT = "ໂຫຼດຂໍ້ມູນບໍ່ສຳເລັດ";
const EMPTY_TEXT = "ບໍ່ມີຂໍ້ມູນ";

const headCell = { backgroundColor: color.BASE, fontWeight: "bold", whiteSpace: "nowrap" };
const pickerProps = { slotProps: { textField: { size: "small" } }, sx: { minWidth: 180 } };
// Slightly narrower so the title, period and export button fit on one line.
const headerPickerProps = { ...pickerProps, sx: { width: 160 } };

const isValidDate = (date) => Boolean(date && date.isValid());

// The API marks times with "Z", but they are already Laos local time,
// so drop the "Z" instead of converting (converting would add 7 hours).
const formatDateTime = (value) => {
  if (!value) return "-";
  const date = dayjs(String(value).replace(/Z$/, ""));
  return date.isValid() ? date.format("DD/MM/YYYY HH:mm") : "-";
};

// "EZload/storage/doc_topupApp/13705.pdf" -> "13705.pdf"
const fileName = (path) => (path ? String(path).split("/").pop() : "-");

const Amount = ({ value }) => (
  <NumericFormat value={value ?? 0} displayType="text" thousandSeparator="," />
);

// Turns the selected period into the API's query params, or null if the dates are incomplete.
const buildTransferParams = (mode, period) => {
  if (mode === "year") {
    return isValidDate(period.year) ? { year: period.year.format("YYYY") } : null;
  }
  if (mode === "month") {
    return isValidDate(period.month) ? { month: period.month.format("YYYYMM") } : null;
  }
  if (!isValidDate(period.from)) return null;
  const params = { from: period.from.format("YYYYMMDD") };
  if (isValidDate(period.to)) params.to = period.to.format("YYYYMMDD");
  return params;
};

// The transfer-logs API needs both from and to, so year/month become their first and last day.
const toLogRange = (mode, period) => {
  if (mode === "year" && isValidDate(period.year)) {
    return { from: period.year.startOf("year"), to: period.year.endOf("year") };
  }
  if (mode === "month" && isValidDate(period.month)) {
    return { from: period.month.startOf("month"), to: period.month.endOf("month") };
  }
  if (mode === "range" && isValidDate(period.from)) {
    return { from: period.from, to: isValidDate(period.to) ? period.to : period.from };
  }
  return null;
};

const isSuccess = (row) => Number(row.RCODE) === 100;

const isFirstLoad = (query) => query.isFetching && query.data === undefined;

// Saves rows (arrays of cells) as an .xlsx file.
// Number cells in moneyCols get a thousands separator in Excel (54,000,000).
const downloadExcel = ({ rows, moneyCols = [], colWidths = [], sheetName, file }) => {
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet["!cols"] = colWidths.map((wch) => ({ wch }));
  rows.forEach((row, r) => {
    moneyCols.forEach((c) => {
      const cell = sheet[XLSX.utils.encode_cell({ r, c })];
      if (cell && cell.t === "n") cell.z = "#,##0";
    });
  });
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, sheetName);
  XLSX.writeFile(book, file);
};

function ExportButton({ onClick, disabled, loading = false }) {
  return (
    <Button
      variant="contained"
      color="success"
      startIcon={loading ? <CircularProgress size={18} color="inherit" /> : <FileDownloadIcon />}
      onClick={onClick}
      disabled={disabled || loading}
      sx={{ whiteSpace: "nowrap" }}
    >
      Export Excel
    </Button>
  );
}

function SummaryCard({ label, query, value, unit }) {
  let content;
  if (isFirstLoad(query)) content = <CircularProgress size={24} />;
  else if (query.isError) content = <Typography color="error">{ERROR_TEXT}</Typography>;
  else if (value === undefined || value === null) content = "-";
  else {
    content = (
      <>
        <Amount value={value} />
        <Typography component="span" fontSize={16}>{unit}</Typography>
      </>
    );
  }

  return (
    <Paper elevation={2} sx={{ p: 2, height: "100%", borderTop: `4px solid ${color.BASE}` }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Box
        sx={{
          mt: 1,
          minHeight: 36,
          display: "flex",
          alignItems: "center",
          gap: 1,
          fontSize: 26,
          fontWeight: "bold",
        }}
      >
        {content}
      </Box>
    </Paper>
  );
}

// One full-width row for the loading, error and empty states of a table.
function StatusRow({ query, colSpan, isEmpty }) {
  let content = null;
  if (isFirstLoad(query)) content = <CircularProgress size={22} />;
  else if (query.isError) content = <Typography color="error">{ERROR_TEXT}</Typography>;
  else if (isEmpty) content = EMPTY_TEXT;
  if (!content) return null;

  return (
    <TableRow>
      <TableCell colSpan={colSpan} align="center" sx={{ py: 3 }}>
        {content}
      </TableCell>
    </TableRow>
  );
}

function Section({ title, action, children }) {
  return (
    <Paper elevation={2} sx={{ p: 2, mt: 3 }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "flex-start", sm: "center" }}
        spacing={2}
        mb={2}
      >
        <Typography variant="h6" fontWeight="bold">
          {title}
        </Typography>
        {action}
      </Stack>
      {children}
    </Paper>
  );
}

export default function EzappHistory() {
  const [transferMode, setTransferMode] = useState("month");
  const [transferPeriod, setTransferPeriod] = useState(() => {
    const today = dayjs();
    return { year: today, month: today, from: today.startOf("month"), to: today };
  });
  const [rechargeMonth, setRechargeMonth] = useState(() => dayjs());

  const setPeriod = (key) => (value) =>
    setTransferPeriod((prev) => ({ ...prev, [key]: value }));

  const balanceQuery = useQuery({
    queryKey: ["ezapp", "balance"],
    queryFn: getBalance,
    retry: 1,
  });

  const transferParams = buildTransferParams(transferMode, transferPeriod);
  const transferQuery = useQuery({
    queryKey: ["ezapp", "transfers", transferParams],
    queryFn: () => getTransfers(transferParams),
    enabled: transferParams !== null,
    retry: 1,
  });

  const rechargeKey = isValidDate(rechargeMonth) ? rechargeMonth.format("YYYYMM") : null;
  const rechargeQuery = useQuery({
    queryKey: ["ezapp", "recharges", rechargeKey],
    queryFn: () => getRecharges(rechargeKey),
    enabled: rechargeKey !== null,
    retry: 1,
  });

  const creditQuery = useQuery({
    queryKey: ["ezapp", "credit-logs"],
    queryFn: getCreditLogs,
    retry: 1,
  });

  const recharges = rechargeQuery.data ?? [];
  const rechargeTotal = recharges.reduce((sum, row) => sum + (Number(row.AMOUNT) || 0), 0);
  const creditLogs = creditQuery.data ?? [];

  const [exportingTransfers, setExportingTransfers] = useState(false);
  const transferLogRange = toLogRange(transferMode, transferPeriod);

  // Fetched only on click: a whole year can be many rows.
  const exportTransfers = async () => {
    if (!transferLogRange) return;
    const from = transferLogRange.from.format("YYYYMMDD");
    const to = transferLogRange.to.format("YYYYMMDD");
    setExportingTransfers(true);
    try {
      const logs = await getTransferLogs(from, to);
      if (logs.length === 0) {
        toast.info(EMPTY_TEXT);
        return;
      }
      const ok = logs.filter(isSuccess);
      const failed = logs.filter((row) => !isSuccess(row));
      const sum = (rows) => rows.reduce((total, row) => total + (Number(row.AMOUNT) || 0), 0);
      const fromText = transferLogRange.from.format("DD/MM/YYYY");
      const toText = transferLogRange.to.format("DD/MM/YYYY");

      downloadExcel({
        sheetName: "ປະຫວັດການໂອນ",
        file: `transfer_${EZAPP_MASTER_SIM}_${from}-${to}.xlsx`,
        colWidths: [14, 14, 14, 8, 18, 14, 14, 18],
        moneyCols: [1, 5, 6],
        rows: [
          [`ປະຫວັດການໂອນ ເບີ ${EZAPP_MASTER_SIM} ວັນທີ ${fromText} - ${toText}`],
          [],
          // Same column order as the transfer-logs API fields.
          ["MSISDN", "AMOUNT", "TELEPHONE", "RCODE", "RESULTDESC", "CREDITE_B", "CREDITE_F", "created_at"],
          ...logs.map((row) => [
            row.MSISDN || "-",
            Number(row.AMOUNT) || 0,
            row.TELEPHONE || "-",
            row.RCODE ?? "-",
            row.RESULTDESC || "-",
            Number(row.CREDITE_B) || 0,
            Number(row.CREDITE_F) || 0,
            formatDateTime(row.created_at),
          ]),
          [],
          // Matches the cards: they count successful transfers only.
          [`ໂອນສຳເລັດ ${ok.length} ຄັ້ງ`, sum(ok)],
          ...(failed.length > 0 ? [[`ໂອນບໍ່ສຳເລັດ ${failed.length} ຄັ້ງ`, sum(failed)]] : []),
        ],
      });
    } catch (error) {
      console.error(error);
      toast.error(ERROR_TEXT);
    } finally {
      setExportingTransfers(false);
    }
  };

  const exportRecharges = () =>
    downloadExcel({
      sheetName: "ປະຫວັດການເຕີມເງິນ",
      file: `recharge_${EZAPP_MASTER_SIM}_${rechargeKey}.xlsx`,
      colWidths: [6, 18, 14, 16, 16, 14],
      moneyCols: [2],
      rows: [
        [`ປະຫວັດການເຕີມເງິນ ເບີ ${EZAPP_MASTER_SIM} ເດືອນ ${rechargeMonth.format("MM/YYYY")}`],
        [],
        ["ລ/ດ", "ວັນທີ-ເວລາ", "ຈຳນວນເງິນ", "ຜູ້ເຕີມ", "ສະຖານະ", "ເອກະສານ"],
        ...recharges.map((row, index) => [
          index + 1,
          formatDateTime(row.CDATE),
          Number(row.AMOUNT) || 0,
          row.User_rechagre || "-",
          row.Status || "-",
          fileName(row.documentdetail),
        ]),
        ["", "ລວມ", rechargeTotal],
      ],
    });

  const exportCreditLogs = () =>
    downloadExcel({
      sheetName: "ປະຫວັດເຄຣດິດ",
      file: `credit_logs_${EZAPP_MASTER_SIM}_${dayjs().format("YYYYMMDD")}.xlsx`,
      colWidths: [6, 18, 14],
      moneyCols: [2],
      rows: [
        [`ປະຫວັດເຄຣດິດ ເບີ ${EZAPP_MASTER_SIM}`],
        [],
        ["ລ/ດ", "ວັນທີ-ເວລາ", "ຈຳນວນ"],
        ...creditLogs.map((row, index) => [
          index + 1,
          formatDateTime(row.Cdate),
          Number(row.Balance) || 0,
        ]),
      ],
    });

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <Box sx={{ p: { xs: 1, md: 2 } }}>
        {/* Title (left) and transfer period (right) on one line */}
        {/* When the line is too narrow, the whole period group moves under the title. */}
        <Stack
          direction="row"
          flexWrap="wrap"
          useFlexGap
          justifyContent="space-between"
          alignItems="center"
          spacing={2}
          mb={2}
        >
          <Typography variant="h5" fontWeight="bold" whiteSpace="nowrap">
            ປະຫວັດການເຄື່ອນໄຫວເບີ {EZAPP_MASTER_SIM}
          </Typography>

          <Stack direction="row" flexWrap="wrap" useFlexGap alignItems="center" spacing={2}>
            <Typography fontWeight="bold" whiteSpace="nowrap">
              ໄລຍະເວລາການໂອນ:
            </Typography>
            <ToggleButtonGroup
              size="small"
              exclusive
              value={transferMode}
              onChange={(event, mode) => mode && setTransferMode(mode)}
              sx={{
                backgroundColor: "#fff",
                "& .MuiToggleButton-root": { color: "#000", fontSize: 15, px: 2, whiteSpace: "nowrap" },
                "& .MuiToggleButton-root.Mui-selected, & .MuiToggleButton-root.Mui-selected:hover": {
                  backgroundColor: color.BASE,
                  fontWeight: "bold",
                },
              }}
            >
              <ToggleButton value="year">ປີ</ToggleButton>
              <ToggleButton value="month">ເດືອນ</ToggleButton>
              <ToggleButton value="range">ຊ່ວງວັນທີ</ToggleButton>
            </ToggleButtonGroup>

            {transferMode === "year" && (
              <DatePicker
                label="ເລືອກປີ"
                views={["year"]}
                value={transferPeriod.year}
                onChange={setPeriod("year")}
                {...headerPickerProps}
              />
            )}
            {transferMode === "month" && (
              <DatePicker
                label="ເລືອກເດືອນ"
                views={["year", "month"]}
                openTo="month"
                format="MM/YYYY"
                value={transferPeriod.month}
                onChange={setPeriod("month")}
                {...headerPickerProps}
              />
            )}
            {transferMode === "range" && (
              <>
                <DatePicker
                  label="ຈາກວັນທີ"
                  format="DD/MM/YYYY"
                  value={transferPeriod.from}
                  maxDate={isValidDate(transferPeriod.to) ? transferPeriod.to : undefined}
                  onChange={setPeriod("from")}
                  {...headerPickerProps}
                />
                <DatePicker
                  label="ຫາວັນທີ"
                  format="DD/MM/YYYY"
                  value={transferPeriod.to}
                  minDate={isValidDate(transferPeriod.from) ? transferPeriod.from : undefined}
                  onChange={setPeriod("to")}
                  {...headerPickerProps}
                />
              </>
            )}
            <ExportButton
              onClick={exportTransfers}
              disabled={!transferLogRange}
              loading={exportingTransfers}
            />
          </Stack>
        </Stack>

        {/* Summary cards */}
        <Grid container spacing={2}>
          <Grid item xs={12} md={4}>
            <SummaryCard
              label="ຍອດເງິນຄົງເຫຼືອ"
              query={balanceQuery}
              value={balanceQuery.data?.[0]?.balance}
              unit="ກີບ"
            />
          </Grid>
          <Grid item xs={12} md={4}>
            <SummaryCard
              label="ຈຳນວນຄັ້ງໂອນ"
              query={transferQuery}
              value={transferQuery.data?.QTY}
              unit="ຄັ້ງ"
            />
          </Grid>
          <Grid item xs={12} md={4}>
            <SummaryCard
              label="ຍອດລວມໂອນ"
              query={transferQuery}
              value={transferQuery.data?.Years_total}
              unit="ກີບ"
            />
          </Grid>
        </Grid>

        {/* Recharge history */}
        <Section
          title="ປະຫວັດການເຕີມເງິນ"
          action={
            <Stack direction="row" spacing={2} alignItems="center">
              <DatePicker
                label="ເລືອກເດືອນ"
                views={["year", "month"]}
                openTo="month"
                format="MM/YYYY"
                value={rechargeMonth}
                onChange={setRechargeMonth}
                {...pickerProps}
              />
              <ExportButton onClick={exportRecharges} disabled={recharges.length === 0} />
            </Stack>
          }
        >
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ ...headCell, width: 70 }} align="center">ລ/ດ</TableCell>
                  <TableCell sx={headCell}>ວັນທີ-ເວລາ</TableCell>
                  <TableCell sx={headCell} align="right">ຈຳນວນເງິນ</TableCell>
                  <TableCell sx={headCell}>ຜູ້ເຕີມ</TableCell>
                  <TableCell sx={headCell}>ສະຖານະ</TableCell>
                  <TableCell sx={headCell}>ເອກະສານ</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {recharges.map((row, index) => (
                  <TableRow key={`${row.CDATE}-${index}`} hover>
                    <TableCell align="center">{index + 1}</TableCell>
                    <TableCell>{formatDateTime(row.CDATE)}</TableCell>
                    <TableCell align="right">
                      <Amount value={row.AMOUNT} />
                    </TableCell>
                    <TableCell>{row.User_rechagre || "-"}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={row.Status || "-"}
                        color={/success/i.test(row.Status) ? "success" : "default"}
                      />
                    </TableCell>
                    <TableCell>{fileName(row.documentdetail)}</TableCell>
                  </TableRow>
                ))}
                <StatusRow query={rechargeQuery} colSpan={6} isEmpty={recharges.length === 0} />
                {recharges.length > 0 && (
                  <TableRow>
                    <TableCell colSpan={2} align="right" sx={{ fontWeight: "bold" }}>
                      ລວມ
                    </TableCell>
                    <TableCell align="right" sx={{ fontWeight: "bold" }}>
                      <Amount value={rechargeTotal} />
                    </TableCell>
                    <TableCell colSpan={3} />
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Section>

        {/* Credit logs */}
        <Section
          title="ປະຫວັດເຄຣດິດ"
          action={<ExportButton onClick={exportCreditLogs} disabled={creditLogs.length === 0} />}
        >
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ ...headCell, width: 70 }} align="center">ລ/ດ</TableCell>
                  <TableCell sx={headCell}>ວັນທີ-ເວລາ</TableCell>
                  <TableCell sx={headCell} align="right">ຈຳນວນ</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {creditLogs.map((row, index) => (
                  <TableRow key={`${row.Cdate}-${index}`} hover>
                    <TableCell align="center">{index + 1}</TableCell>
                    <TableCell>{formatDateTime(row.Cdate)}</TableCell>
                    <TableCell align="right">
                      <Amount value={row.Balance} />
                    </TableCell>
                  </TableRow>
                ))}
                <StatusRow query={creditQuery} colSpan={3} isEmpty={creditLogs.length === 0} />
              </TableBody>
            </Table>
          </TableContainer>
        </Section>
      </Box>
    </LocalizationProvider>
  );
}
