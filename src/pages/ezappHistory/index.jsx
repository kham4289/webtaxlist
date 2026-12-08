import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import { NumericFormat } from "react-number-format";
import {
  Box,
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
  getTransfers,
} from "../../services/ezapp.services";

const ERROR_TEXT = "ໂຫຼດຂໍ້ມູນບໍ່ສຳເລັດ";
const EMPTY_TEXT = "ບໍ່ມີຂໍ້ມູນ";

const headCell = { backgroundColor: color.BASE, fontWeight: "bold", whiteSpace: "nowrap" };
const pickerProps = { slotProps: { textField: { size: "small" } }, sx: { minWidth: 180 } };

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

const isFirstLoad = (query) => query.isFetching && query.data === undefined;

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

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <Box sx={{ p: { xs: 1, md: 2 } }}>
        {/* Title (left) and transfer period (right) on one line */}
        <Stack
          direction={{ xs: "column", lg: "row" }}
          justifyContent="space-between"
          alignItems={{ xs: "flex-start", lg: "center" }}
          spacing={2}
          mb={2}
        >
          <Typography variant="h5" fontWeight="bold">
            ປະຫວັດການເຄື່ອນໄຫວເບີ {EZAPP_MASTER_SIM}
          </Typography>

          <Stack
            direction={{ xs: "column", md: "row" }}
            alignItems={{ xs: "flex-start", md: "center" }}
            spacing={2}
          >
            <Typography fontWeight="bold">ໄລຍະເວລາການໂອນ:</Typography>
            <ToggleButtonGroup
              size="small"
              exclusive
              value={transferMode}
              onChange={(event, mode) => mode && setTransferMode(mode)}
              sx={{
                backgroundColor: "#fff",
                "& .MuiToggleButton-root": { color: "#000", fontSize: 15, px: 2 },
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
                {...pickerProps}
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
                {...pickerProps}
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
                  {...pickerProps}
                />
                <DatePicker
                  label="ຫາວັນທີ"
                  format="DD/MM/YYYY"
                  value={transferPeriod.to}
                  minDate={isValidDate(transferPeriod.from) ? transferPeriod.from : undefined}
                  onChange={setPeriod("to")}
                  {...pickerProps}
                />
              </>
            )}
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
            <DatePicker
              label="ເລືອກເດືອນ"
              views={["year", "month"]}
              openTo="month"
              format="MM/YYYY"
              value={rechargeMonth}
              onChange={setRechargeMonth}
              {...pickerProps}
            />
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
        <Section title="ປະຫວັດເຄຣດິດ">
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
