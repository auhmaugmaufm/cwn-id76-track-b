'use client';
import { useRouter } from 'next/navigation';
export default function DatePicker({ value }: { value: string }) {
  const router = useRouter();
  return <input type="date" data-testid="report-date" name="date" defaultValue={value} key={value}
    onChange={e => { if (e.target.value) router.push(`/report?date=${e.target.value}`); }} />;
}
