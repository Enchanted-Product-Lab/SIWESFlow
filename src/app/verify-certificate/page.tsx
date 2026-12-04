"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Award, Building2, Calendar, CheckCircle2, GraduationCap, Printer, Search, ShieldCheck, XCircle } from "lucide-react";
import apiClient from "@/services/apiClient";

interface CertificateData {
  certificateReference: string;
  verifiedAt: string;
  studentName: string;
  department: string;
  school: string;
  company: string | null;
  siwesStartDate: string | null;
  siwesEndDate: string | null;
  totalHours: number;
  weeksLogged: number;
  skills?: Array<{ skill: string; count: number; tier: "GOLD" | "SILVER" | "BRONZE" }>;
}

function VerifyCertificateContent() {
  const searchParams = useSearchParams();
  const initialRef = searchParams.get("ref") ?? "";

  const [reference, setReference] = useState(initialRef);
  const [loading, setLoading] = useState(false);
  const [certificate, setCertificate] = useState<CertificateData | null>(null);
  const [error, setError] = useState("");

  const lookup = useCallback(async (refToCheck: string) => {
    const trimmed = refToCheck.trim();
    if (!trimmed) {
      setError("Enter a SIWES certificate reference (e.g. SIWES-...).");
      setCertificate(null);
      return;
    }
    setLoading(true);
    setError("");
    setCertificate(null);
    try {
      const res = await apiClient.get(`/completions/certificate/${encodeURIComponent(trimmed)}`);
      setCertificate(res.data);
    } catch (err: any) {
      setError(err?.response?.data?.error || "No verified SIWES certificate matched that reference.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialRef) {
      void lookup(initialRef);
    }
  }, [initialRef, lookup]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void lookup(reference);
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-slate-900">
      <header className="bg-white border-b border-slate-200 px-6 py-4 print:hidden">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2 font-bold text-[#0015A4] text-lg">
            <ShieldCheck className="h-6 w-6" />
            <span>SIWESFlow</span>
          </Link>
          <Link
            href="/auth/login"
            className="text-sm font-medium text-slate-600 hover:text-[#0015A4]"
          >
            Sign In
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-10 space-y-8">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-4 print:hidden">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold text-slate-900">Verify SIWES Experience Certificate</h1>
            <p className="text-sm text-slate-600">
              Enter a certificate reference issued by a verified institution to confirm a student&apos;s industrial training record.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="e.g. SIWES-055361994152329AEA5E"
                className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#0015A4]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-[#0015A4] px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-60"
            >
              {loading ? "Verifying..." : "Verify Reference"}
            </button>
          </form>

          {error && (
            <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              <XCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {certificate && (
          <section className="bg-white rounded-2xl border-2 border-[#0015A4]/20 p-8 shadow-md space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-6">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Verified SIWES Experience
                </div>
                <h2 className="text-2xl font-bold text-slate-900 pt-2">{certificate.studentName}</h2>
                <p className="text-sm text-slate-600 font-mono">
                  Reference: {certificate.certificateReference}
                </p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 print:hidden"
              >
                <Printer className="h-4 w-4" />
                Print Certificate
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="rounded-xl bg-slate-50 p-4 border border-slate-100 space-y-1">
                <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                  <GraduationCap className="h-4 w-4 text-[#0015A4]" /> Institution & Department
                </p>
                <p className="font-semibold text-slate-900">{certificate.school}</p>
                <p className="text-xs text-slate-600">{certificate.department}</p>
              </div>

              <div className="rounded-xl bg-slate-50 p-4 border border-slate-100 space-y-1">
                <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                  <Building2 className="h-4 w-4 text-[#0015A4]" /> Host Organisation
                </p>
                <p className="font-semibold text-slate-900">{certificate.company || "Verified Placement"}</p>
                <p className="text-xs text-slate-600">
                  Verified on {new Date(certificate.verifiedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-4 border border-slate-100 space-y-1">
                <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                  <Award className="h-4 w-4 text-[#0015A4]" /> Approved Training Volume
                </p>
                <p className="font-semibold text-slate-900">
                  {certificate.totalHours} Hours · {certificate.weeksLogged} Weeks
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-4 border border-slate-100 space-y-1">
                <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-[#0015A4]" /> Training Period
                </p>
                <p className="font-semibold text-slate-900">
                  {certificate.siwesStartDate
                    ? new Date(certificate.siwesStartDate).toLocaleDateString("en-GB", { month: "short", year: "numeric" })
                    : "N/A"}{" "}
                  -{" "}
                  {certificate.siwesEndDate
                    ? new Date(certificate.siwesEndDate).toLocaleDateString("en-GB", { month: "short", year: "numeric" })
                    : "Present"}
                </p>
              </div>
            </div>

            {certificate.skills && certificate.skills.length > 0 && (
              <div className="space-y-2 pt-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Verified Skill Badges
                </p>
                <div className="flex flex-wrap gap-2">
                  {certificate.skills.map((s) => (
                    <span
                      key={s.skill}
                      className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200 px-3 py-1 text-xs font-medium text-[#0015A4]"
                    >
                      <span>{s.skill}</span>
                      <span className="text-[10px] font-bold uppercase text-blue-600">{s.tier}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

export default function VerifyCertificatePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F5F7FA] p-10 text-center text-sm text-slate-500">Loading verifier...</div>}>
      <VerifyCertificateContent />
    </Suspense>
  );
}
