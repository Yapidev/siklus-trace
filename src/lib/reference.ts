export const CO2E_METHODOLOGY_NOTE =
  "Estimasi awal dengan faktor seragam 1,5 tCO2e/ton plastik (acuan UK DESNZ/DEFRA AR5 & US EPA WARM v16: PET 1,65 | HDPE 1,32 | PP 1,27 tCO2e/ton; kalibrasi spesifik polimer pada fase TKT 5).";

export const CO2E_METHODOLOGY_SHORT = "1,5 tCO2e/ton · DEFRA AR5 & EPA WARM v16";

export interface BaselineItem {
  label: string;
  value: string;
  detail: string;
}

export const SURABAYA_BASELINE_SOURCE = "DLH & SIPSN";

export const SURABAYA_BASELINE_ITEMS: BaselineItem[] = [
  {
    label: "TPS3R",
    value: "12 unit",
    detail: "50,81 ton/hari",
  },
  {
    label: "Super Depo Sutorejo",
    value: "11,85 ton/hari",
    detail: "Kapasitas harian",
  },
  {
    label: "Bank Sampah Unit",
    value: "670 unit",
    detail: "Ekosistem Kota Surabaya",
  },
  {
    label: "BSIS",
    value: "30–40 ton/bln",
    detail: "Target 120–150 ton/bln",
  },
];

export const SURABAYA_BASELINE_SUMMARY =
  "Konteks Baseline Surabaya (DLH & SIPSN): 12 TPS3R (50,81 ton/hari), Super Depo Sutorejo (11,85 ton/hari), 670 Bank Sampah unit, dan BSIS (30–40 ton/bulan menuju target 120–150 ton/bulan).";
