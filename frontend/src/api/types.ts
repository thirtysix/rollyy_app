export type VehicleType = "SEDAN" | "SUV" | "TRUCK" | "VAN" | "MOTORCYCLE" | "OTHER";

export const VEHICLE_TYPES: { value: VehicleType; label: string }[] = [
  { value: "SEDAN", label: "Sedan" },
  { value: "SUV", label: "SUV" },
  { value: "TRUCK", label: "Truck" },
  { value: "VAN", label: "Van" },
  { value: "MOTORCYCLE", label: "Motorcycle" },
  { value: "OTHER", label: "Other" },
];

export interface User {
  id: string;
  email: string;
  vehicle_type: VehicleType;
  vehicle_notes: string | null;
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
  price_cents: number;
  status: OrderStatus;
  vehicle_type: string;
  vehicle_notes: string | null;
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

export interface CreateIntentOut {
  client_secret: string;
  publishable_key: string;
  amount_cents: number;
  currency: string;
}
