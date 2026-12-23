"use client";

import { useEffect, useState } from "react";
import { useAdminAuth } from "@/lib/auth/AdminAuthContext";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { parseCsv } from "@/lib/certificates/csv";
import { CertificatePreview } from "@/components/verification/CertificatePreview";

type Program = { id: string; code: string; name: string; program_kind: string };
type Person = {
  id: string; full_name: string; email: string; registration_verified: boolean;
  certificate_display_name: string | null; display_name_reviewed_at: string | null;
  attendance_day_1: boolean | null; attendance_day_2: boolean | null; attendance_day_3: boolean | null;
  assignment_day_1: boolean | null; assignment_day_2: boolean | null; assignment_day_3: boolean | null;
  day_3_feedback_completed: boolean | null; eligibility_status: string;
  certificate?: { certificate_number: string; status: string } | null;
};
type CertType = { id: string; name: string; code: string; is_active: boolean };
const checks: (keyof Person)[] = ["registration_verified", "attendance_day_1", "attendance_day_2", "attendance_day_3", "assignment_day_1", "assignment_day_2", "assignment_day_3", "day_3_feedback_completed"];
const labels = ["Registered", "Day 1 attendance", "Day 2 attendance", "Day 3 attendance", "Day 1 assignment", "Day 2 assignment", "Day 3 assignment", "Day 3 feedback"];

export default function ProgramsPage() {
  const { authedFetch } = useAdminAuth();
  const [programs, setPrograms] = useState<Program[]>([]);
  const [programId, setProgramId] = useState("");
  const [people, setPeople] = useState<Person[]>([]);
  const [nameDrafts, setNameDrafts] = useState<Record<string, string>>({});
  const [certificateTypes, setCertificateTypes] = useState<CertType[]>([]);
  const [typeId, setTypeId] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [testRunId, setTestRunId] = useState("");
  const [testSent, setTestSent] = useState(false);
  const [testApproved, setTestApproved] = useState(false);
  const [dailyQuota, setDailyQuota] = useState("");
  const [monthlyQuota, setMonthlyQuota] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string[][]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function loadPrograms() {
    const res = await authedFetch("/api/admin/programs");
    if (!res.ok) { setMessage("Could not load programmes. Apply the reviewed database migration first."); return; }
    const data: Program[] = await res.json(); setPrograms(data);
    const active = data.find((p) => p.code === "AI-AGENT-MASTERCLASS-2026");
    if (active) setProgramId(active.id);
  }
  async function loadTypes() {
    const res = await authedFetch("/api/admin/certificate-types");
    if (res.ok) { const types: CertType[] = await res.json(); setCertificateTypes(types.filter((t) => t.is_active)); const preferred = types.find((t) => t.code === "AI-AGENT-COMPLETION-2026"); if (preferred) setTypeId(preferred.id); }
  }
  async function loadPeople(id: string) {
    if (!id) return;
    const res = await authedFetch(`/api/admin/programs/${id}/participants`);
    if (res.ok) {
      const data: Person[] = await res.json();
      setPeople(data);
      setNameDrafts(Object.fromEntries(data.map((p) => [p.id, p.certificate_display_name ?? p.full_name])));
    }
  }
  async function loadTest(id: string) {
    if (!id) return;
    const res = await authedFetch(`/api/admin/certificate-test?programId=${encodeURIComponent(id)}`);
    if (res.ok) { const test = await res.json(); setTestRunId(test?.id ?? ""); setTestSent(Boolean(test?.sent_at)); setTestApproved(Boolean(test?.approved_at)); }
  }
  useEffect(() => { loadPrograms(); loadTypes(); }, []);
  useEffect(() => { if (programId) { loadPeople(programId); loadTest(programId); } }, [programId]);
  async function importCsv() {
    if (!file || !programId) return;
    setBusy(true); setMessage("");
    const body = new FormData(); body.set("file", file);
    const res = await authedFetch(`/api/admin/programs/${programId}/import`, { method: "POST", body });
    const data = await res.json().catch(() => ({}));
    setMessage(res.ok ? `Imported ${data.imported} rows. ${data.rowErrors?.length ?? 0} rows need correction. No one was issued or emailed.` : (data.error ?? "Import failed."));
    setBusy(false); if (res.ok) loadPeople(programId);
  }
  async function review(person: Person, status: string) {
    const res = await authedFetch(`/api/admin/programs/${programId}/participants/${person.id}/eligibility`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setMessage(data.error ?? "Could not update eligibility."); return; }
    loadPeople(programId);
  }
  async function confirmName(person: Person) {
    const res = await authedFetch(`/api/admin/programs/${programId}/participants/${person.id}/display-name`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName: nameDrafts[person.id] ?? "" }),
    });
    const data = await res.json().catch(() => ({}));
    setMessage(res.ok ? `Certificate name confirmed for ${person.full_name}.` : (data.error ?? "Could not confirm the name."));
    if (res.ok) {
      setPeople((current) => current.map((p) => p.id === person.id ? { ...p, certificate_display_name: data.displayName, display_name_reviewed_at: new Date().toISOString() } : p));
      setNameDrafts((current) => ({ ...current, [person.id]: data.displayName }));
    }
  }
  async function issueSelected() {
    if (people.some((p) => selected.includes(p.id) && (!p.display_name_reviewed_at || (nameDrafts[p.id] ?? "").trim().replace(/\s+/g, " ") !== p.certificate_display_name))) {
      setMessage("Confirm each selected certificate name before issuing."); return;
    }
    setBusy(true);
    const res = await authedFetch(`/api/admin/programs/${programId}/issue`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ participantIds: selected, certificateTypeId: typeId }) });
    const data = await res.json().catch(() => ({}));
    setMessage(res.ok ? `Issued ${data.issued?.filter((x: { state: string }) => x.state === "issued").length ?? 0} certificates. No emails were sent.` : (data.error ?? "Issuance failed."));
    setBusy(false); setSelected([]);
  }
  async function sendTest() {
    if (!programId || !typeId) return;
    setBusy(true);
    const res = await authedFetch("/api/admin/certificate-test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ programId, certificateTypeId: typeId }) });
    const data = await res.json().catch(() => ({}));
    setMessage(res.ok ? "One test certificate email was sent to your confirmed address. Review the email and download before approving it." : (data.error ?? "Test send failed."));
    if (res.ok) { setTestRunId(data.runId); setTestSent(true); setTestApproved(false); }
    else { await loadTest(programId); }
    setBusy(false);
  }
  async function approveTest() {
    setBusy(true);
    const res = await authedFetch(`/api/admin/certificate-test/${testRunId}/approve`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setMessage(res.ok ? "Test approved. Bulk sending is unlocked." : (data.error ?? "Could not approve the test."));
    if (res.ok) setTestApproved(true);
    setBusy(false);
  }
  async function sendBulk() {
    setBusy(true);
    const res = await authedFetch(`/api/admin/programs/${programId}/send-claims`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ availableDailyQuota: dailyQuota, availableMonthlyQuota: monthlyQuota }) });
    const data = await res.json().catch(() => ({}));
    setMessage(res.ok ? `Claim emails recorded as sent: ${data.sent}; failed: ${data.failed}; delivery state discrepancies: ${data.deliveryStateDiscrepancies ?? 0}. Review discrepancies before retrying.` : (data.error ?? "Bulk send failed."));
    setBusy(false);
  }
  async function resendClaim(person: Person) {
    const res = await authedFetch(`/api/admin/programs/${programId}/participants/${person.id}/resend-claim`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setMessage(res.ok ? (data.previousLinksInvalidated ? `A fresh claim link was emailed to ${person.email}; earlier links are invalidated.` : `A fresh claim link was emailed to ${person.email}, but older links still need invalidation.`) : (data.error ?? "Could not resend the claim."));
  }
  return <div>
    <PageHeader title="Program participants" description="Import the existing Google Sheets roster and review evidence before issuing certificates." />
    <Card className="mb-5">
      <details>
        <summary className="cursor-pointer py-2 font-semibold">Preview certificate design</summary>
        <div className="mt-4"><CertificatePreview defaultProgramme={programs.find(p => p.id === programId)?.name || "Sample programme"} /></div>
      </details>
    </Card>
    <Card className="mb-5">
      <label className="block text-sm font-medium">Programme</label>
      <select value={programId} onChange={(e) => setProgramId(e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
        <option value="">Choose a programme</option>{programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      <label className="mt-4 block text-sm font-medium">Import CSV from Excel or Google Sheets</label>
      <p className="mt-1 text-xs text-slate-500">Required columns: Full Name, Email Address, Registered, Day 1–3 Attendance, Day 1–3 Assignment. Add “Day 3 Feedback” to track the final criterion. Missing feedback stays unknown and cannot qualify.</p>
      <input type="file" accept=".csv,text/csv" onChange={async (e) => {
        const chosen = e.target.files?.[0] ?? null; setFile(chosen); setPreview([]);
        if (chosen) setPreview(parseCsv(await chosen.text()).slice(0, 6));
      }} className="mt-3 block text-sm" />
      {preview.length > 1 ? <div className="mt-3 overflow-x-auto rounded border border-slate-200"><p className="px-3 py-2 text-xs text-slate-600">Previewing {preview.length - 1} sample rows. Confirm the headings and values before import.</p><table className="min-w-full text-left text-xs"><thead><tr>{(preview[0] ?? []).map((h, i) => <th key={i} className="border-t px-2 py-1">{h}</th>)}</tr></thead><tbody>{preview.slice(1).map((row, ri) => <tr key={ri}>{(preview[0] ?? []).map((_, ci) => <td key={ci} className="border-t px-2 py-1">{row[ci] ?? ""}</td>)}</tr>)}</tbody></table></div> : null}
      <button disabled={!file || !programId || busy || preview.length < 2} onClick={importCsv} className="mt-3 rounded-lg bg-brand-royal px-4 py-2 text-sm font-medium text-white disabled:opacity-50">{busy ? "Importing…" : "Confirm import"}</button>
      {message ? <p role="status" className="mt-3 text-sm text-slate-600">{message}</p> : null}
    </Card>
    <Card className="mb-5">
      <h2 className="font-medium">Test and certificate delivery</h2>
      <p className="mt-1 text-xs text-slate-500">Send a test to florenceonyi09@gmail.com, review the latest email and download, then approve it to unlock bulk sending. A new test requires a new approval.</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button disabled={!programId || !typeId || busy} onClick={sendTest} className="rounded-lg border border-brand-royal px-4 py-2 text-sm text-brand-royal disabled:opacity-50">{testSent ? "Send another test certificate" : "Send test certificate"}</button>
        {testSent && !testApproved ? <button disabled={busy} onClick={approveTest} className="rounded-lg bg-brand-royal px-4 py-2 text-sm text-white disabled:opacity-50">I reviewed the test — approve</button> : null}
        {testApproved ? <span className="text-sm font-medium text-emerald-700">Test approved</span> : null}
      </div>
      {testApproved ? <div className="mt-4 border-t pt-4"><p className="text-sm font-medium">Resend quota check</p><p className="mt-1 text-xs text-slate-500">Read current remaining amounts in Resend immediately before sending. Sending stops if available quota is below the recipient count.</p><div className="mt-2 flex flex-wrap gap-2"><input type="number" min="0" placeholder="Daily remaining" value={dailyQuota} onChange={(e) => setDailyQuota(e.target.value)} className="w-40 rounded border px-3 py-2 text-sm"/><input type="number" min="0" placeholder="Monthly remaining" value={monthlyQuota} onChange={(e) => setMonthlyQuota(e.target.value)} className="w-40 rounded border px-3 py-2 text-sm"/><button disabled={busy || !dailyQuota || !monthlyQuota} onClick={sendBulk} className="rounded-lg bg-brand-royal px-4 py-2 text-sm text-white disabled:opacity-50">Send claim emails</button></div></div> : null}
    </Card>
    {people.some((p) => p.eligibility_status === "eligible") ? <Card className="mb-4"><label className="block text-sm font-medium">Certificate type</label><select value={typeId} onChange={(e) => setTypeId(e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"><option value="">Choose certificate type</option>{certificateTypes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select><button disabled={!selected.length || !typeId || busy} onClick={issueSelected} className="mt-3 rounded-lg bg-brand-royal px-4 py-2 text-sm font-medium text-white disabled:opacity-50">{busy ? "Issuing…" : `Issue selected (${selected.length})`}</button><p className="mt-2 text-xs text-slate-500">Issuance generates the certificate PDF but sends no email.</p></Card> : null}
    <div className="space-y-3">{people.map((p) => {
      const complete = checks.every((key) => p[key] === true);
      return <Card key={p.id}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>{p.eligibility_status === "eligible" ? <label className="mb-2 flex items-center gap-2 text-sm"><input type="checkbox" disabled={!p.certificate_display_name} checked={selected.includes(p.id)} onChange={(e) => setSelected((current) => e.target.checked ? [...current, p.id] : current.filter((id) => id !== p.id))} /> Select for issuance</label> : null}<p className="font-medium">{p.full_name}</p><p className="text-sm text-slate-500">{p.email}</p>
            <div className="mt-3"><label htmlFor={`name-${p.id}`} className="block text-xs font-medium text-slate-600">Name printed on certificate</label><div className="mt-1 flex flex-wrap gap-2"><input id={`name-${p.id}`} value={nameDrafts[p.id] ?? ""} disabled={Boolean(p.certificate)} onChange={(e) => setNameDrafts((current) => ({ ...current, [p.id]: e.target.value }))} className="min-w-0 rounded border border-slate-300 px-2 py-1.5 text-sm disabled:bg-slate-50" /><button disabled={Boolean(p.certificate) || !(nameDrafts[p.id] ?? "").trim()} onClick={() => confirmName(p)} className="rounded border border-brand-royal px-3 py-1.5 text-sm text-brand-royal disabled:opacity-40">Confirm name</button></div><p className="mt-1 text-xs text-slate-500">{p.display_name_reviewed_at ? "Name reviewed" : "Review spelling and capitalisation before issuance."}</p></div>
            <div className="mt-2 flex flex-wrap gap-2">{checks.map((key, i) => <span key={key} className={`rounded px-2 py-1 text-xs ${p[key] === true ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>{labels[i]}: {p[key] === true ? "Yes" : p[key] === false ? "No" : "Unknown"}</span>)}</div>
            <p className="mt-2 text-xs text-slate-500">Status: {p.eligibility_status}{p.certificate ? ` · ${p.certificate.certificate_number} (${p.certificate.status})` : ""}</p>
          </div>
          <div className="flex flex-wrap gap-2"><button disabled={!complete || p.eligibility_status === "eligible"} onClick={() => review(p, "eligible")} className="rounded border border-emerald-300 px-3 py-1.5 text-sm text-emerald-800 disabled:opacity-40">Mark eligible</button><button onClick={() => review(p, "needs_review")} className="rounded border border-slate-300 px-3 py-1.5 text-sm">Needs review</button>{p.certificate?.status === "issued" && testApproved ? <button onClick={() => resendClaim(p)} className="rounded border border-brand-royal px-3 py-1.5 text-sm text-brand-royal">Resend claim link</button> : null}</div>
        </div>
      </Card>;
    })}</div>
  </div>;
}
