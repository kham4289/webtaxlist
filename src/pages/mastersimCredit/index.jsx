import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import * as XLSX from "xlsx";
import AccountBalanceOutlinedIcon from "@mui/icons-material/AccountBalanceOutlined";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import ListAltOutlinedIcon from "@mui/icons-material/ListAltOutlined";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import {
  Box,
  Button,
  CircularProgress,
  InputAdornment,
  LinearProgress,
  Paper,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  TextField,
  Typography,
} from "@mui/material";
import { color } from "../../constants";
import { getMastersimCredit } from "../../services/mastersim.services";

// Same look as the send SMS page.
const INK = "#212121";
const BORDER = "#E8E8E8";
const ROW_BORDER = "#F1F1F1";
const BRAND_SOFT = "#FFF9D6"; // pale tint of color.BASE
const BRAND_HOVER = "#F0D000";
const BAR_FILL = "#424242";
const BAR_TRACK = "#EDEDED";
const EMPTY_FG = "#B71C1C"; // a balance of 0
const EMPTY_BG = "#FDECEA";

const formatMoney = (n) => Number(n).toLocaleString("en-US");

// Share of the total, in percent: 40.8%, 2.35%, <0.01%.
const formatShare = (share) => {
  if (share <= 0) return "0%";
  if (share < 0.01) return "<0.01%";
  return `${share.toFixed(share >= 10 ? 1 : 2)}%`;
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

const bodyCellSx = { fontSize: 14, borderBottom: `1px solid ${ROW_BORDER}`, py: 1.1 };

// Numbers in a column line up digit under digit.
const numberCellSx = { fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };

const fieldSx = {
  "& .MuiOutlinedInput-root": { borderRadius: 2, backgroundColor: "#fff" },
  "& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: INK },
};

const neutralButtonSx = {
  borderRadius: 2,
  color: INK,
  borderColor: "#D5D5D5",
  whiteSpace: "nowrap",
  "&:hover": { borderColor: INK, backgroundColor: "#FAFAFA" },
};

const primaryButtonSx = {
  borderRadius: 2,
  fontWeight: 700,
  color: "#000",
  backgroundColor: color.BASE,
  whiteSpace: "nowrap",
  "&:hover": { backgroundColor: BRAND_HOVER },
};

const sortLabelSx = {
  "&.Mui-active, &:hover": { color: INK },
  "&.Mui-active .MuiTableSortLabel-icon": { color: `${INK} !important` },
};

// sortable: the key used to sort by that column.
const COLUMNS = [
  { label: "ລຳດັບ", align: "center", width: 64 },
  { label: "ລະຫັດສະມາຊິກ", width: 120 },
  { label: "ຊື່", sortable: "name" },
  { label: "ເບີ mastersim" },
  { label: "ຍອດເງິນ (ກີບ)", align: "right", sortable: "credit" },
  { label: "ສ່ວນແບ່ງຂອງຍອດລວມ", width: 220 },
];

const compareRows = (by) => (a, b) =>
  by === "name" ? a.name.localeCompare(b.name, "en", { sensitivity: "base" }) : a.credit - b.credit;

const matches = (row, search) => {
  if (!search) return true;
  const needle = search.toLowerCase();
  return [row.name, row.phone, row.memberId].some((v) => v.toLowerCase().includes(needle));
};

const exportExcel = (rows, total) => {
  const sheetRows = [
    ["ລຳດັບ", "ລະຫັດສະມາຊິກ", "ຊື່", "ເບີ mastersim", "ຍອດເງິນ (ກີບ)"],
    ...rows.map((row, i) => [i + 1, row.memberId, row.name, row.phone, row.credit]),
    ["", "", "ລວມ", "", total],
  ];
  const sheet = XLSX.utils.aoa_to_sheet(sheetRows);
  sheet["!cols"] = [8, 14, 28, 16, 20].map((wch) => ({ wch }));
  sheetRows.forEach((_, r) => {
    const cell = sheet[XLSX.utils.encode_cell({ r, c: 4 })];
    if (cell && cell.t === "n") cell.z = "#,##0";
  });
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "mastersim");
  XLSX.writeFile(book, `mastersim_credit_${dayjs().format("YYYYMMDD_HHmm")}.xlsx`);
};

// One headline number: label, value, optional unit and a line under it.
// value null: nothing loaded yet (or the load failed), shown as "-".
function StatTile({ icon, label, value, unit, note, tone = "default", loading }) {
  const alert = tone === "alert";
  return (
    <Paper
      elevation={0}
      sx={{
        p: 2.25,
        border: `1px solid ${BORDER}`,
        borderRadius: 3,
        boxShadow: "0 1px 3px rgba(0, 0, 0, 0.05)",
        minWidth: 0,
      }}
    >
      <Stack direction="row" alignItems="center" spacing={1}>
        <Box
          sx={{
            width: 30,
            height: 30,
            borderRadius: 1.5,
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: alert ? EMPTY_BG : BRAND_SOFT,
            color: alert ? EMPTY_FG : INK,
            "& svg": { fontSize: 18 },
          }}
        >
          {icon}
        </Box>
        <Typography fontSize={14} color="text.secondary" noWrap>
          {label}
        </Typography>
      </Stack>
      <Box sx={{ mt: 1.25, minHeight: 38, display: "flex", alignItems: "baseline", gap: 0.75 }}>
        {loading ? (
          <Skeleton width="70%" height={38} />
        ) : (
          <>
            <Typography
              component="span"
              sx={{ fontSize: 28, fontWeight: 700, lineHeight: 1.2, color: alert ? EMPTY_FG : INK }}
            >
              {value ?? "-"}
            </Typography>
            {unit && value != null && (
              <Typography component="span" fontSize={15} color="text.secondary">
                {unit}
              </Typography>
            )}
          </>
        )}
      </Box>
      <Typography variant="body2" color="text.secondary" noWrap sx={{ mt: 0.25, minHeight: 20 }}>
        {loading ? "" : note}
      </Typography>
    </Paper>
  );
}

// A thin bar for the row's share of the total, with the percent beside it.
function ShareBar({ share }) {
  return (
    <Stack direction="row" alignItems="center" spacing={1.25}>
      <Box sx={{ flexGrow: 1, height: 6, borderRadius: 999, backgroundColor: BAR_TRACK, overflow: "hidden" }}>
        {share > 0 && (
          <Box
            sx={{
              height: "100%",
              width: `${Math.min(share, 100)}%`,
              minWidth: 3, // a tiny balance still shows as more than nothing
              borderRadius: 999,
              backgroundColor: BAR_FILL,
            }}
          />
        )}
      </Box>
      <Typography
        component="span"
        fontSize={13}
        color="text.secondary"
        sx={{ ...numberCellSx, width: 52, textAlign: "right" }}
      >
        {formatShare(share)}
      </Typography>
    </Stack>
  );
}

function EmptyBadge() {
  return (
    <Box
      component="span"
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: 0.5,
        mr: 1,
        px: 0.9,
        py: 0.1,
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        color: EMPTY_FG,
        backgroundColor: EMPTY_BG,
        verticalAlign: "middle",
      }}
    >
      <ErrorOutlineRoundedIcon sx={{ fontSize: 14 }} />
      ເງິນໝົດ
    </Box>
  );
}

function MessageRow({ children }) {
  return (
    <TableRow>
      <TableCell colSpan={COLUMNS.length} align="center" sx={{ py: 6, borderBottom: 0 }}>
        <Stack alignItems="center" spacing={1}>
          {children}
        </Stack>
      </TableCell>
    </TableRow>
  );
}

export default function MastersimCredit() {
  const query = useQuery({ queryKey: ["mastersim", "credit"], queryFn: getMastersimCredit });
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState({ by: "credit", dir: "desc" });

  const all = query.data ?? [];
  const hasData = query.data !== undefined;
  const total = useMemo(() => all.reduce((sum, row) => sum + row.credit, 0), [all]);
  const emptyAccounts = useMemo(() => all.filter((row) => row.credit === 0), [all]);

  const rows = useMemo(() => {
    const list = all.filter((row) => matches(row, search.trim()));
    list.sort(compareRows(sort.by));
    if (sort.dir === "desc") list.reverse();
    return list;
  }, [all, search, sort]);
  const shownTotal = rows.reduce((sum, row) => sum + row.credit, 0);

  const toggleSort = (by) =>
    setSort((s) =>
      s.by === by ? { by, dir: s.dir === "asc" ? "desc" : "asc" } : { by, dir: by === "name" ? "asc" : "desc" }
    );

  const firstLoad = query.isInitialLoading;
  const refreshing = query.isFetching && !firstLoad;
  const updatedAt = query.dataUpdatedAt ? dayjs(query.dataUpdatedAt).format("DD/MM/YYYY HH:mm:ss") : null;

  let body;
  if (firstLoad) {
    body = Array.from({ length: 8 }, (_, r) => (
      <TableRow key={r}>
        {COLUMNS.map((col) => (
          <TableCell key={col.label} sx={bodyCellSx}>
            <Skeleton height={22} width="70%" />
          </TableCell>
        ))}
      </TableRow>
    ));
  } else if (query.isError && !hasData) {
    body = (
      <MessageRow>
        <Typography color="error">ໂຫຼດຂໍ້ມູນບໍ່ສຳເລັດ</Typography>
        <Button variant="outlined" size="small" onClick={() => query.refetch()} sx={neutralButtonSx}>
          ລອງໃໝ່
        </Button>
      </MessageRow>
    );
  } else if (rows.length === 0) {
    body = (
      <MessageRow>
        <ListAltOutlinedIcon sx={{ fontSize: 40, color: "#C4C4C4" }} />
        <Typography color="text.secondary">{search ? `ບໍ່ພົບ "${search}"` : "ບໍ່ມີຂໍ້ມູນ"}</Typography>
      </MessageRow>
    );
  } else {
    body = rows.map((row, i) => (
      <TableRow
        key={`${row.memberId}-${row.phone}-${row.name}`}
        sx={{ "&:hover": { backgroundColor: "#FFFDF2" } }}
      >
        <TableCell align="center" sx={{ ...bodyCellSx, color: "text.secondary", fontSize: 13 }}>
          {i + 1}
        </TableCell>
        <TableCell sx={{ ...bodyCellSx, ...numberCellSx, color: "text.secondary" }}>
          {row.memberId || "-"}
        </TableCell>
        <TableCell sx={{ ...bodyCellSx, fontWeight: 600 }}>{row.name || "-"}</TableCell>
        <TableCell sx={{ ...bodyCellSx, ...numberCellSx }}>{row.phone || "-"}</TableCell>
        <TableCell align="right" sx={{ ...bodyCellSx, ...numberCellSx, fontWeight: 600 }}>
          {row.credit === 0 && <EmptyBadge />}
          {formatMoney(row.credit)}
        </TableCell>
        <TableCell sx={{ ...bodyCellSx, minWidth: 200 }}>
          <ShareBar share={total > 0 ? (row.credit / total) * 100 : 0} />
        </TableCell>
      </TableRow>
    ));
  }

  return (
    <Box sx={{ width: "100%", maxWidth: 1440, mx: "auto", my: 3, boxSizing: "border-box" }}>
      {/* Page title, when the data was loaded, and the page's buttons. */}
      <Stack
        direction={{ xs: "column", md: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "flex-start", md: "center" }}
        spacing={1.5}
        mb={2.5}
      >
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Box
            sx={{
              width: 44,
              height: 44,
              borderRadius: 2,
              backgroundColor: color.BASE,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <AccountBalanceOutlinedIcon />
          </Box>
          <Box>
            <Typography fontSize={20} fontWeight={700} lineHeight={1.3}>
              ກວດເງິນ mastersim ຂອງ bank
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {updatedAt ? `ອັບເດດລ່າສຸດ ${updatedAt}` : query.isError ? "" : "ກຳລັງໂຫຼດ..."}
              {query.isError && (
                <Box component="span" sx={{ color: "error.main" }}>
                  {hasData ? " · ໂຫຼດໃໝ່ບໍ່ສຳເລັດ, ສະແດງຂໍ້ມູນເກົ່າ" : "ໂຫຼດຂໍ້ມູນບໍ່ສຳເລັດ"}
                </Box>
              )}
            </Typography>
          </Box>
        </Stack>
        <Stack direction="row" spacing={1}>
          <Button
            variant="outlined"
            onClick={() => query.refetch()}
            disabled={query.isFetching}
            startIcon={refreshing ? <CircularProgress size={16} color="inherit" /> : <RefreshRoundedIcon />}
            sx={neutralButtonSx}
          >
            ໂຫຼດໃໝ່
          </Button>
          <Button
            variant="contained"
            disableElevation
            onClick={() => exportExcel(rows, shownTotal)}
            disabled={rows.length === 0}
            startIcon={<FileDownloadOutlinedIcon />}
            sx={primaryButtonSx}
          >
            Export Excel
          </Button>
        </Stack>
      </Stack>

      <Box
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(3, minmax(0, 1fr))" },
          mb: 2.5,
        }}
      >
        <StatTile
          icon={<AccountBalanceWalletOutlinedIcon />}
          label="ຍອດເງິນລວມທັງໝົດ"
          value={hasData ? formatMoney(total) : null}
          unit="ກີບ"
          note={hasData ? `ລວມ ${formatMoney(all.length)} ບັນຊີ` : ""}
          loading={firstLoad}
        />
        <StatTile
          icon={<AccountBalanceOutlinedIcon />}
          label="ຈໍານວນບັນຊີ"
          value={hasData ? formatMoney(all.length) : null}
          unit="ບັນຊີ"
          note={hasData ? `ມີເງິນ ${formatMoney(all.length - emptyAccounts.length)} ບັນຊີ` : ""}
          loading={firstLoad}
        />
        <StatTile
          icon={<ErrorOutlineRoundedIcon />}
          label="ບັນຊີທີ່ເງິນໝົດ"
          value={hasData ? formatMoney(emptyAccounts.length) : null}
          unit="ບັນຊີ"
          tone={emptyAccounts.length > 0 ? "alert" : "default"}
          note={
            !hasData
              ? ""
              : emptyAccounts.length > 0
              ? emptyAccounts.map((row) => row.name).join(", ")
              : "ທຸກບັນຊີມີເງິນ"
          }
          loading={firstLoad}
        />
      </Box>

      <Paper
        elevation={0}
        sx={{
          border: `1px solid ${BORDER}`,
          borderRadius: 3,
          overflow: "hidden",
          boxShadow: "0 1px 3px rgba(0, 0, 0, 0.05)",
        }}
      >
        <Stack
          direction={{ xs: "column", sm: "row" }}
          justifyContent="space-between"
          alignItems={{ xs: "stretch", sm: "center" }}
          spacing={1.5}
          sx={{ px: 2.5, py: 1.75, borderBottom: `1px solid ${BORDER}` }}
        >
          <Box>
            <Typography fontSize={17} fontWeight={700}>
              ລາຍການຍອດເງິນ
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {!hasData
                ? "-"
                : search
                ? `ພົບ ${formatMoney(rows.length)} ຈາກ ${formatMoney(all.length)} ບັນຊີ`
                : `${formatMoney(all.length)} ບັນຊີ`}
            </Typography>
          </Box>
          <TextField
            size="small"
            placeholder="ຄົ້ນຫາ ຊື່, ເບີ ຫຼື ລະຫັດ"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ ...fieldSx, width: { xs: "100%", sm: 280 } }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRoundedIcon fontSize="small" />
                </InputAdornment>
              ),
            }}
          />
        </Stack>

        {/* Thin bar while reloading; the box keeps its height so nothing jumps. */}
        <Box sx={{ height: 3 }}>
          {refreshing && (
            <LinearProgress
              sx={{
                height: 3,
                backgroundColor: BRAND_SOFT,
                "& .MuiLinearProgress-bar": { backgroundColor: INK },
              }}
            />
          )}
        </Box>

        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                {COLUMNS.map((col) => (
                  <TableCell
                    key={col.label}
                    align={col.align}
                    sx={{ ...headCellSx, width: col.width }}
                    sortDirection={sort.by === col.sortable ? sort.dir : false}
                  >
                    {col.sortable ? (
                      <TableSortLabel
                        active={sort.by === col.sortable}
                        direction={sort.by === col.sortable ? sort.dir : "asc"}
                        onClick={() => toggleSort(col.sortable)}
                        sx={sortLabelSx}
                      >
                        {col.label}
                      </TableSortLabel>
                    ) : (
                      col.label
                    )}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {body}
              {!firstLoad && rows.length > 0 && (
                <TableRow sx={{ backgroundColor: BRAND_SOFT }}>
                  <TableCell colSpan={4} sx={{ ...bodyCellSx, fontWeight: 700, borderBottom: 0 }}>
                    {search ? `ລວມ (${formatMoney(rows.length)} ບັນຊີທີ່ພົບ)` : "ລວມທັງໝົດ"}
                  </TableCell>
                  <TableCell
                    align="right"
                    sx={{ ...bodyCellSx, ...numberCellSx, fontWeight: 700, borderBottom: 0 }}
                  >
                    {formatMoney(shownTotal)}
                  </TableCell>
                  <TableCell sx={{ ...bodyCellSx, borderBottom: 0 }}>
                    <ShareBar share={total > 0 ? (shownTotal / total) * 100 : 0} />
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Box>
  );
}
