"use client";

import { useTransition, useState, useOptimistic, useRef } from "react";
import { toast } from "sonner";
import { updateJobStatus, deleteJob } from "../actions/Job";

export type JobStatus = "PENDING" | "INTERVIEW" | "REJECTED" | "HIRED";

interface JobActionProps {
  jobId: string;
  currentStatus: JobStatus;
  interviewDate: Date | string | null;
}

function toLocalDateTimeInput(dateInput: Date | string | null): string {
  if (!dateInput) return "";
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return "";

  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

export default function JobActionButtons({
  jobId,
  currentStatus,
  interviewDate,
}: JobActionProps) {
  const [isPending, startTransition] = useTransition();

  const [optimisticStatus, setOptimisticStatus] = useOptimistic<
    JobStatus,
    JobStatus
  >(currentStatus, (_current, newStatus) => newStatus);

  const [draftInterviewTime, setDraftInterviewTime] = useState<string>("");

  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const interviewDialogRef = useRef<HTMLDialogElement>(null);

  const openInterviewModal = () => {
    setDraftInterviewTime(toLocalDateTimeInput(interviewDate));
    interviewDialogRef.current?.showModal();
  };

  const closeInterviewModal = () => {
    interviewDialogRef.current?.close();
  };

  const executeDelete = () => {
    startTransition(async () => {
      try {
        const result = await deleteJob(jobId);
        if (!result.success) {
          toast.error(`Action Failed: ${result.error}`);
          return;
        }
        toast.success("Job permanently deleted.");
        deleteDialogRef.current?.close();
      } catch {
        toast.error("Network error while deleting job.");
      }
    });
  };

  const handleStatusChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newStatus = e.target.value as JobStatus;

    if (newStatus === "INTERVIEW") {
      openInterviewModal();
      return;
    }

    startTransition(async () => {
      setOptimisticStatus(newStatus);
      try {
        const result = await updateJobStatus(jobId, newStatus, null);
        if (!result.success) {
          toast.error(`Update Failed: ${result.error}`);
          return;
        }
        toast.success("Status updated!");
      } catch {
        toast.error("Network error while updating status.");
      }
    });
  };

  const handleSaveInterviewDate = () => {
    if (!draftInterviewTime) {
      toast.error("Please select a valid date and time.");
      return;
    }

    const parsedDate = new Date(draftInterviewTime);
    if (Number.isNaN(parsedDate.getTime())) {
      toast.error("Invalid date format.");
      return;
    }

    if (parsedDate.getTime() < Date.now()) {
      toast.error("Interview time cannot be in the past.");
      return;
    }

    startTransition(async () => {
      setOptimisticStatus("INTERVIEW");
      try {
        const result = await updateJobStatus(
          jobId,
          "INTERVIEW",
          parsedDate.toISOString(),
        );

        if (!result.success) {
          toast.error(`Failed to schedule: ${result.error}`);
          return;
        }
        toast.success("Interview scheduled!");
        closeInterviewModal();
      } catch {
        toast.error("Network error while scheduling interview.");
      }
    });
  };

  return (
    <>
      <div className="flex items-center gap-2.5 mt-4 md:mt-0">
        <select
          aria-label="Job application status"
          onChange={handleStatusChange}
          value={optimisticStatus}
          disabled={isPending}
          className="text-xs font-bold px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <option value="PENDING">PENDING</option>
          <option value="INTERVIEW">INTERVIEW</option>
          <option value="REJECTED">REJECTED</option>
          <option value="HIRED">HIRED</option>
        </select>

        {optimisticStatus === "INTERVIEW" && (
          <button
            type="button"
            onClick={openInterviewModal}
            disabled={isPending}
            className="text-xs font-semibold px-2.5 py-1.5 rounded-md bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors disabled:opacity-50"
          >
            Reschedule
          </button>
        )}

        <button
          type="button"
          onClick={() => deleteDialogRef.current?.showModal()}
          disabled={isPending}
          className="text-xs font-bold cursor-pointer w-20 py-1.5 rounded-md bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/10 hover:bg-red-100 transition-colors uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed flex justify-center items-center"
        >
          {isPending ? "..." : "Delete"}
        </button>
      </div>
      <dialog
        ref={deleteDialogRef}
        onCancel={(e) => isPending && e.preventDefault()}
        className="rounded-lg shadow-xl w-full max-w-md p-6 backdrop:bg-black/60 backdrop:backdrop-blur-sm m-auto"
      >
        <h3 className="text-lg font-bold text-slate-900">Delete Application</h3>
        <p className="text-sm text-slate-500 mt-2">
          Are you sure you want to permanently delete this job? This action
          cannot be undone.
        </p>

        <div className="flex justify-end gap-3 mt-6">
          <button
            type="button"
            onClick={() => deleteDialogRef.current?.close()}
            disabled={isPending}
            className="px-4 py-2 text-sm font-medium text-slate-600 bg-slate-100 rounded-md hover:bg-slate-200 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={executeDelete}
            disabled={isPending}
            className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-md hover:bg-red-700 disabled:opacity-50 flex items-center justify-center min-w-25"
          >
            {isPending ? "Deleting..." : "Yes, Delete"}
          </button>
        </div>
      </dialog>
      <dialog
        ref={interviewDialogRef}
        onCancel={(e) => isPending && e.preventDefault()}
        className="rounded-lg shadow-xl w-full max-w-md p-6 backdrop:bg-black/60 backdrop:backdrop-blur-sm m-auto"
      >
        <h3 className="text-lg font-bold text-slate-900">Schedule Interview</h3>
        <p className="text-sm text-slate-500 mt-2">
          Select the local date and time for the interview.
        </p>
        <input
          type="datetime-local"
          min={toLocalDateTimeInput(new Date())}
          value={draftInterviewTime}
          onChange={(e) => setDraftInterviewTime(e.target.value)}
          className="mt-4 w-full border border-slate-300 rounded-md py-2 px-3 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <div className="flex justify-end gap-3 mt-6">
          <button
            type="button"
            onClick={closeInterviewModal}
            disabled={isPending}
            className="px-4 py-2 text-sm font-medium text-slate-600 bg-slate-100 rounded-md hover:bg-slate-200 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSaveInterviewDate}
            disabled={isPending}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700 disabled:opacity-50"
          >
            {isPending ? "Saving..." : "Save Date"}
          </button>
        </div>
      </dialog>
    </>
  );
}
