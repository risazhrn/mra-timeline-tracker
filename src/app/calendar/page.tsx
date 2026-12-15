"use client";

import { useState } from "react";
import { addMonths, startOfMonth } from "date-fns";
import { WeekCalendar } from "@/components/WeekCalendar";
import { useTracker } from "@/components/tracker-context";
import { Button, Card, Icon, IconButton, Loading, PageHeader, UnitFilter, inputCls } from "@/components/ui";
import { api } from "@/lib/api";
import { fmt, fmtDate, toDate } from "@/lib/dates";
import { AGENDA_STATES } from "@/lib/status";
import { blockStyle } from "@/lib/color";

export default function CalendarPage() {
  const { loaded, today, visibleProjects, visibleAgendas, statusStyles, openAgenda, newAgenda, mutateAgendas, run } =
    useTracker();
  const [picked, setPicked] = useState<Date | null>(null);

  if (!loaded || !today) {
    return (
      <>
        <PageHeader title="Calendar" />
        <Loading />
      </>
    );
  }
  const month = picked ?? startOfMonth(toDate(today));

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Calendar"
        subtitle={fmt(today, "EEEE, d MMMM yyyy")}
        actions={
          <Button variant="primary" onClick={() => newAgenda()}>
            <Icon.Plus /> Agenda
          </Button>
        }
      />
      <UnitFilter />
      <Card className="fade-in overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5 sm:px-4">
          <div className="flex items-center gap-1">
            <IconButton label="Bulan sebelumnya" onClick={() => setPicked(addMonths(month, -1))}>
              <Icon.ChevronLeft />
            </IconButton>
            <div className="min-w-36 text-center text-sm font-extrabold capitalize">{fmtDate(month, "MMMM yyyy")}</div>
            <IconButton label="Bulan berikutnya" onClick={() => setPicked(addMonths(month, 1))}>
              <Icon.ChevronRight />
            </IconButton>
          </div>
          <button onClick={() => setPicked(null)} className="h-7 rounded-full border border-line px-2.5 text-[11px] font-semibold text-muted transition hover:text-ink">
            Hari ini
          </button>
          <input
            type="month"
            aria-label="Pilih bulan"
            className={`${inputCls} hidden h-7 w-auto text-xs sm:block`}
            value={fmtDate(month, "yyyy-MM")}
            onChange={(e) => e.target.value && setPicked(toDate(`${e.target.value}-01`))}
          />
          <div className="flex-1" />
          <span className="hidden text-[10px] text-faint xl:inline" title="Klik block: buka card · Drag: geser tanggal · Tarik ujung: ubah durasi · Double-click area kosong: tambah agenda">
            Drag untuk geser · double-click untuk tambah
          </span>
          <div className="flex flex-wrap gap-3 text-[11px] text-muted">
            {AGENDA_STATES.map((s) => (
              <span key={s} className="flex items-center gap-1.5">
                <span className="h-2.5 w-4 rounded-[3px] border" style={blockStyle(statusStyles[s].color)} /> {statusStyles[s].label}
              </span>
            ))}
          </div>
        </div>
        <WeekCalendar
          month={month}
          agendas={visibleAgendas}
          projects={visibleProjects}
          today={today}
          onOpen={openAgenda}
          onCreateAt={(project_id, d) => newAgenda({ project_id, start_date: d, end_date: d })}
          onReschedule={(a, start_date, end_date) => {
            mutateAgendas((as) => as.map((x) => (x.id === a.id ? { ...x, start_date, end_date } : x)));
            run(api.updateAgenda(a.id, { start_date, end_date }));
          }}
        />
      </Card>
    </div>
  );
}
