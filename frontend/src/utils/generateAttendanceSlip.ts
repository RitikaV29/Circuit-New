
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { Attendance } from "@/type/attendance";

const formatTime = (value?: string) => {
  return value
    ? new Date(value).toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })
    : "--";
};
export const generateAttendanceSlip = (record: Attendance) => {
  const doc = new jsPDF();

  // Header
  doc.setFontSize(20);
  doc.setFont("helvetica", "bold");
  doc.text("ATTENDANCE SLIP", 105, 20, { align: "center" });

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text("Employee Attendance Record", 105, 27, {
    align: "center",
  });

  doc.line(14, 33, 196, 33);

  // Employee Information
  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  doc.text("Employee Information", 14, 43);

  autoTable(doc, {
    startY: 48,
    theme: "grid",
    head: [["Field", "Details"]],
   body: [
  ["Employee Name", record.employee?.name || "--"],
  ["Employee ID", record.employee?._id || "--"],
  ["Designation", record.employee?.designation || "--"],
  ["Department", record.department || "--"],
  ["Email", record.employee?.email || "--"],
  
],

    styles: { fontSize: 10, cellPadding: 4 },
    headStyles: { fillColor: [91, 63, 180] },
  });

  // Attendance Information
  const finalY = (doc as any).lastAutoTable.finalY;

  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  doc.text("Attendance Details", 14, finalY + 12);

  const formattedDate = record.date
    ? new Date(`${record.date.slice(0, 10)}T00:00:00`)
        .toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "long",
          year: "numeric",
        })
    : "--";

  autoTable(doc, {
    startY: finalY + 17,
    theme: "grid",
    head: [["Field", "Details"]],
    body: [
      ["Date", formattedDate],
     ["Check In", formatTime(record.checkIn)],
["Check Out", formatTime(record.checkOut)],
      ["Working Hours", `${record.workingHours ?? 0} hrs`],
      // ["Break Hours", `${record.totalBreak ?? 0} hrs`],
      // ["Overtime", `${record.overtime ?? 0} hrs`],
      ["Late Minutes", `${record.lateBy ?? 0} min`],
      ["Early Leave", `${record.earlyLeaveMinutes ?? 0} min`],
     
      ["Status", record.status || "--"],
      ["Approval", record.approval || "--"],
      ["Location", record.location || "--"],
      
      ["Remarks", record.remarks || "--"],
    ],
    styles: { fontSize: 10, cellPadding: 4 },
    headStyles: { fillColor: [91, 63, 180] },
  });

  // Footer
  const pageCount = doc.getNumberOfPages();

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(9);
    doc.setTextColor(120);
    doc.text(
      "Generated Attendance Record",
      105,
      285,
      { align: "center" }
    );
  }

  // Download PDF
  const safeName = (record.employeeName || "Employee")
    .replace(/[^a-z0-9]/gi, "_");

  const safeDate = record.date?.slice(0, 10) || "attendance";

  doc.save(`${safeName}_${safeDate}_Attendance_Slip.pdf`);
};
