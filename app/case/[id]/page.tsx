import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ExampleCase } from "@/components/ExampleCase";
import { seatRejections } from "@/data/example-seat";
import { exampleRejections } from "@/data/example";
import { localToday } from "@/engine";

export const revalidate = 3600;
export const dynamicParams = false;

type Props = { params: Promise<{ id: string }> };

const everyCase = () => [...exampleRejections(localToday()), ...seatRejections(localToday())];
export const generateStaticParams = () => everyCase().map(({ id }) => ({ id }));

const find = async (params: Props["params"]) => {
  const { id } = await params;
  return everyCase().find((r) => r.id === id);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await find(params);
  return { title: r ? `${r.title}, ${r.company}` : "Not found" };
}

export default async function CasePage({ params }: Props) {
  const r = await find(params);
  if (!r) notFound();
  return (
    <main id="main">
      <ExampleCase id={r.id} today={localToday()} />
    </main>
  );
}
