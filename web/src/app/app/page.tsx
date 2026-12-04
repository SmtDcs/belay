import type { Metadata } from "next";
import { RescueBidApp } from "@/components/RescueBidApp";

export const metadata: Metadata = {
  title: "RescueBid · App",
};

export default function AppPage() {
  return <RescueBidApp />;
}
