import  { useAdminAttendance } from '@/hooks/useAdminAttendance';
import AdminDashboardSkeleton from '@/components/shared/skeletons/AdminDashboardSkeleton';
import ErrorState from '@/components/shared/ErrorState';
import AdminKpiCards from '@/components/sales/AdminKpiCards';
import ApprovalTable from '@/components/sales/ApprovalTable';
import EmployeeAttendanceList from './EmployeeAttendanceList';

const AdminApproval = () => {
  const {
    data,
    isLoading,
    error,
    actionLoading,
    fetchData,
    handleApprove,
    handleReject,
  } = useAdminAttendance();

  if (isLoading) {
    return <AdminDashboardSkeleton />;
  }

  if (error || !data) {
    return (
      <ErrorState
        message={error || "Could not load admin data."}
        onRetry={fetchData}
      />
    );
  }
//  console.log(`Attendance : ${JSON.stringify(data)}`);
const {
  kpis,
  approvals,
  employees,
} = data;
console.log("Full API Data:", data);
console.log("Approvals:", approvals);
console.log("Approvals Length:", approvals?.length);
console.log("KPI DATA:", JSON.stringify(kpis, null, 2));
  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-8">
      <AdminKpiCards kpis={kpis} />

      {/* Add Filters and Search component here in the future */}
      
      <ApprovalTable 
        records={employees}
        onApprove={handleApprove}
        onReject={handleReject}
        actionLoading={actionLoading}
      />

      <EmployeeAttendanceList
  employees={employees}
/>
    </div>
  );
};

export default AdminApproval;