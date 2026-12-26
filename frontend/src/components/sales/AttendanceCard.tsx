// import { Clock, Timer, MapPin, MoreVertical } from "lucide-react";
// import type { Attendance } from "../../type/attendance";
// import AttendanceStatusBadge from "./AttendanceStatusBadge";

// export default function AttendanceCard({
//   record,
//   onView,
//   showEmployee,
// }: {
//   record: Attendance;
//   onView: (record: Attendance) => void;
//   showEmployee?: boolean;
// }) {
//   const day = new Date(record.date).toLocaleDateString("en-US", { weekday: "short" });
//   const dateLabel = new Date(record.date).toLocaleDateString("en-US", { day: "2-digit", month: "short" });
// const formatTime = (value?: string | null) => {
//   if (!value) return "--:--";

//   return new Date(value).toLocaleTimeString("en-IN", {
//     hour: "2-digit",
//     minute: "2-digit",
//     hour12: true,
//   });
// };
//   return (
//     <button
//       onClick={() => onView(record)}
//       className="w-full text-left rounded-2xl border border-base-300 bg-base-100 p-4 shadow-sm active:scale-[0.99] transition-transform"
//     >
//       <div className="flex items-start justify-between">
//         <div className="flex items-center gap-3">
//           {showEmployee &&   (record.profileImage ? (
//               <img
//                 src={record.profileImage}
//                 alt={record.employeeName}
//                 className="w-9 h-9 rounded-full object-cover"
//               />
//             ) : (
//               <div className="w-9 h-9 rounded-full bg-base-200 flex items-center justify-center text-sm font-semibold">
//                 {record.employeeName?.charAt(0).toUpperCase()}
//               </div>
//             ))}
//           <div>
//             {showEmployee && <p className="text-sm font-semibold leading-tight">{record.employeeName}</p>}
//             <p className="text-xs text-base-content/60">
//               {day}, {dateLabel}
//             </p>
//           </div>
//         </div>
//         <AttendanceStatusBadge status={record.status} />
//       </div>

//       <div className="grid grid-cols-3 gap-2 mt-3 text-xs">
//         <div className="flex flex-col">
//           <span className="text-base-content/50">Check In</span>
//           <span className="font-medium">{formatTime(record.checkIn)}</span>
//         </div>
//         <div className="flex flex-col">
//           <span className="text-base-content/50">Check Out</span>
//           <span className="font-medium">{formatTime(record.checkOut)}</span>
//         </div>
//         <div className="flex flex-col">
//           <span className="text-base-content/50">Hours</span>
//           <span className="font-medium">{record.totalHours}h</span>
//         </div>
//       </div>

//       <div className="flex items-center gap-3 mt-3 pt-3 border-t border-base-200 text-[11px] text-base-content/50">
//         {record.lateMinutes > 0 && (
//           <span className="flex items-center gap-1">
//             <Clock className="w-3 h-3" /> {record.lateMinutes}m late
//           </span>
//         )}
//         {record.overtimeHours > 0 && (
//           <span className="flex items-center gap-1">
//             <Timer className="w-3 h-3" /> {record.overtimeHours}h OT
//           </span>
//         )}
//         {record.location && (
//           <span className="flex items-center gap-1 truncate">
//             <MapPin className="w-3 h-3" /> {record.location}
//           </span>
//         )}
//         <MoreVertical className="w-3.5 h-3.5 ml-auto" />
//       </div>
//     </button>
//   );
// }

import { Clock, /* Timer, */ MapPin, MoreVertical /* , Coffee */ } from "lucide-react";
import type { Attendance } from "../../type/attendance";
import AttendanceStatusBadge from "./AttendanceStatusBadge";

export default function AttendanceCard({
  record,
  onView,
  showEmployee,
}: {
  record: Attendance;
  onView: (record: Attendance) => void;
  showEmployee?: boolean;
}) {
  const day = new Date(record.date).toLocaleDateString("en-US", {
    weekday: "short",
  });

  const dateLabel = new Date(record.date).toLocaleDateString("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const formatTime = (value?: string | null) => {
    if (!value) return "--:--";

    return new Date(value).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  return (
    <button
      type="button"
      onClick={() => onView(record)}
      className="w-full text-left rounded-2xl border border-base-300 bg-base-100 p-4 shadow-sm active:scale-[0.99] transition-transform"
    >
      {/* Employee and Status */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          {showEmployee && (
            <>
              {record.employee?.imageUrl ? (
                <img
                  src={record.employee.imageUrl}
                  alt={record.employee.name || "Employee"}
                  className="w-10 h-10 rounded-full object-cover"
                />
              ) : (
                <div className="w-10 h-10 shrink-0 rounded-full bg-base-200 flex items-center justify-center text-sm font-semibold">
                  {record.employee?.name?.charAt(0).toUpperCase() || "?"}
                </div>
              )}

              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">
                  {record.employee?.name || "Unknown Employee"}
                </p>

                <p className="text-xs text-base-content/50 truncate">
                  {record.employee?.designation || "--"}
                </p>

                <p className="text-xs text-base-content/50">
                  {record.department || "--"}
                </p>
              </div>
            </>
          )}

          {!showEmployee && (
            <div>
              <p className="text-sm font-semibold">{record.shift || "Attendance"}</p>
              <p className="text-xs text-base-content/60">
                {day}, {dateLabel}
              </p>
            </div>
          )}
        </div>

        <AttendanceStatusBadge status={record.status} />
      </div>

      {showEmployee && (
        <p className="text-xs text-base-content/60 mt-3">
          {day}, {dateLabel} · {record.shift || "--"}
        </p>
      )}

      {/* Check-in / Check-out / Hours */}
      <div className="grid grid-cols-3 gap-2 mt-4 text-xs">
        <div className="rounded-lg bg-base-200 p-2">
          <span className="text-base-content/50">Check In</span>
          <p className="font-semibold mt-1">
            {formatTime(record.checkIn)}
          </p>
        </div>

        <div className="rounded-lg bg-base-200 p-2">
          <span className="text-base-content/50">Check Out</span>
          <p className="font-semibold mt-1">
            {formatTime(record.checkOut)}
          </p>
        </div>

        <div className="rounded-lg bg-base-200 p-2">
          <span className="text-base-content/50">Working</span>
          <p className="font-semibold mt-1">
            {record.totalHours ?? "00:00"}
          </p>
        </div>
      </div>

      {/* Additional Details */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 mt-3 pt-3 border-t border-base-200 text-[11px] text-base-content/60">

        {/* Break temporarily disabled
        {record.breakHours && (
          <span className="flex items-center gap-1">
            <Coffee className="w-3 h-3" />
            Break: {record.breakHours}
          </span>
        )}
        */}

        {record.lateMinutes > 0 && (
          <span className="flex items-center gap-1 text-warning">
            <Clock className="w-3 h-3" />
            {record.lateMinutes}m late
          </span>
        )}

        {/* Overtime temporarily disabled
        {record.overtimeHours > 0 && (
          <span className="flex items-center gap-1 text-success">
            <Timer className="w-3 h-3" />
            {record.overtimeHours}h OT
          </span>
        )}
        */}

        {record.location && (
          <span className="flex items-center gap-1 truncate max-w-full">
            <MapPin className="w-3 h-3 shrink-0" />
            {record.location}
          </span>
        )}

        {record.remarks && (
          <p className="w-full truncate">
            Remarks: {record.remarks}
          </p>
        )}

        <MoreVertical className="w-3.5 h-3.5 ml-auto" />
      </div>
    </button>
  );
}
