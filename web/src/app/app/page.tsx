import type { Metadata } from "next";
import { BelayApp } from "@/components/BelayApp";

export const metadata: Metadata = {
  title: "Belay · App",
};

export default function AppPage() {
  return <BelayApp />;
}
