export type VehicleType = "SEDAN" | "SUV" | "TRUCK" | "VAN" | "MOTORCYCLE" | "OTHER";

export const VEHICLE_TYPES: { value: VehicleType; label: string }[] = [
  { value: "SEDAN", label: "Sedan" },
  { value: "SUV", label: "SUV" },
  { value: "TRUCK", label: "Truck" },
  { value: "VAN", label: "Van" },
  { value: "MOTORCYCLE", label: "Motorcycle" },
  { value: "OTHER", label: "Other" },
];

export type ChargerPortType = "NACS" | "CCS" | "J1772" | "CHADEMO" | "TYPE_2" | "GBT";

export const CHARGER_PORT_TYPES: { value: ChargerPortType; label: string; hint: string }[] = [
  { value: "NACS", label: "NACS / Tesla", hint: "Tesla & most new EVs in NA" },
  { value: "CCS", label: "CCS Combo", hint: "DC fast — most non-Tesla EVs" },
  { value: "J1772", label: "J1772 (Type 1)", hint: "Standard NA AC port" },
  { value: "CHADEMO", label: "CHAdeMO", hint: "Older Nissan Leaf, Mitsubishi" },
  { value: "TYPE_2", label: "Type 2 (Mennekes)", hint: "EU standard" },
  { value: "GBT", label: "GB/T", hint: "China standard" },
];

export interface Vehicle {
  id: string;
  name: string;
  vehicle_type: VehicleType;
  charger_port_type: ChargerPortType;
  color: string | null;
  notes: string | null;
  battery_kwh: number | null;
  target_charge_percent: number;
  is_default: boolean;
}

export interface Badge {
  key: string;
  name: string;
  description: string;
  earned: boolean;
  progress: number;
  target: number;
  units: string;
  progress_pct: number;
}

export interface User {
  id: string;
  email: string;
  balance_cents: number;
}

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface Spot {
  id: string;
  label: string;
  location_name: string | null;
  active: boolean;
  quote_cents: number;
  eta_minutes: number;
  charger_power_kw: number;
}

export type OrderStatus = "REQUESTED" | "DISPATCHED" | "COMPLETED" | "CANCELLED";

export interface Order {
  id: string;
  spot_id: string;
  spot_label: string | null;
  spot_location_name: string | null;
  vehicle_id: string | null;
  vehicle_name: string | null;
  vehicle_type: string;
  vehicle_notes: string | null;
  charger_port_type: ChargerPortType | null;
  battery_kwh: number | null;
  starting_battery_percent: number | null;
  target_charge_percent: number | null;
  robot_name: string | null;
  price_cents: number;
  status: OrderStatus;
  created_at: string;
  dispatched_at: string | null;
  completed_at: string | null;
  eta_minutes: number | null;
  charger_power_kw: number | null;
}

export interface UserStats {
  total_sessions: number;
  total_kwh: number;
  total_miles_added: number;
  co2_kg_saved: number;
  lifetime_spent_cents: number;
}

export interface AutoTopupSettings {
  enabled: boolean;
  threshold_cents: number;
  amount_cents: number;
  card_saved: boolean;
}

export interface CreateIntentOut {
  client_secret: string;
  publishable_key: string;
  amount_cents: number;
  currency: string;
}
