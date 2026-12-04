"use client";

import React, { useState, useEffect } from "react";
import StudentLayout from "@/components/student/StudentLayout";
import apiClient from "@/services/apiClient";
import { 
  LineChart, CheckCircle2, Clock, Calendar, 
  Award, AlertCircle, FileCheck, ArrowRight, Download, Printer, ShieldAlert
} from "lucide-react";
import Link from "next/link";

export default function StudentProgressPage() {
  const [stats, setStats] = useState({
    completedWeeks: 0,
    totalWeeks: 24,
    loggedHours: 0,
    requiredHours: 480,
    approvedEntries: 0,
    pendingEntries: 0,
    completionPercentage: 0,
  });

  const [completionInfo, setCompletionInfo] = useState<{
    completion: {
      id: string;
      status: string;
      certificateReference?: string | null;
      remarks?: string | null;
    } | null;
    requirements: {
      totalHours: number;
      minHours: number;
      weeksLogged: number;
      minWeeks: number;
      unreviewedEntries: number;
      met: boolean;
    } | null;
  }>({ completion: null, requirements: null });
  const [requesting, setRequesting] = useState(false);
  const [requestMsg, setRequestMsg] = useState("");
  const [requestErr, setRequestErr] = useState("");
  const [alerts, setAlerts] = useState<Array<{ severity: string; title: string; body: string }>>([]);
  const [experienceSummary, setExperienceSummary] = useState<{
    student: {
      fullName: string;
      matricNumber: string;
      department: string;
      level: string;
      schoolName: string;
      companyName: string | null;
      supervisorName: string | null;
    };
    skillBadges: Array<{ skill: string; count: number; tier: "GOLD" | "SILVER" | "BRONZE" }>;
    highlights: Array<{ id: string; date: string; title: string; hoursWorked: number; learningOutcomes: string }>;
  } | null>(null);

  const fetchProgress = async () => {
    try {
      const [actRes, meRes, alertRes] = await Promise.allSettled([
        apiClient.get("/activities", { params: { pageSize: 100 } }),
        apiClient.get("/students/me"),
        apiClient.get("/students/me/alerts"),
      ]);

      if (alertRes.status === "fulfilled" && Array.isArray(alertRes.value.data?.messages)) {
        setAlerts(alertRes.value.data.messages);
      }

      const raw = actRes.status === "fulfilled" ? actRes.value.data : [];
      const list = Array.isArray(raw) ? raw : (Array.isArray(raw?.data) ? raw.data : []);
      const approvedList = list.filter((a: any) => a.status === "APPROVED");
      let totalHours = approvedList.reduce((sum: number, a: any) => sum + (Number(a.hoursWorked) || 0), 0);
      let approved = approvedList.length;
      let pending = list.filter((a: any) => a.status === "PENDING").length;
      let requiredHours = 480;
      let weeks = totalHours > 0 ? Math.min(24, Math.max(1, Math.round(totalHours / 20))) : 0;

      if (meRes.status === "fulfilled" && meRes.value.data?.id) {
        try {
          const compRes = await apiClient.get(`/completions/students/${meRes.value.data.id}`);
          const compData = compRes.data;
          if (compData?.requirements) {
            totalHours = compData.requirements.totalHours ?? totalHours;
            requiredHours = compData.requirements.minHours ?? 480;
            weeks = compData.requirements.weeksLogged ?? weeks;
            pending = compData.requirements.unreviewedEntries ?? pending;
            approved = compData.requirements.approvedEntries ?? approved;
          }
          setCompletionInfo({
            completion: compData?.completion ?? null,
            requirements: compData?.requirements ?? null,
          });
          const expRes = await apiClient.get(`/completions/students/${meRes.value.data.id}/experience-summary`);
          setExperienceSummary(expRes.data);
        } catch {
          // fallback to activity-derived metrics
        }
      }

      const pct = totalHours > 0 ? Math.min(100, Math.round((totalHours / requiredHours) * 100)) : 0;

      setStats({
        completedWeeks: weeks,
        totalWeeks: Math.max(completionInfo.requirements?.minWeeks ?? 12, weeks),
        loggedHours: totalHours,
        requiredHours,
        approvedEntries: approved,
        pendingEntries: pending,
        completionPercentage: pct,
      });
    } catch {
      setStats({
        completedWeeks: 0,
        totalWeeks: 12,
        loggedHours: 0,
        requiredHours: 480,
        approvedEntries: 0,
        pendingEntries: 0,
        completionPercentage: 0,
      });
    }
  };

  useEffect(() => {
    void fetchProgress();
  }, []);

  const handleRequestCompletion = async () => {
    setRequesting(true);
    setRequestErr("");
    setRequestMsg("");
    try {
      await apiClient.post("/completions");
      setRequestMsg("Completion request submitted to your supervisor for sign-off.");
      await fetchProgress();
    } catch (err: any) {
      setRequestErr(err?.response?.data?.error || "Unable to submit completion request.");
    } finally {
      setRequesting(false);
    }
  };

  const handleDownloadReport = () => {
    if (!experienceSummary) return;
    const { student, skillBadges, highlights } = experienceSummary;
    const lines = [
      `# SIWES Experience Report & CV Summary`,
      ``,
      `**Name:** ${student.fullName}`,
      `**Matriculation Number:** ${student.matricNumber}`,
      `**Institution:** ${student.schoolName} (${student.department}, ${student.level})`,
      `**Host Organisation:** ${student.companyName || "N/A"}`,
      `**Industry Supervisor:** ${student.supervisorName || "N/A"}`,
      `**Verified Hours:** ${stats.loggedHours} hours (${stats.completedWeeks} weeks)`,
      completionInfo.completion?.certificateReference
        ? `**Certificate Reference:** ${completionInfo.completion.certificateReference}`
        : `**Completion Status:** ${completionInfo.completion?.status || "IN_PROGRESS"}`,
      ``,
      `## Verified Skill Badges`,
      ...(skillBadges.length > 0
        ? skillBadges.map((b) => `- **${b.skill}** (${b.tier}, ${b.count} approved entries)`)
        : [`- No approved skill entries recorded yet.`]),
      ``,
      `## Key Approved Highlights`,
      ...(highlights.length > 0
        ? highlights.map(
            (h) =>
              `- **${h.title}** (${h.hoursWorked} hrs, ${new Date(h.date).toLocaleDateString("en-GB")}): ${h.learningOutcomes}`
          )
        : [`- No approved highlights recorded yet.`]),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `SIWES-Experience-Report-${student.matricNumber || "summary"}.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const milestones = [
    {
      title: "Placement Secured & Registered",
      description: "Company attachment confirmed and logged on SIWESFlow platform.",
      status: stats.completedWeeks > 0 ? "COMPLETED" : "IN_PROGRESS",
      date: "Week 1",
    },
    {
      title: "Introduction & Acceptance Letters Submitted",
      description: "Official ITF and institutional acceptance documents uploaded and verified.",
      status: stats.completedWeeks >= 2 ? "COMPLETED" : "IN_PROGRESS",
      date: "Week 2",
    },
    {
      title: "First Month Logbook Signoff",
      description: "Initial 4 weeks of daily logs evaluated and approved by industry supervisor.",
      status: stats.completedWeeks >= 4 ? "COMPLETED" : (stats.completedWeeks > 0 ? "IN_PROGRESS" : "UPCOMING"),
      date: "Week 4",
    },
    {
      title: "Midterm Industrial Assessment",
      description: "Institutional supervisor on-site or digital check-in and logbook extract review.",
      status: stats.completedWeeks >= 12 ? "COMPLETED" : (stats.completedWeeks >= 6 ? "IN_PROGRESS" : "UPCOMING"),
      date: "Week 12-14",
    },
    {
      title: "Final Logbook Completion & Clearance",
      description: "480 minimum logged hours, final supervisor rating, and institutional signoff.",
      status: stats.loggedHours >= 480 ? "COMPLETED" : "UPCOMING",
      date: "Week 24",
    },
  ];

  return (
    <StudentLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">SIWES Progress & Milestones</h1>
          <p className="text-slate-600 text-sm">Track your progress toward the 24-week (480-hour) industrial training completion</p>
        </div>

        <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="space-y-4 max-w-xl">
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-[#0015A4] border border-blue-100">
              Training Status: {stats.completionPercentage >= 100 ? "Completed" : "In Progress"}
            </span>
            <h2 className="text-2xl font-bold text-slate-900">
              You have completed {stats.completionPercentage}% of your required SIWES duration
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Keep submitting your daily logs consistently. Once you hit 480 verified hours and obtain all clearance documents, your school coordinator can issue your final SIWES certificate.
            </p>

            <div className="space-y-2 pt-2">
              <div className="flex justify-between text-xs font-bold text-slate-700">
                <span>{stats.loggedHours} Hours Logged</span>
                <span>{stats.requiredHours} Required</span>
              </div>
              <div className="w-full bg-slate-100 h-3.5 rounded-full overflow-hidden">
                <div
                  className="bg-[#0015A4] h-full rounded-full transition-all duration-500"
                  style={{ width: `${stats.completionPercentage}%` }}
                />
              </div>
            </div>

            {requestMsg && (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800">
                {requestMsg}
              </div>
            )}
            {requestErr && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                {requestErr}
              </div>
            )}

            {completionInfo.completion ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs space-y-1">
                <p className="font-semibold text-slate-800">
                  Completion Status: {completionInfo.completion.status.replace(/_/g, " ")}
                </p>
                {completionInfo.completion.certificateReference && (
                  <div className="flex flex-wrap items-center gap-3">
                    <p className="text-emerald-700 font-mono">
                      Certificate Reference: {completionInfo.completion.certificateReference}
                    </p>
                    <Link
                      href={`/verify-certificate?ref=${encodeURIComponent(completionInfo.completion.certificateReference)}`}
                      className="text-xs font-semibold text-[#0015A4] underline hover:text-blue-900"
                    >
                      View Public Certificate
                    </Link>
                  </div>
                )}
                {completionInfo.completion.remarks && (
                  <p className="text-slate-600">Remarks: {completionInfo.completion.remarks}</p>
                )}
                {(completionInfo.completion.status === "DECLINED_SUPERVISOR" ||
                  completionInfo.completion.status === "DECLINED_SCHOOL") &&
                  completionInfo.requirements?.met && (
                    <button
                      type="button"
                      disabled={requesting}
                      onClick={handleRequestCompletion}
                      className="mt-2 inline-flex items-center gap-2 rounded-lg bg-[#0015A4] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-900 disabled:opacity-60"
                    >
                      {requesting ? "Submitting..." : "Resubmit Completion Request"}
                    </button>
                  )}
              </div>
            ) : (
              <div className="pt-1">
                <button
                  type="button"
                  disabled={requesting || !completionInfo.requirements?.met}
                  onClick={handleRequestCompletion}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0015A4] px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-900 disabled:opacity-50"
                >
                  {requesting
                    ? "Submitting..."
                    : completionInfo.requirements?.met
                    ? "Request SIWES Completion"
                    : "Complete 480 approved hours & 12 weeks to request completion"}
                </button>
              </div>
            )}
          </div>

          <div className="relative h-36 w-36 shrink-0">
            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="40" stroke="#E2E8F0" strokeWidth="8" fill="none" />
              <circle
                cx="50"
                cy="50"
                r="40"
                stroke="#0015A4"
                strokeWidth="8"
                fill="none"
                strokeDasharray="251.2"
                strokeDashoffset={251.2 - (251.2 * stats.completionPercentage) / 100}
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-2xl font-extrabold text-slate-900">{stats.completionPercentage}%</span>
              <span className="text-[10px] uppercase font-bold text-slate-400">Complete</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center gap-3 mb-2">
              <Calendar className="h-5 w-5 text-[#0015A4]" />
              <p className="text-xs text-slate-500 font-semibold uppercase">Weeks Elapsed</p>
            </div>
            <h3 className="text-2xl font-bold text-slate-900">{stats.completedWeeks} / {stats.totalWeeks}</h3>
            <p className="text-xs text-slate-400 mt-1">{stats.totalWeeks - stats.completedWeeks} weeks remaining</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center gap-3 mb-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              <p className="text-xs text-slate-500 font-semibold uppercase">Approved Entries</p>
            </div>
            <h3 className="text-2xl font-bold text-slate-900">{stats.approvedEntries} Logs</h3>
            <p className="text-xs text-slate-400 mt-1">{stats.pendingEntries} awaiting supervisor signoff</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center gap-3 mb-2">
              <Award className="h-5 w-5 text-[#0015A4]" />
              <p className="text-xs text-slate-500 font-semibold uppercase">Clearance Status</p>
            </div>
            <h3 className="text-2xl font-bold text-slate-900">Good Standing</h3>
            <p className="text-xs text-slate-400 mt-1">No attendance or conduct flags</p>
          </div>
        </div>

        {alerts.length > 0 && (
          <div className="space-y-2">
            {alerts.map((al, i) => (
              <div
                key={i}
                className={`rounded-xl border px-4 py-3 flex items-start gap-3 ${
                  al.severity === "HIGH"
                    ? "bg-red-50 border-red-200 text-red-800"
                    : "bg-amber-50 border-amber-200 text-amber-800"
                }`}
              >
                <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold">{al.title}</p>
                  <p className="text-xs mt-0.5">{al.body}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <div>
              <h3 className="text-lg font-bold text-slate-900">Verified Skill Badges & Experience Report</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Earned automatically from supervisor-approved logbook activities.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!experienceSummary}
                onClick={handleDownloadReport}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                Export CV / Report (.md)
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0015A4] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-900"
              >
                <Printer className="h-3.5 w-3.5" />
                Print Report
              </button>
            </div>
          </div>

          {experienceSummary && experienceSummary.skillBadges.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {experienceSummary.skillBadges.map((badge) => (
                <span
                  key={badge.skill}
                  className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold border ${
                    badge.tier === "GOLD"
                      ? "bg-amber-50 border-amber-300 text-amber-800"
                      : badge.tier === "SILVER"
                      ? "bg-slate-100 border-slate-300 text-slate-800"
                      : "bg-orange-50 border-orange-200 text-orange-800"
                  }`}
                >
                  <Award className="h-3.5 w-3.5" />
                  <span>{badge.skill}</span>
                  <span className="text-[10px] uppercase opacity-75">
                    {badge.tier} ({badge.count})
                  </span>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              No verified skill badges yet. Approved logbook entries with skills will appear here.
            </p>
          )}
        </div>

        <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900 mb-6">Program Milestones</h3>

          <div className="space-y-6 relative before:absolute before:left-4 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
            {milestones.map((m, idx) => (
              <div key={idx} className="flex items-start gap-4 relative">
                <div
                  className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 z-10 ${
                    m.status === "COMPLETED"
                      ? "bg-emerald-600 text-white"
                      : m.status === "IN_PROGRESS"
                      ? "bg-[#0015A4] text-white"
                      : "bg-slate-200 text-slate-400"
                  }`}
                >
                  {m.status === "COMPLETED" ? (
                    <CheckCircle2 className="h-5 w-5" />
                  ) : (
                    <span className="text-xs font-bold">{idx + 1}</span>
                  )}
                </div>

                <div className="flex-1 bg-slate-50/70 p-4 rounded-xl border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">{m.title}</h4>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{m.description}</p>
                  </div>
                  <div className="shrink-0 text-left sm:text-right">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        m.status === "COMPLETED"
                          ? "bg-emerald-100 text-emerald-800"
                          : m.status === "IN_PROGRESS"
                          ? "bg-blue-100 text-[#0015A4]"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {m.status.replace("_", " ")}
                    </span>
                    <p className="text-[11px] text-slate-400 mt-0.5">{m.date}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </StudentLayout>
  );
}
