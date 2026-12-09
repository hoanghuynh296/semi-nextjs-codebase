"use client";

import { useEffect, useState } from "react";
import { FilterChipRow, type FilterDef, type FilterOption } from "@semi/ui";

const ISO =
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(" ");

// about 250 countries, named by the browser (after mount, so the server render and hydration agree)
function useCountries(): FilterOption[] | undefined {
  const [list, setList] = useState<FilterOption[]>();
  useEffect(() => {
    const names = new Intl.DisplayNames(["vi"], { type: "region" });
    setList(ISO.map((c, i) => ({ value: c, label: names.of(c) ?? c, count: (i * 13) % 29 })).sort((a, b) => a.label.localeCompare(b.label, "vi")));
  }, []);
  return list;
}

// 1300 made-up goods codes; some labels are long and wrap
const GOODS = ["Cà phê", "Hồ tiêu", "Hạt điều", "Gạo", "Chè", "Quế", "Hoa hồi", "Cao su", "Gỗ dán", "Sợi bông", "Giày thể thao", "Áo len", "Gốm sứ", "Thép cuộn", "Dây cáp điện", "Máy bơm", "Linh kiện nhựa", "Bao bì giấy", "Nước mắm", "Tôm đông lạnh", "Cá tra phi lê", "Thanh long", "Xoài sấy", "Dừa nạo", "Mật ong", "Đồ nội thất"];
const FORMS = ["nguyên hạt", "đã xay", "đã rang", "đông lạnh", "sấy khô", "đóng hộp", "dạng rời", "chưa gia công", "đã gia công", "loại khác"];
const CODES: FilterOption[] = [
  { value: "all", label: "Tất cả" },
  ...Array.from({ length: 1300 }, (_, i) => {
    const code = `${String(Math.floor(i / 20) + 1).padStart(2, "0")}${String((i % 20) + 1).padStart(2, "0")}`;
    const tail = i % 17 === 3 ? ", kể cả mảnh vụn và phụ phẩm, đã hoặc chưa đóng gói để bán lẻ" : "";
    return { value: code, label: `${code} · ${GOODS[i % GOODS.length]} ${FORMS[(i + Math.floor(i / 26)) % FORMS.length]}${tail}`, count: (i * 7) % 43 };
  }),
];

export default function FilterChipRowSearchable() {
  const countries = useCountries();
  const [sel, setSel] = useState<Record<string, string[]>>({});
  const filters: FilterDef[] = [
    // turn search on for long lists only
    { key: "country", label: "Quốc gia", icon: "mapPin", options: countries, searchable: (countries?.length ?? 0) > 10, selected: sel.country ?? [] },
    { key: "code", label: "Mã hàng", icon: "package", kind: "single", clearValue: "all", options: CODES, searchable: true, selected: sel.code ?? [] },
    { key: "status", label: "Trạng thái", icon: "activity", options: [{ value: "new", label: "Mới" }, { value: "won", label: "Đã chốt" }], selected: sel.status ?? [] },
  ];
  return (
    <div className="flex flex-col gap-2 w-full min-w-0">
      <FilterChipRow filters={filters} onChange={(key, selected) => setSel({ ...sel, [key]: selected })} onClear={() => setSel({})} />
      <p className="text-ui text-muted tabular-nums">
        {Object.entries(sel).filter(([, v]) => v.length).map(([k, v]) => `${k}: ${v.join(", ")}`).join(" · ") || "Chưa lọc"}
      </p>
    </div>
  );
}
