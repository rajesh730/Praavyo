import PublicKhoj from "@/components/khoj/PublicKhoj";

export const metadata = {
  alternates: { canonical: "/khoj" },
  title: "Praavyo Khoj: Nepal's old words, saved by students",
  description: "Students across Nepal ask their grandparents for old words and save them here, with their meanings.",
};

export default function KhojPage() {
  return <PublicKhoj />;
}
