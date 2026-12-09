"use client";

// #332 draft: searchable filters with long, made-up option lists (about 250 countries, 1300 goods codes).
import { useEffect, useState } from "react";
import { FilterChipRow, FilterPanel, PhoneFilterBar, ThemeToggle, useFilterParams, type FilterOption, type FilterSpec } from "../../../src";

const ISO =
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(" ");

const GOODS = ["Cà phê", "Hồ tiêu", "Hạt điều", "Gạo", "Chè", "Quế", "Hoa hồi", "Cao su", "Gỗ dán", "Sợi bông", "Giày thể thao", "Áo len", "Gốm sứ", "Thép cuộn", "Dây cáp điện", "Máy bơm", "Linh kiện nhựa", "Bao bì giấy", "Nước mắm", "Tôm đông lạnh", "Cá tra phi lê", "Thanh long", "Xoài sấy", "Dừa nạo", "Mật ong", "Đồ nội thất"];
const FORMS = ["nguyên hạt", "đã xay", "đã rang", "đông lạnh", "sấy khô", "đóng hộp", "dạng rời", "chưa gia công", "đã gia công", "loại khác"];

const CODES: FilterOption[] = Array.from({ length: 1300 }, (_, i) => {
  const code = `${String(Math.floor(i / 20) + 1).padStart(2, "0")}${String((i % 20) + 1).padStart(2, "0")}`;
  const long = i % 17 === 3 ? ", kể cả mảnh vụn và phụ phẩm, đã hoặc chưa đóng gói để bán lẻ, trừ loại thuộc nhóm khác của danh mục này" : "";
  return { value: code, label: `${code} · ${GOODS[i % GOODS.length]} ${FORMS[(i + Math.floor(i / 26)) % FORMS.length]}${long}`, count: (i * 7) % 43 };
});

const BASE: FilterSpec[] = [
  { key: "country", label: "Quốc gia", icon: "mapPin", searchable: true },
  { key: "code", label: "Mã hàng", icon: "package", kind: "single", clearValue: "all", searchable: true },
  {
    key: "group",
    label: "Nhóm hàng (không tìm)",
    icon: "folder",
    kind: "single",
    clearValue: "all",
    options: [
      { value: "all", label: "Tất cả" },
      { value: "a", label: "Nông sản" },
      { value: "b", label: "Sản phẩm thuộc nhóm khác chưa được chi tiết, kể cả mảnh vụn, phụ phẩm và hàng đã hoặc chưa đóng gói để bán lẻ" },
    ],
  },
  { key: "status", label: "Trạng thái", icon: "activity", options: [{ value: "new", label: "Mới", count: 12 }, { value: "won", label: "Đã chốt", count: 31 }] },
];

export default function FilterSearchDraft() {
  // country names come from Intl on the client, so the server render and hydration agree
  const [countries, setCountries] = useState<FilterOption[]>([]);
  useEffect(() => {
    const names = new Intl.DisplayNames(["vi"], { type: "region" });
    setCountries(
      ISO.map((c, i) => ({ value: c, label: names.of(c) ?? c, count: (i * 13) % 29 })).sort((a, b) => a.label.localeCompare(b.label, "vi")),
    );
  }, []);
  const specs = BASE.map((s) =>
    s.key === "country" ? { ...s, options: countries.length ? countries : undefined } : s.key === "code" ? { ...s, options: [{ value: "all", label: "Tất cả" }, ...CODES] } : s,
  );
  const f = useFilterParams(specs);
  const [open, setOpen] = useState(false);

  return (
    <main className="min-h-screen bg-canvas p-4 sm:p-8">
      <div className="mx-auto flex max-w-4xl flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-title font-semibold text-strong">Công ty (bản nháp #332)</h1>
          <ThemeToggle />
        </div>
        <div className="max-md:hidden">
          <FilterChipRow filters={f.filters} onChange={f.onChange} onClear={f.onClear} />
        </div>
        <div className="md:hidden">
          <PhoneFilterBar activeCount={f.activeCount} onOpenFilters={() => setOpen(true)} filtersOpen={open} />
        </div>
        <FilterPanel open={open} onClose={() => setOpen(false)} filters={f.filters} onChange={f.onChange} onClear={f.onClear} resultCount={48} />
        <p className="text-ui text-muted break-all tabular-nums">URL: ?{f.params.toString()}</p>
      </div>
    </main>
  );
}
