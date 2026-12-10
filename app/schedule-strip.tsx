"use client";
import { useState } from "react";
const dayString = (d: Date) => d.toISOString().slice(0,10);
export function ScheduleStrip({ orders, selected, select }: {orders: {date: string}[]; selected: string; select: (value: string) => void}) {
  const [offset, setOffset] = useState(0);
  const today = new Intl.DateTimeFormat("en-CA",{ timeZone:"Asia/Jakarta", year:"numeric", month:"2-digit", day:"2-digit" }).format(new Date());
  const first = new Date(today + "T12:00:00Z");
  first.setUTCDate(first.getUTCDate() - (first.getUTCDay() + 6) % 7 + offset * 7);
  const days = Array.from({length:7}, (_,i) => new Date(first.getTime() + i * 86400000));
  const fmt = (d: Date, options: Intl.DateTimeFormatOptions) => d.toLocaleDateString("id-ID", {...options,timeZone:"Asia/Jakarta"});
  function move(step:number) { setOffset(offset+step); select(""); }
  return <section className="schedule-strip">
    <div className="calendar-caption"><h2>{fmt(first,{month:"long",year:"numeric"})}</h2><div>
      <button onClick={() => move(-1)} aria-label="Minggu sebelumnya">‹</button>
      <button onClick={() => { setOffset(0); select(""); }}>Minggu ini</button>
      <button onClick={() => move(1)} aria-label="Minggu berikutnya">›</button>
    </div></div>
    <div className="calendar-days">{days.map(d=>{
      const id=dayString(d), count=orders.filter(o=>o.date===id).length;
      return <button key={id} aria-pressed={selected===id} aria-current={today===id ? "date" : undefined} aria-label={fmt(d,{weekday:"long",day:"numeric",month:"long"}) + ", " + count + " penjemputan"} onClick={()=>select(selected===id ? "" : id)}>
        <span>{fmt(d,{weekday:"short"})}</span><strong>{d.getUTCDate()}</strong><small>{count ? count + " jemput" : today===id ? "Hari ini" : ""}</small>
      </button>;
    })}</div>
    {selected && <button className="calendar-clear" onClick={()=>select("")}>Tampilkan semua jadwal</button>}
  </section>;
}
