import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "wouter";
import {
  Archive,
  ArrowRight,
  BarChart3,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  Loader2,
  LockKeyhole,
  Search,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  decryptDocument,
  unlockVault,
  type PaperCatalog,
  type PaperDocument,
  type PaperKind,
} from "@/lib/pastPaperVault";
import dseData from "@/data/dseData.json";

type AnalysisPaper = "paper1" | "paper2" | "m2";
type ScoreRow = {
  q: string | number;
  full?: number;
  mean?: number;
  pct?: number;
  ans?: string;
  A?: number;
  B?: number;
  C?: number;
  D?: number;
};
const data = dseData as unknown as Record<
  AnalysisPaper,
  Record<string, ScoreRow[]>
>;
const kindNames: Record<PaperKind, [string, string]> = {
  paper1: ["卷一試題", "Paper 1"],
  paper2: ["卷二試題", "Paper 2"],
  paper: ["M2 試題", "M2 paper"],
  marking: ["評卷參考／題解", "Marking / solutions"],
  performance: ["考生表現", "Candidate performance"],
  topic: ["課題試題集", "Topic collection"],
};
function statusGroup(doc: PaperDocument) {
  return doc.status === "saved"
    ? "saved"
    : doc.status === "unavailable"
      ? "missing"
      : "view";
}
function documentLanguage(doc: PaperDocument) {
  return doc.sourceLanguage || doc.language;
}
function scores(paper: AnalysisPaper, year: string) {
  const rows = data[paper]?.[year] || [];
  // Retain leaf subparts only if a dataset also contains an aggregate question row.
  return rows
    .filter(
      row =>
        !rows.some(other => String(other.q).startsWith(String(row.q) + "("))
    )
    .map(row => {
      const rate =
        paper === "paper2" ? row[row.ans as "A" | "B" | "C" | "D"] : row.pct;
      return {
        ...row,
        rate: typeof rate === "number" && Number.isFinite(rate) ? rate : null,
      };
    });
}
function safeUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function PerformancePanel({
  year,
  subject,
  initialPaper,
}: {
  year: string;
  subject: string;
  initialPaper?: AnalysisPaper;
}) {
  const { lang } = useLanguage();
  const zh = lang === "zh";
  const [paper, setPaper] = useState<AnalysisPaper>(
    initialPaper || (subject === "m2" ? "m2" : "paper1")
  );
  const rows = scores(paper, year),
    valid = rows.filter(row => row.rate !== null);
  const average = valid.length
    ? valid.reduce((sum, row) => sum + row.rate!, 0) / valid.length
    : null;
  const metric =
    paper === "paper2"
      ? zh
        ? "MC 答對率"
        : "MC correct rate"
      : zh
        ? "得分率"
        : "Mean mark rate";
  return (
    <section className="rounded-xl bg-muted/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 className="font-semibold flex items-center gap-2">
          <BarChart3 className="size-4 text-primary" />
          {year} {zh ? "題目表現" : "Question performance"}
        </h3>
        {subject !== "m2" && (
          <div className="flex gap-1">
            {(["paper1", "paper2"] as const).map(p => (
              <Button
                key={p}
                size="sm"
                variant={paper === p ? "default" : "outline"}
                onClick={() => setPaper(p)}
              >
                {p === "paper1" ? "P1" : "P2"}
              </Button>
            ))}
          </div>
        )}
      </div>
      {!rows.length ? (
        <p className="text-sm text-muted-foreground">
          {zh
            ? "此資料未配對年度統計；練習卷、樣本卷及課題集不會錯配至 2012 年。"
            : "No matching annual statistics. Practice, sample and topic papers are not mapped to 2012."}
        </p>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            {metric} ·{" "}
            {zh
              ? "各题／小題等權平均"
              : "Unweighted question / subpart average"}
          </p>
          <p className="font-display font-bold text-3xl text-primary my-2">
            {average?.toFixed(1) ?? "—"}%
          </p>
          <p className="text-xs text-muted-foreground mb-3">
            {paper === "paper2"
              ? zh
                ? "使用正確答案選項的百分比；不是各選項的平均。"
                : "Uses the percentage selecting the correct option."
              : zh
                ? "每題得分率 = 平均分 ÷ 滿分；不是全題答對的比例。"
                : "Mean mark rate = mean marks / full marks; not the proportion fully correct."}
          </p>
          <div className="max-h-64 overflow-y-auto rounded-lg border border-border bg-background">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted">
                <tr>
                  <th className="p-2 text-left">{zh ? "題號" : "Q"}</th>
                  <th className="p-2 text-right">
                    {paper === "paper2"
                      ? zh
                        ? "答案"
                        : "Answer"
                      : zh
                        ? "平均／滿分"
                        : "Mean / full"}
                  </th>
                  <th className="p-2 text-right">{metric}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(row => (
                  <tr key={row.q} className="border-t border-border/50">
                    <td className="p-2 font-mono">{row.q}</td>
                    <td className="p-2 text-right font-mono text-muted-foreground">
                      {paper === "paper2"
                        ? row.ans
                        : `${row.mean ?? "—"} / ${row.full ?? "—"}`}
                    </td>
                    <td
                      className={`p-2 text-right font-mono ${row.rate !== null && row.rate < 40 ? "text-orange-700" : "text-primary"}`}
                    >
                      {row.rate?.toFixed(1) ?? "—"}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Link
            className="flex items-center gap-1 text-sm font-semibold text-primary mt-3"
            href={`/${paper}/${year}`}
          >
            {zh
              ? "完整圖表、答案及課題分析"
              : "Full charts, answers & topic analysis"}
            <ArrowRight className="size-4" />
          </Link>
          <p className="text-[11px] text-muted-foreground mt-2">
            {zh
              ? "統計來自網站現有資料，隨資料同步更新；低於 40% 的題目以橙色提示。"
              : "Uses the hub’s current synchronised data. Rates below 40% are highlighted."}
          </p>
        </>
      )}
    </section>
  );
}

export default function PastPapersPage() {
  const { lang } = useLanguage();
  const zh = lang === "zh";
  const text = (a: string, b: string) => (zh ? a : b);
  const [catalog, setCatalog] = useState<PaperCatalog | null>(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const [subject, setSubject] = useState("compulsory");
  const [fileLang, setFileLang] = useState("all");
  const [year, setYear] = useState("all");
  const [kind, setKind] = useState("all");
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    doc: PaperDocument;
    url: string;
  } | null>(null);
  const key = useRef<CryptoKey | null>(null);
  const generation = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const blobUrls = useRef(new Set<string>());
  const forget = () => {
    generation.current++;
    controller.current?.abort();
    key.current = null;
    blobUrls.current.forEach(url => URL.revokeObjectURL(url));
    blobUrls.current.clear();
  };
  useEffect(
    () => () => {
      forget();
    },
    []
  );
  const lock = () => {
    forget();
    setCatalog(null);
    setPreview(null);
    setPassword("");
    setError("");
    setBusy(null);
    setUnlocking(false);
  };
  const signIn = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setUnlocking(true);
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    const current = ++generation.current;
    try {
      const unlocked = await unlockVault(password, abort.signal);
      if (generation.current !== current) return;
      key.current = unlocked.key;
      setCatalog(unlocked.catalog);
      setPassword("");
    } catch (err) {
      if (generation.current !== current) return;
      const code = err instanceof Error ? err.message : "";
      setError(
        code === "wrong-password"
          ? text(
              "密碼不正確，請再試一次。",
              "Incorrect password. Please try again."
            )
          : text(
              "無法載入加密資料，請檢查網絡並重試。",
              "Cannot load encrypted materials. Check your connection and retry."
            )
      );
    } finally {
      if (generation.current === current) setUnlocking(false);
    }
  };
  const fileAction = async (
    doc: PaperDocument,
    mode: "preview" | "download"
  ) => {
    if (!key.current || busy) return;
    setBusy(doc.id);
    setError("");
    const current = generation.current;
    const abort = new AbortController();
    controller.current = abort;
    try {
      const blob = await decryptDocument(doc, key.current, abort.signal);
      if (generation.current !== current) return;
      const url = URL.createObjectURL(blob);
      blobUrls.current.add(url);
      if (mode === "preview") {
        if (preview) {
          URL.revokeObjectURL(preview.url);
          blobUrls.current.delete(preview.url);
        }
        setPreview({ doc, url });
      } else {
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download =
          doc.filename ||
          `${doc.year}-${doc.kind}-${documentLanguage(doc)}.pdf`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => {
          URL.revokeObjectURL(url);
          blobUrls.current.delete(url);
        }, 60000);
      }
    } catch (err) {
      if (
        generation.current === current &&
        !(err instanceof DOMException && err.name === "AbortError")
      )
        setError(
          text(
            "PDF 未能載入，請重試或使用原站連結。",
            "PDF could not be loaded. Retry or use the original source."
          )
        );
    } finally {
      if (generation.current === current) setBusy(null);
    }
  };
  const documents = catalog?.documents || [];
  const scoped = documents.filter(doc => doc.subject === subject);
  const filtered = useMemo(
    () =>
      documents.filter(
        doc =>
          doc.subject === subject &&
          (fileLang === "all" || documentLanguage(doc) === fileLang) &&
          (year === "all" || doc.year === year) &&
          (kind === "all" || doc.kind === kind) &&
          (status === "all" || statusGroup(doc) === status) &&
          `${doc.year} ${doc.label} ${doc.topic || ""} ${kindNames[doc.kind]?.join(" ")} ${doc.filename || ""} ${doc.provenance || ""}`
            .toLowerCase()
            .includes(search.trim().toLowerCase())
      ),
    [catalog, subject, fileLang, year, kind, status, search]
  );
  const years = Array.from(new Set(scoped.map(doc => doc.year))).sort(
    (a, b) =>
      (/^20\d\d$/.test(a) ? 0 : 1) - (/^20\d\d$/.test(b) ? 0 : 1) ||
      b.localeCompare(a)
  );
  const filteredYears = years.filter(y => filtered.some(doc => doc.year === y));
  const languageLabel = (doc: PaperDocument) =>
    documentLanguage(doc) === "zh"
      ? text("中文版", "Chinese")
      : documentLanguage(doc) === "en"
        ? text("英文版", "English")
        : text("共用來源・語言未核實", "Shared source · language unverified");
  const stateLabel = (doc: PaperDocument) =>
    statusGroup(doc) === "saved"
      ? text("已保存 PDF", "PDF saved")
      : statusGroup(doc) === "view"
        ? doc.originalDownload
          ? text("原站 PDF・未長期保存", "Source PDF · not retained")
          : text("只可原站閱讀", "Source reading only")
        : text("來源未提供／未能取得", "Not supplied / unavailable");
  const provenance = (doc: PaperDocument) =>
    doc.authorProduced
      ? doc.kind === "performance"
        ? text(
            "DSE Treasure 中文評價快照・非官方原版報告",
            "DSE Treasure Chinese commentary snapshot · not an official original report"
          )
        : text(
            "DSE Treasure 自編題解・非官方評卷參考",
            "DSE Treasure author-written solutions · not official marking"
          )
      : doc.provenance
        ? !zh && doc.provenanceEn
          ? doc.provenanceEn
          : doc.provenance
        : (doc.kind === "paper1" || doc.kind === "paper") &&
            doc.note?.includes("candidate exemplar")
          ? text(
              "來源標示為考生示例，可能已有作答",
              "Source-labelled candidate exemplar; may contain responses"
            )
          : text(
              "原始來源文件；請核對封面及內容",
              "Original source document; check its cover and contents"
            );

  if (!catalog)
    return (
      <div className="container py-12 md:py-20">
        <div className="grid lg:grid-cols-[1.15fr_0.85fr] gap-10 lg:gap-16 items-center">
          <div>
            <div className="inline-flex items-center gap-2 text-primary font-mono text-xs tracking-widest uppercase mb-5">
              <Archive className="size-4" />
              DSE MATHS LIBRARY
            </div>
            <h1 className="font-display font-bold text-4xl md:text-5xl tracking-tight leading-tight">
              {text("做試卷，對答案，", "Papers. Answers.")}
              <br />
              <span className="text-primary">
                {text("從表現找進步。", "Progress through data.")}
              </span>
            </h1>
            <p className="text-muted-foreground mt-5 text-base leading-relaxed max-w-xl">
              {text(
                "DSE 數學必修及 M2 的試卷資料庫。分開中英文文件，按年份整理試題、評卷參考及考生表現，並連接現有題目統計。",
                "A structured library for HKDSE Compulsory Mathematics and M2. Separate Chinese and English documents, yearly papers, marking references and candidate performance, connected to question statistics."
              )}
            </p>
            <div className="grid grid-cols-3 gap-3 mt-7 max-w-xl">
              {[
                [FileText, text("試題 PDF", "Paper PDFs")],
                [FolderOpen, text("評卷及題解", "Marking & solutions")],
                [BarChart3, text("題目表現", "Question data")],
              ].map(([Icon, label]) => {
                const I = Icon as typeof FileText;
                return (
                  <div
                    key={String(label)}
                    className="rounded-xl border border-border/60 bg-card p-3 md:p-4"
                  >
                    <I className="size-5 text-primary mb-2" />
                    <p className="text-xs md:text-sm font-medium">
                      {String(label)}
                    </p>
                  </div>
                );
              })}
            </div>
            <p className="text-sm text-muted-foreground mt-7 flex gap-2">
              <ShieldCheck className="size-4 shrink-0 text-primary mt-0.5" />
              {text(
                "只保護此資料庫；原有數據分析頁保持公開。",
                "Only this library is protected. Existing analysis pages stay public."
              )}
            </p>
            <Link
              href="/compulsory"
              className="inline-flex items-center gap-1 text-primary font-semibold text-sm mt-3"
            >
              {text("先瀏覽公開分析", "Explore public analysis")}
              <ArrowRight className="size-4" />
            </Link>
          </div>
          <form
            onSubmit={signIn}
            className="rounded-2xl border border-border/60 bg-card p-7 md:p-9 shadow-xl shadow-primary/5"
          >
            <div className="size-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-5">
              <LockKeyhole className="size-6" />
            </div>
            <h2 className="font-display font-semibold text-2xl">
              {text("進入 Past Paper 資料庫", "Unlock the paper library")}
            </h2>
            <p className="text-sm text-muted-foreground mt-2 mb-6">
              {text(
                "輸入資料庫密碼，解鎖文件目錄及 PDF 下載。",
                "Enter the library password to unlock the catalogue and PDF downloads."
              )}
            </p>
            <label htmlFor="vault-password" className="text-sm font-medium">
              {text("資料庫密碼", "Library password")}
            </label>
            <Input
              id="vault-password"
              type="password"
              autoComplete="off"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              className="mt-2 h-12"
              placeholder={text("輸入密碼", "Enter password")}
              disabled={unlocking}
            />
            {error && (
              <p role="alert" className="text-destructive text-sm mt-3">
                {error}
              </p>
            )}
            <Button
              type="submit"
              disabled={unlocking || !password}
              className="w-full mt-5 h-12"
            >
              {unlocking ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <LockKeyhole className="size-4" />
              )}
              {unlocking
                ? text("解鎖中…", "Unlocking…")
                : text("解鎖並瀏覽文件", "Unlock & browse")}
            </Button>
            <p className="text-xs text-muted-foreground leading-relaxed mt-5">
              {text(
                "文件以 AES-GCM 加密。密碼及金鑰不會保存；離開頁面即重新鎖定。共享密碼並非個人帳戶管理，已下載的 PDF 不會被收回。",
                "Files use AES-GCM encryption. Password and key are not saved; leaving this page locks the library. A shared password is not individual account management, and downloaded PDFs cannot be revoked."
              )}
            </p>
          </form>
        </div>
      </div>
    );

  return (
    <div className="container py-8 md:py-10">
      <header className="flex flex-wrap items-start justify-between gap-4 mb-7">
        <div>
          <p className="font-mono text-xs text-primary tracking-widest mb-2">
            DSE MATHS LIBRARY
          </p>
          <h1 className="font-display text-3xl md:text-4xl font-bold">
            Past Paper {text("資料庫", "Library")}
          </h1>
          <p className="text-sm text-muted-foreground mt-2">
            {text(
              "選試卷 → 下載 PDF → 核對題解 → 查看題目表現",
              "Choose a paper → download PDF → check solutions → explore performance"
            )}
          </p>
        </div>
        <Button variant="outline" onClick={lock}>
          <LockKeyhole className="size-4" />
          {text("鎖定／登出", "Lock / sign out")}
        </Button>
      </header>
      <div className="grid grid-cols-3 gap-3 mb-6">
        {[
          ["saved", text("已保存 PDF", "PDF saved")],
          ["view", text("原站閱讀／PDF 入口", "Source reading / PDF links")],
          [
            "missing",
            text("來源未提供／未能取得", "Not supplied / unavailable"),
          ],
        ].map(([s, label]) => (
          <button
            key={s}
            onClick={() => setStatus(status === s ? "all" : s)}
            aria-pressed={status === s}
            className={`text-left rounded-xl p-3 md:p-4 border transition-colors ${status === s ? "border-primary bg-primary/5" : "border-border/60 bg-card hover:bg-muted/40"}`}
          >
            <div className="font-display font-bold text-2xl text-primary">
              {scoped.filter(doc => statusGroup(doc) === s).length}
            </div>
            <p className="text-xs md:text-sm text-muted-foreground mt-1">
              {label}
            </p>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 mb-4">
        {[
          ["compulsory", text("必修部分 P1 / P2", "Compulsory P1 / P2")],
          ["m2", text("數學延伸 M2", "Module 2")],
        ].map(([s, label]) => (
          <Button
            key={s}
            variant={subject === s ? "default" : "outline"}
            onClick={() => {
              setSubject(s);
              setYear("all");
            }}
          >
            {label}
          </Button>
        ))}
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr] gap-3 mb-5">
        <div className="relative">
          <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
          <Input
            aria-label={text("搜尋文件", "Search documents")}
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={text(
              "搜尋年份、文件或課題…",
              "Search year, document or topic…"
            )}
            className="pl-9"
          />
        </div>
        <select
          aria-label={text("文件語言", "Document language")}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          value={fileLang}
          onChange={e => setFileLang(e.target.value)}
        >
          <option value="all">{text("文件語言：全部", "Language: all")}</option>
          <option value="zh">{text("中文版文件", "Chinese documents")}</option>
          <option value="en">{text("英文版文件", "English documents")}</option>
          <option value="shared">
            {text(
              "共用來源（語言未核實）",
              "Shared source (unverified language)"
            )}
          </option>
        </select>
        <select
          aria-label={text("年份", "Year")}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          value={year}
          onChange={e => setYear(e.target.value)}
        >
          <option value="all">
            {text("所有年份／課題集", "All years / topics")}
          </option>
          {years.map(y => (
            <option key={y} value={y}>
              {y === "TOPIC"
                ? text("課題試題集", "Topic collections")
                : y === "PP"
                  ? text("練習卷 PP", "Practice PP")
                  : y === "SP"
                    ? text("樣本卷 SP", "Sample SP")
                    : y}
            </option>
          ))}
        </select>
        <select
          aria-label={text("文件類型", "Document type")}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          value={kind}
          onChange={e => setKind(e.target.value)}
        >
          <option value="all">
            {text("所有文件類型", "All document types")}
          </option>
          {Object.entries(kindNames)
            .filter(([k]) =>
              subject === "m2" ? !["paper1", "paper2"].includes(k) : true
            )
            .map(([k, names]) => (
              <option key={k} value={k}>
                {k === "paper" && subject === "compulsory"
                  ? text("P1 / P2 合併試題", "P1 / P2 combined paper")
                  : names[zh ? 0 : 1]}
              </option>
            ))}
        </select>
      </div>
      <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground mb-5">
        <p>
          {text(
            "文件語言與介面語言獨立。中文評價不會當作英文版；共用來源另列，不宣稱為雙語版。",
            "Document language is independent of UI language. Chinese commentary is not listed as English; shared sources are not claimed to be bilingual."
          )}
        </p>
        <button
          className="text-primary font-medium"
          onClick={() => {
            setSearch("");
            setFileLang("all");
            setYear("all");
            setKind("all");
            setStatus("all");
          }}
        >
          {text("重設篩選", "Reset filters")}
        </button>
      </div>
      {error && (
        <p
          role="alert"
          className="rounded-lg bg-destructive/10 text-destructive p-3 mb-4 text-sm"
        >
          {error}
        </p>
      )}
      <p className="text-sm text-muted-foreground mb-4">
        {filtered.length} {text("項資料", "resources")} ·{" "}
        {text("收集日期", "Collected")} {catalog.collectedAt}
      </p>
      {!filtered.length && (
        <div className="rounded-xl border border-dashed p-10 text-center text-muted-foreground">
          <FolderOpen className="size-8 mx-auto mb-3" />
          {text(
            "沒有符合條件的文件。請重設篩選，或改選其他文件語言。",
            "No matching documents. Reset filters or choose another document language."
          )}
        </div>
      )}
      {filteredYears.map(y => (
        <section key={y} className="mb-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3 mb-4">
            <h2 className="font-display font-bold text-xl">
              {y === "TOPIC"
                ? text("按課題練習", "Topic practice")
                : y === "PP"
                  ? text("練習卷 PP", "Practice paper PP")
                  : y === "SP"
                    ? text("樣本卷 SP", "Sample paper SP")
                    : `${y} DSE`}
            </h2>
            {/^20\d\d$/.test(y) && (
              <div className="flex gap-3">
                {(subject === "m2" ? ["m2"] : ["paper1", "paper2"]).map(p => (
                  <Link
                    key={p}
                    href={`/${p}/${y}`}
                    className="text-xs font-semibold text-primary flex items-center gap-1"
                  >
                    <BarChart3 className="size-3.5" />
                    {p === "paper1" ? "P1" : p === "paper2" ? "P2" : "M2"}{" "}
                    {text("題目表現", "performance")}
                  </Link>
                ))}
              </div>
            )}
          </div>
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
            {filtered
              .filter(doc => doc.year === y)
              .map(doc => (
                <article
                  key={doc.id}
                  className="rounded-xl border border-border/60 bg-card p-4 flex flex-col hover:shadow-md hover:shadow-primary/5 transition-shadow"
                >
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <Badge variant="outline" className="text-[11px]">
                      {languageLabel(doc)}
                    </Badge>
                    <Badge
                      className={`text-[11px] border-0 ${statusGroup(doc) === "saved" ? "bg-emerald-50 text-emerald-800" : statusGroup(doc) === "view" ? "bg-amber-50 text-amber-800" : "bg-muted text-muted-foreground"}`}
                    >
                      {stateLabel(doc)}
                    </Badge>
                  </div>
                  <h3 className="font-semibold text-base flex gap-2 items-start">
                    <FileText className="size-4 text-primary shrink-0 mt-1" />
                    {doc.kind === "topic"
                      ? doc.topic || doc.label
                      : doc.kind === "paper" && doc.subject === "compulsory"
                        ? text("P1 / P2 合併試題", "P1 / P2 combined paper")
                        : kindNames[doc.kind][zh ? 0 : 1]}
                    {doc.extractedM2 && text("・M2 頁面節錄", " · M2 excerpt")}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                    {provenance(doc)}
                  </p>
                  {doc.sourceName && (
                    <p className="text-[11px] font-medium text-primary mt-2">
                      {doc.sourceName}
                    </p>
                  )}
                  {doc.kind === "topic" && doc.filename && (
                    <p className="text-[11px] text-muted-foreground mt-1 break-words">
                      {doc.filename}
                    </p>
                  )}
                  {doc.retentionNotice && (
                    <p className="text-[11px] text-amber-800 mt-2">
                      {doc.retentionNotice}
                    </p>
                  )}
                  <p className="text-[11px] text-muted-foreground mt-2">
                    {doc.status === "restricted"
                      ? doc.retentionNotice
                        ? text(
                            "原檔限制學生使用或分發，本站不提供學生 PDF 下載。",
                            "Source limits student access or distribution; no student PDF is hosted."
                          )
                        : text(
                            "原站禁止下載；未繞過限制。",
                            "Owner disables downloads; restrictions respected."
                          )
                      : doc.status === "external"
                        ? doc.originalDownload
                          ? text(
                              "使用原站 PDF 入口；未納入本站長期存檔。",
                              "Use the source PDF link; not archived here."
                            )
                          : text(
                              "第三方服務可能要求登入或下載授權。",
                              "Provider may require login or download authorisation."
                            )
                        : doc.status === "unavailable"
                          ? text(
                              "來源沒有可用檔案，或連結未能取得；請參閱原站。",
                              "No usable file supplied or link could not be retrieved; check the source."
                            )
                          : doc.bytes
                            ? `${(doc.bytes / 1048576).toFixed(1)} MB · PDF`
                            : ""}
                  </p>
                  <div className="flex flex-wrap gap-2 mt-auto pt-4">
                    {doc.status === "saved" && (
                      <>
                        <Button
                          size="sm"
                          disabled={Boolean(busy)}
                          onClick={() => fileAction(doc, "download")}
                        >
                          {busy === doc.id ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Download className="size-3.5" />
                          )}
                          {text("下載 PDF", "Download PDF")}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={Boolean(busy)}
                          onClick={() => fileAction(doc, "preview")}
                        >
                          {text("預覽＋表現", "Preview + data")}
                        </Button>
                      </>
                    )}
                    {safeUrl(
                      doc.status === "unavailable" ? doc.source : doc.url
                    ) && (
                      <a
                        href={safeUrl(
                          doc.status === "unavailable" ? doc.source : doc.url
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary py-2"
                      >
                        {doc.originalDownload
                          ? text("原站 PDF", "Source PDF")
                          : text("原站", "Source")}
                        <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>
                </article>
              ))}
          </div>
          {year !== "all" && /^20\d\d$/.test(y) && (
            <div className="mt-4">
              <PerformancePanel year={y} subject={subject} />
            </div>
          )}
        </section>
      ))}
      <div className="rounded-xl bg-muted/40 p-4 text-xs text-muted-foreground leading-relaxed">
        {text(
          "來源文件與題目統計分開保存。保存不代表文件是官方原版：考生示例、自編題解和中文評論已另外標示。版權屬原作者及考評局，請按原站條款及合法學習用途使用。",
          "Documents and performance statistics are stored separately. Saved does not mean official: exemplars, author-written solutions and Chinese commentary are labelled. Copyright remains with the original authors and HKEAA; follow source terms and lawful study use."
        )}
      </div>
      <Dialog
        open={Boolean(preview)}
        onOpenChange={open => {
          if (!open && preview) {
            URL.revokeObjectURL(preview.url);
            blobUrls.current.delete(preview.url);
            setPreview(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-[1200px] w-[calc(100%-2rem)] max-h-[90vh] overflow-y-auto">
          <DialogTitle>
            {preview?.doc.year} ·{" "}
            {preview &&
              (preview.doc.kind === "paper" &&
              preview.doc.subject === "compulsory"
                ? text("P1 / P2 合併試題", "P1 / P2 combined paper")
                : kindNames[preview.doc.kind][zh ? 0 : 1])}{" "}
            · {preview && languageLabel(preview.doc)}
            {preview?.doc.extractedM2 && text("・M2 頁面節錄", " · M2 excerpt")}
          </DialogTitle>
          {preview && (
            <div className="grid lg:grid-cols-[1.65fr_1fr] gap-4">
              <div>
                <div className="flex flex-wrap gap-2 mb-3">
                  <Button asChild size="sm">
                    <a
                      href={preview.url}
                      download={
                        preview.doc.filename ||
                        `${preview.doc.year}-${preview.doc.kind}.pdf`
                      }
                    >
                      <Download className="size-4" />
                      {text("下載此 PDF", "Download this PDF")}
                    </a>
                  </Button>
                  <a
                    href={preview.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-primary py-2"
                  >
                    {text("獨立開啟 PDF", "Open PDF separately")}
                  </a>
                </div>
                <iframe
                  title={text("試卷 PDF 預覽", "Paper PDF preview")}
                  src={preview.url}
                  className="w-full h-[55vh] lg:h-[65vh] rounded-lg border border-border"
                />
                <p className="text-xs text-muted-foreground mt-2">
                  {text(
                    "手機若未顯示預覽，請下載或獨立開啟 PDF。",
                    "If mobile preview is unavailable, download or open the PDF separately."
                  )}
                </p>
              </div>
              <div>
                <PerformancePanel
                  key={preview.doc.id}
                  year={preview.doc.year}
                  subject={preview.doc.subject}
                  initialPaper={
                    preview.doc.kind === "paper2"
                      ? "paper2"
                      : preview.doc.subject === "m2"
                        ? "m2"
                        : "paper1"
                  }
                />
                <p className="text-xs text-muted-foreground mt-3">
                  {provenance(preview.doc)}
                </p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
