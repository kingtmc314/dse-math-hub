import { useLanguage } from "@/contexts/LanguageContext";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { FileText, CheckSquare, Calculator, ArrowRight } from "lucide-react";
import { useDseData, type AnalysisPaper } from "@/contexts/DseDataContext";

const HERO_BG = "https://github.com/kingtmc314/dse-math-hub/releases/download/site-assets-2026-12-07/hero-bg.webp";
const STATS_IMG = "https://github.com/kingtmc314/dse-math-hub/releases/download/site-assets-2026-12-07/stats-illustration.webp";

const stagger = {
  animate: { transition: { staggerChildren: 0.06 } },
};

const fadeUp = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.4 } },
};

export default function Home() {
  const { t, lang } = useLanguage();
  const { data } = useDseData();
  const questionCount = (paper: AnalysisPaper) => Object.values(data[paper]).reduce((sum, rows) => sum + rows.length, 0);
  const yearCount = (paper: AnalysisPaper) => Object.keys(data[paper]).length;
  const totalQuestions = (["paper1", "paper2", "m2"] as const).reduce((sum, paper) => sum + questionCount(paper), 0);
  const coveredYears = new Set([...Object.keys(data.paper1), ...Object.keys(data.paper2), ...Object.keys(data.m2)]).size;

  const papers = [
    {
      path: "/paper1",
      title: t("paper1.title"),
      desc: t("paper1.desc"),
      icon: FileText,
      color: "from-sky-500 to-cyan-500",
      bgColor: "bg-sky-50",
      iconColor: "text-sky-600",
      stats: `${yearCount("paper1")} 年 · ${questionCount("paper1")} 題`,
      statsEn: `${yearCount("paper1")} Years · ${questionCount("paper1")} Questions`,
    },
    {
      path: "/paper2",
      title: t("paper2.title"),
      desc: t("paper2.desc"),
      icon: CheckSquare,
      color: "from-orange-500 to-amber-500",
      bgColor: "bg-orange-50",
      iconColor: "text-orange-600",
      stats: `${yearCount("paper2")} 年 · ${questionCount("paper2")} 題`,
      statsEn: `${yearCount("paper2")} Years · ${questionCount("paper2")} Questions`,
    },
    {
      path: "/m2",
      title: t("m2.title"),
      desc: t("m2.desc"),
      icon: Calculator,
      color: "from-violet-500 to-purple-500",
      bgColor: "bg-violet-50",
      iconColor: "text-violet-600",
      stats: `${yearCount("m2")} 年 · ${questionCount("m2")} 題`,
      statsEn: `${yearCount("m2")} Years · ${questionCount("m2")} Questions`,
    },
  ];

  return (
    <div>
      {/* Hero Section */}
      <section
        className="relative overflow-hidden py-20 md:py-28"
        style={{ backgroundImage: `url(${HERO_BG})`, backgroundSize: "cover", backgroundPosition: "center" }}
      >
        <div className="container relative z-10">
          <motion.div
            variants={stagger}
            initial="initial"
            animate="animate"
            className="max-w-2xl"
          >
            <motion.h1
              variants={fadeUp}
              className="font-display text-4xl md:text-5xl font-bold text-foreground leading-tight tracking-tight"
            >
              {t("hero.title")}
            </motion.h1>
            <motion.p
              variants={fadeUp}
              className="mt-4 text-lg md:text-xl text-primary font-display font-medium"
            >
              {t("hero.subtitle")}
            </motion.p>
            <motion.p
              variants={fadeUp}
              className="mt-3 text-base text-muted-foreground leading-relaxed max-w-xl"
            >
              {t("hero.description")}
            </motion.p>
            <motion.div variants={fadeUp} className="mt-8">
              <Link
                href="/paper1"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground font-medium text-sm shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 transition-all duration-200 active:scale-[0.97]"
              >
                {t("hero.start")}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </motion.div>
          </motion.div>
        </div>
        {/* Decorative illustration */}
        <div className="hidden lg:block absolute right-8 top-1/2 -translate-y-1/2 w-[380px] opacity-90">
          <img src={STATS_IMG} alt="" className="w-full h-auto" />
        </div>
      </section>

      {/* Paper Cards */}
      <section className="py-16 md:py-20">
        <div className="container">
          <motion.div
            variants={stagger}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true, margin: "-50px" }}
            className="grid md:grid-cols-3 gap-6"
          >
            {papers.map((paper) => (
              <motion.div key={paper.path} variants={fadeUp}>
                <Link href={paper.path}>
                  <div className="group relative rounded-2xl border border-border/60 bg-card p-6 hover:shadow-lg hover:shadow-primary/5 hover:-translate-y-1 transition-all duration-200">
                    <div className={`w-12 h-12 rounded-xl ${paper.bgColor} flex items-center justify-center mb-4`}>
                      <paper.icon className={`w-6 h-6 ${paper.iconColor}`} />
                    </div>
                    <h3 className="font-display font-semibold text-lg text-foreground mb-1.5">
                      {paper.title}
                    </h3>
                    <p className="text-sm text-muted-foreground leading-relaxed mb-4">
                      {paper.desc}
                    </p>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono text-muted-foreground/80">
                        {lang === "zh" ? paper.stats : paper.statsEn}
                      </span>
                      <ArrowRight className="w-4 h-4 text-primary opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all duration-200" />
                    </div>
                    {/* Gradient accent line */}
                    <div className={`absolute top-0 left-6 right-6 h-0.5 bg-gradient-to-r ${paper.color} rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-200`} />
                  </div>
                </Link>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Quick Stats */}
      <section className="container pb-12">
        <Link href="/past-papers" className="flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-primary/20 bg-primary/5 p-6 md:p-8 hover:bg-primary/10 transition-colors">
          <div className="flex gap-4 items-center">
            <div className="rounded-xl bg-card p-3 text-primary"><FileText className="size-7" /></div>
            <div><p className="font-display font-bold text-xl">Past Paper {lang === "zh" ? "試題庫" : "Library"}</p><p className="text-sm text-muted-foreground mt-1">{lang === "zh" ? "中英文試題 PDF、評卷參考及考生表現；登入後直接下載。" : "Chinese & English paper PDFs, marking references and performance. Sign in once to download."}</p></div>
          </div>
          <span className="flex items-center gap-2 text-primary font-semibold text-sm">{lang === "zh" ? "進入試題庫" : "Open the library"}<ArrowRight className="size-4" /></span>
        </Link>
      </section>
      <section className="py-12 bg-muted/30 border-y border-border/40">
        <div className="container">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            {[
              { value: String(coveredYears), label: { zh: "年份涵蓋", en: "Years Covered" } },
              { value: totalQuestions.toLocaleString("en-US"), label: { zh: "題目總數", en: "Total Questions" } },
              { value: "3", label: { zh: "考卷類型", en: "Paper Types" } },
              { value: "100%", label: { zh: "數據覆蓋率", en: "Data Coverage" } },
            ].map((stat) => (
              <div key={stat.value} className="py-3">
                <div className="font-display font-bold text-2xl md:text-3xl text-primary">{stat.value}</div>
                <div className="text-sm text-muted-foreground mt-1">{stat.label[lang]}</div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
