import type { UserRole } from "@/types/api";

export const IS_DEMO_AUTH_ENABLED =
  process.env.NEXT_PUBLIC_ENABLE_DEMO_AUTH === "true";

interface DemoAccount {
  email: string;
  password: string;
  label: string;
}

export function getDemoAccount(role: UserRole): DemoAccount | null {
  if (!IS_DEMO_AUTH_ENABLED) return null;
  if (role === "FARMER") {
    return {
      email: "asep@petani.agrilink.id",
      password: "password123",
      label: "Petani (Kang Asep)",
    };
  }
  return {
    email: "sundarasa@buyer.agrilink.id",
    password: "password123",
    label: "Pembeli (Katering Sunda Rasa)",
  };
}
