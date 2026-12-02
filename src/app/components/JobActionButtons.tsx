"use client";

import { updateJobStatus, deleteJob } from "../actions/Job";
import { useTransition, useState } from "react";
import { toast } from "sonner";

interface JobActionProps {
  jobId: string;
  currentStatus: string;
  currentDate: string | null;
}

const JobActionButtons = ({
  jobId,
  currentStatus,
  currentDate,
}: JobActionProps) => {
  const [isPending, startTransition] = useTransition();

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isInterviewModalOpen, setIsInterviewModalOpen] = useState(false);

  const [status, setStatus] = useState(currentStatus);

  const [interviewDate, setInterviewDate] = useState(
    currentDate ? new Date(currentDate).toISOString().slice(0, 16) : "",
  );

  const executeDelete = () => {
    startTransition(async () => {
      const result = await deleteJob(jobId);

      if (!result.success) {
        toast.error(`Action Failed: ${result.error}`);
      } else {
        toast.success("Job permanently deleted.");
        setIsDeleteModalOpen(false);
      }
    });
  };

  const handleStatusChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newStatus = e.target.value;
    setStatus(newStatus);
    if (newStatus === "INTERVIEW") {
      setIsInterviewModalOpen(true);
      return;
    }
    startTransition(async () => {
      const result = await updateJobStatus(jobId, newStatus, null);
      if (!result.success) {
        toast.error(`Update Failed: ${result.error}`);
        setStatus(currentStatus);
      } else {
        toast.success("Status Updated!");
      }
    });
  };

  const handleSaveInterviewDate = () => {
    if (!interviewDate) {
      toast.error("Please select a date and time.");
      return;
    }

    startTransition(async () => {
      const isoDate = new Date(interviewDate).toISOString();
      const result = await updateJobStatus(jobId, "INTERVIEW", isoDate);

      if (!result.success) {
        toast.error(`Failed to schedule: ${result.error}`);
        setStatus(currentStatus);
      } else {
        toast.success("Interview scheduled!");
        setIsInterviewModalOpen(false);
      }
    });
  };

  return (
    <>
      <div className="flex items-center gap-3 mt-4 md:mt-0">
        <select
          onChange={handleStatusChange}
          value={status}
          disabled={isPending}
          className="text-xs font-bold px-2 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <option value="PENDING">PENDING</option>
          <option value="INTERVIEW">INTERVIEW</option>
          <option value="REJECTED">REJECTED</option>
          <option value="HIRED">HIRED</option>
        </select>
        <button
          onClick={() => setIsDeleteModalOpen(true)}
          disabled={isPending}
          className="text-xs font-bold cursor-pointer w-20 py-1.5 rounded-md bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/10 hover:bg-red-100 transition-colors uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed flex justify-center items-center"
        >
          {isPending ? "..." : "Delete"}
        </button>
      </div>

      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6 animate-in fade-in zoom-in-95 duration-200">
            <h3 className="text-lg font-bold text-slate-900">System Alert</h3>
            <p className="text-sm text-slate-500 mt-2">
              Are you sure you want to permanently delete this job? This action
              cannot be undone.
            </p>

            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => setIsDeleteModalOpen(false)}
                disabled={isPending}
                className="px-4 py-2 text-sm font-medium text-slate-600 bg-slate-100 rounded-md hover:bg-slate-200 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={executeDelete}
                disabled={isPending}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-md hover:bg-red-700 disabled:opacity-50 flex items-center justify-center min-w-25"
              >
                {isPending ? "Deleting..." : "Yes, Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
      {isInterviewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6 animate-in fade-in zoom-in-95 duration-200">
            <h3 className="text-lg font-bold text-slate-900">
              Schedule Interview
            </h3>
            <p className="text-sm text-slate-500 mt-2">
              Select the date and time for the interview.
            </p>
            <input
              type="datetime-local"
              value={interviewDate}
              onChange={(e) => setInterviewDate(e.target.value)}
              className="mt-4 w-full border border-slate-300 rounded-md py-2 px-3 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => {
                  setIsInterviewModalOpen(false);
                  setStatus(currentStatus); // Revert select box if cancelled
                }}
                disabled={isPending}
                className="px-4 py-2 text-sm font-medium text-slate-600 bg-slate-100 rounded-md hover:bg-slate-200 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveInterviewDate}
                disabled={isPending}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700 disabled:opacity-50"
              >
                {isPending ? "Saving..." : "Save Date"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default JobActionButtons;
