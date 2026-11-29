import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Clock, User, Calendar, ArrowLeft, CheckCircle2, FlaskConical, Lightbulb, BellOff, Target, BarChart3, CircleHelp, Facebook, ExternalLink } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ArticleCard } from '@/components/site/article-card';
import { ArticleToc } from '@/components/site/article-toc';
import { AuthenticatedContent } from '@/components/site/authenticated-content';
import { getArticleHeadings } from '@/lib/article-toc';
import HeroBanner from '@/components/medical/herobanner';
import {
  AlternativeFields,
  BenefitsChallenges,
  CompetitionInfographic,
  FinancialROI,
  FourStagesTimeline,
} from '@/components/medical';
import {
  BusinessImpactBlue,
  EngineeringFieldsBlue,
  HeroBannerBlue,
  RoadmapCareerBlue,
  RoadmapSkillsBlue,
  SalaryGrowthBlue,
} from '@/components/engineering';
import {
  CareerTabs,
  Hero,
  IkigaiDiagram,
  PersonalityFooter,
  PersonalitySection,
  SwotGrid,
  Tameed,
  Timeline,
} from '@/components/career-personality';
import {
  GeminiConfusion,
  GeminiDetailed,
  GeminiPressure,
} from '@/components/career-decisions';
import {
  FakeJobsOverseas,
  FakeSuccessHeroes,
  FinalMessage,
  FraudWarningSigns,
  FreelancingReality,
  GamblingTradingTrap,
  LectureTitleHero,
  NetworkMarketingTrap,
  OnlineEarningDreams,
  SafetyTips,
} from '@/components/lecture-2-scams';
import {
  ComputerScienceCareerInfographic,
  ComputerScienceITBanner,
} from '@/components/computer-science';
import {
  BusinessMyths,
  LearningPath,
  LowCapitalStart,
  PracticalStartSteps,
  RealisticBalance,
  SmallRisk,
  TrustCompass,
} from '@/components/entrepreneurship';
import {
  BusinessCaseHeroBanner,
  BusinessCaseVsPlan,
  CommonMistakes,
  CustomerMarketEdge,
  FinancialSnapshot,
  NineStepsTimeline,
  OnePageTemplate,
  RisksMitigation,
  ThirtyDayPlan,
  UniversalExample,
} from '@/components/business-case';
import {
  FraudAlert,
  FundingSourcesComparison,
  PitchingChecklist,
  TheFundingLadder,
} from '@/components/startup-finance';
import {
  AdviceCost,
  CareerFieldExplorer,
  CareerPathExplorer,
  CareerRouteComparison,
  ScopeDecision,
  ShamaArticleHeroBanner,
} from '@/components/career-after-matric';
import {
  SalesClosing,
  SalesFastGrowth,
  SalesHero,
  SalesOpenDoor,
  SalesShameReasons,
} from '@/components/sales-function';
import { getArticleById, getArticles } from '@/lib/content-api';
import { getIsoPublishedDate } from '@/lib/publish-date';
import CvVisualQuote from '@/components/cv-mistakes/CvVisualQuote';
import LizRyanQuote from '@/components/cv-mistakes/LizRyanQuote';
import Mistake5Infographic from '@/components/cv-mistakes/Mistake5Infographic';
import OnlineClothingBusinessArticle from '@/components/site/online-clothing-business-article';
import { articleSections as onlineClothingBusinessSections } from '@/components/site/online-clothing-business-artefacts/articleContent';
import UniversityFieldMatrix from '@/components/site/top-universities-artefacts/UniversityFieldMatrix';
import CampusPersonalityTiles from '@/components/site/top-universities-artefacts/CampusPersonalityTiles';
import UniversityStrengthDashboard from '@/components/site/top-universities-artefacts/strength-dashboard/UniversityStrengthDashboard';
import IndustrySectorGrid from '@/components/site/top-universities-artefacts/IndustrySectorGrid';
import AdmissionsTimelineInfographic from '@/components/site/top-universities-artefacts/AdmissionsTimelineInfographic';
import UniversityClassSizeSpectrum from '@/components/site/top-universities-artefacts/class-size-spectrum/UniversityClassSizeSpectrum';
import {
  AdmissionTimeline2027,
  FeesAdmissionsComparison,
  QsPerformanceExplorer2027,
  SubjectRankingExplorer2026,
  UniversityCardWall,
  UniversityDecisionTool,
} from '@/components/site/top-universities-artefacts/qs-2027-v2/components';

const siteUrl = 'https://shama.pk';
const protectedArticleIds = new Set(['m3-l2-notes']);

type ArticleCourseCta = {
  courseSlug: string;
  heading: string;
  subtitle: string;
};

const defaultArticleCourseCta: ArticleCourseCta = {
  courseSlug: 'youth-career-guidance',
  heading: 'اپنے کیریئر کے اگلے قدم کے لیے تیار ہیں؟',
  subtitle: 'نوجوانوں کے لیے مکمل کیریئر رہنمائی کورس اردو میں دیکھیں۔',
};

const articleCourseCta: Record<string, ArticleCourseCta> = {
  'excel-files-to-useful-dashboards': {
    courseSlug: 'excel-dashboard-course',
    heading: 'اپنے فنانس ڈیش بورڈ کے اگلے قدم کے لیے تیار ہیں؟',
    subtitle: 'ایکسل میں فنانس ڈیش بورڈ بنانے کا مکمل کورس اردو میں دیکھیں۔',
  },
  'free-website-without-it-experience': {
    courseSlug: 'web-development-learn-and-earn',
    heading: 'اپنی ویب سائٹ بنانے کے اگلے قدم کے لیے تیار ہیں؟',
    subtitle: 'اپنی پہلی ویب سائٹ بنانے اور کمانا شروع کرنے کا مکمل کورس اردو میں دیکھیں۔',
  },
};

function getArticleCourseCta(articleId: string): ArticleCourseCta {
  return articleCourseCta[articleId] ?? defaultArticleCourseCta;
}

function getAbsoluteUrl(url: string) {
  return url.startsWith('http') ? url : `${siteUrl}${url.startsWith('/') ? url : `/${url}`}`;
}

const articleSeo: Record<string, { englishTitle: string; englishDescription: string }> = {
  'systems-limited-50-year-journey': {
    englishTitle: 'Systems Limited: A 50-Year Technology Journey from Pakistan',
    englishDescription: 'An Urdu account of how Pakistan’s first software company adapted across five decades, expanded globally and built lessons for young professionals.',
  },
  'excel-files-to-useful-dashboards': {
    englishTitle: 'How to Turn Ordinary Excel Files into Useful Dashboards',
    englishDescription: 'A practical Urdu guide to transforming finance, sales, operations, procurement and HR Excel reports into decision-ready dashboards.',
  },
  'fix-ai-generated-poster-text': {
    englishTitle: 'How to Fix Text in AI-Generated Posters',
    englishDescription: 'A practical Urdu guide to correcting text errors in AI-generated posters with ChatGPT and Microsoft PowerPoint.',
  },
  'top-10-pakistani-universities': {
    englishTitle: 'Top 10 Universities of Pakistan — QS Rankings 2027',
    englishDescription: 'A practical Urdu ranking of Pakistan top universities from QS World University Rankings 2027, with standout fields, fees, admission timelines and a personal fit tool.',
  },
  'online-clothing-business-journey': {
    englishTitle: 'Online Clothing Business in Pakistan',
    englishDescription: 'A practical Urdu guide to starting an online clothing business in Pakistan without keeping stock.',
  },
  'five-important-cv-mistakes': {
    englishTitle: '5 Common CV Mistakes',
    englishDescription: 'Practical Urdu career guidance for writing a clearer, stronger CV and improving your job search in Pakistan.',
  },
  'software-house-accounting-issues': {
    englishTitle: 'Software House Accounting Problems',
    englishDescription: 'An Urdu finance and business guide to finding billing, collections, KPI and profit problems in Pakistani software houses.',
  },
  'free-website-without-it-experience': {
    englishTitle: 'Build a Website Without IT Experience',
    englishDescription: 'A practical Urdu guide to building and launching your first website without coding experience or upfront cost.',
  },
  'career-decision-after-matric': {
    englishTitle: 'What to Do After Matric in Pakistan',
    englishDescription: 'An Urdu career decision guide for Pakistani students comparing education, skills, work and future options after matric.',
  },
};

// Note: generateStaticParams/dynamicParams intentionally live on the canonical
// app/article/[id]/page.tsx route, not here. This plural path is always intercepted
// and 308-redirected by middleware before Next's router resolves it (see
// middleware.ts), so statically enumerating it too would just double build output
// for pages that can never actually be served.

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const article = await getArticleById((await params).id);

  if (!article) {
    return {
      title: 'مضمون نہیں ملا',
      robots: { index: false, follow: false },
    };
  }

  const canonicalUrl = `${siteUrl}/article/${article.id}`;
  const imageUrl = article.coverImage ? getAbsoluteUrl(article.coverImage) : undefined;
  const publishedTime = getIsoPublishedDate(article.publishedAt);
  const seo = articleSeo[article.id];
  const metadataTitle = seo ? `${seo.englishTitle} | ${article.title}` : article.title;
  const metadataDescription = seo
    ? `${article.excerpt} ${seo.englishDescription}`
    : article.excerpt;

  return {
    title: metadataTitle,
    description: metadataDescription,
    alternates: {
      canonical: canonicalUrl,
    },
    ...(article.noIndex ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      type: 'article',
      locale: 'ur_PK',
      url: canonicalUrl,
      siteName: 'شمع.pk',
      title: metadataTitle,
      description: metadataDescription,
      publishedTime,
      authors: [article.author],
      section: article.category,
      ...(imageUrl ? { images: [{ url: imageUrl, alt: article.title }] } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: metadataTitle,
      description: metadataDescription,
      ...(imageUrl ? { images: [imageUrl] } : {}),
    },
  };
}

const articleComponents = {
  CompetitionInfographic,
  FourStagesTimeline,
  BenefitsChallenges,
  FinancialROI,
  AlternativeFields,
  HeroBannerBlue,
  EngineeringFieldsBlue,
  SalaryGrowthBlue,
  RoadmapCareerBlue,
  RoadmapSkillsBlue,
  BusinessImpactBlue,
  Hero,
  Tameed,
  CareerTabs,
  PersonalitySection,
  IkigaiDiagram,
  SwotGrid,
  timeline: Timeline,
  Footer: PersonalityFooter,
  GeminiConfusion,
  GeminiPressure,
  GeminiDetailed,
  LectureTitleHero,
  OnlineEarningDreams,
  FraudWarningSigns,
  FakeJobsOverseas,
  NetworkMarketingTrap,
  GamblingTradingTrap,
  FakeSuccessHeroes,
  FreelancingReality,
  SafetyTips,
  FinalMessage,
  ComputerScienceITBanner,
  ComputerScienceCareerInfographic,
  BusinessMyths,
  LearningPath,
  LowCapitalStart,
  PracticalStartSteps,
  RealisticBalance,
  SmallRisk,
  TrustCompass,
  BusinessCaseHeroBanner,
  BusinessCaseVsPlan,
  NineStepsTimeline,
  CustomerMarketEdge,
  FinancialSnapshot,
  RisksMitigation,
  ThirtyDayPlan,
  CommonMistakes,
  OnePageTemplate,
  UniversalExample,
  TheFundingLadder,
  FraudAlert,
  FundingSourcesComparison,
  PitchingChecklist,
  ShamaArticleHeroBanner,
  ScopeDecision,
  AdviceCost,
  CareerFieldExplorer,
  CareerPathExplorer,
  CareerRouteComparison,
  SalesHero,
  SalesShameReasons,
  SalesOpenDoor,
  SalesFastGrowth,
  SalesClosing,
  CvVisualQuote,
  LizRyanQuote,
  Mistake5Infographic,
  OnlineClothingBusinessArticle,
  UniversityFieldMatrix,
  CampusPersonalityTiles,
  UniversityStrengthDashboard,
  IndustrySectorGrid,
  AdmissionsTimelineInfographic,
  UniversityClassSizeSpectrum,
  QsPerformanceExplorer2027,
  SubjectRankingExplorer2026,
  FeesAdmissionsComparison,
  AdmissionTimeline2027,
  UniversityCardWall,
  UniversityDecisionTool,
};

export default async function ArticleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [article, allArticles] = await Promise.all([
    getArticleById((await params).id),
    getArticles(),
  ]);

  if (!article) {
    notFound();
  }

  const related = allArticles
    .filter((a) => a.id !== article.id && a.category === article.category)
    .slice(0, 3);

  const courseCta = getArticleCourseCta(article.id);

  const canonicalUrl = `${siteUrl}/article/${article.id}`;
  const publishedDate = getIsoPublishedDate(article.publishedAt);
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: article.title,
    description: article.excerpt,
    ...(article.coverImage ? { image: [getAbsoluteUrl(article.coverImage)] } : {}),
    ...(publishedDate ? { datePublished: publishedDate } : {}),
    author: {
      '@type': article.author === 'شمع.pk' ? 'Organization' : 'Person',
      name: article.author,
      url: article.author === 'شمع.pk' ? siteUrl : `${siteUrl}/about`,
    },
    publisher: {
      '@type': 'Organization',
      name: 'شمع.pk',
      url: siteUrl,
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonicalUrl,
    },
    articleSection: article.category,
    inLanguage: 'ur-PK',
  };

  const { headingIdByIndex, items: headingItems } = getArticleHeadings(article.content);

  const finalHeadingItems = article.id === 'online-clothing-business-journey'
    ? onlineClothingBusinessSections.map((section) => ({
      id: section.id,
      label: section.title,
      numberLabel: String(section.number).padStart(2, '0'),
    }))
    : article.id === 'five-important-cv-mistakes'
      ? headingItems.map((item, index) => ({
        ...item,
        numberLabel: index > 0 ? String(index).padStart(2, '0') : undefined,
      }))
      : headingItems;

  const content = (
    <div className="flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }}
      />
      {/* Persistent Facebook badge — desktop only, pinned to the open top-left space */}
      <a
        href="https://www.facebook.com/shamadotpk"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="فیس بک پر شمع.pk کو فالو کریں"
        title="فیس بک پر فالو کریں"
        className="fixed left-6 top-24 z-40 hidden h-11 w-11 items-center justify-center rounded-full bg-[#1877F2] text-white shadow-lg transition-colors hover:bg-[#166FE5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1877F2] focus-visible:ring-offset-2 xl:flex"
      >
        <Facebook className="h-5 w-5" aria-hidden="true" />
      </a>
      {/* Hero */}
      <section className="bg-gradient-to-b from-primary/5 to-background py-12">
        <div className="container mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <Link href="/articles">
            <Button variant="ghost" className="mb-6 text-lg">
              <ArrowLeft className="mr-2 h-4 w-4" />
              واپس مضامین پر
            </Button>
          </Link>
          <Badge className="mb-4 bg-primary/10 text-primary hover:bg-primary/10">
            {article.category}
          </Badge>
          <h1 className="mb-6 text-3xl font-bold font-nastaliq leading-[1.6] text-primary md:text-4xl lg:text-5xl">
            {article.title}
          </h1>
          <div className="flex flex-wrap items-center gap-6 text-base text-black/80">
            <span className="flex items-center gap-1">
              <User className="h-4 w-4" />
              {article.author}
            </span>
            <span className="flex items-center gap-1">
              <Calendar className="h-4 w-4" />
              {article.publishedAt}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              {article.readingTime}
            </span>
            <a
              href="https://www.facebook.com/shamadotpk"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="فیس بک پر شمع.pk کو فالو کریں"
              className="inline-flex h-9 items-center gap-2 rounded-md bg-[#1877F2] px-3 text-sm font-medium text-white transition-colors hover:bg-[#166FE5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1877F2] focus-visible:ring-offset-2 xl:hidden"
            >
              <Facebook className="h-4 w-4" aria-hidden="true" />
              <span>فیس بک پر فالو کریں</span>
            </a>
          </div>
        </div>
      </section>

      {/* Cover Image */}
      <section className="container mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 -mt-4">
        {article.id === 'm2-l2-notes' ? (
          <HeroBanner />
        ) : article.coverImage ? (
          <div className="overflow-hidden rounded-2xl border bg-slate-50 shadow-lg">
            {article.coverImageWidth && article.coverImageHeight ? (
              <Image
                src={article.coverImage}
                alt={article.title}
                width={article.coverImageWidth}
                height={article.coverImageHeight}
                sizes="(min-width: 1024px) 832px, 100vw"
                className="h-auto w-full"
                priority
              />
            ) : (
              <img
                src={article.coverImage}
                alt={article.title}
                className="h-auto w-full"
                loading="eager"
              />
            )}
          </div>
        ) : null}
      </section>

      {/* Article Body */}
      <section className="bg-slate-100 py-16">
        <div className="container mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="relative mx-auto max-w-4xl rounded-3xl border border-slate-200 bg-white px-5 py-10 shadow-[0_24px_70px_-45px_rgba(15,23,42,0.55)] sm:px-9 lg:px-12">
            <ArticleToc
              items={finalHeadingItems}
            />
            <div>
              <article className="space-y-10">
            {article.content.map((section, idx) => {
              if (section.type === 'heading') {
                const headingId = headingIdByIndex.get(idx);
                return (
                  <h2
                    key={idx}
                    id={headingId}
                    className="mt-12 mb-5 scroll-mt-28 text-3xl font-bold font-nastaliq leading-[1.7] text-primary md:text-4xl"
                  >
                    {section.text}
                  </h2>
                );
              }
              if (section.type === 'component' && section.componentKey) {
                const Component = articleComponents[section.componentKey as keyof typeof articleComponents];
                return Component ? (
                  <div key={idx} className="-mx-5 sm:-mx-9 lg:-mx-12">
                    <Component />
                  </div>
                ) : null;
              }
              if (section.type === 'subheading') {
                return (
                  <h3
                    key={idx}
                    className="mt-10 mb-4 text-2xl font-bold font-nastaliq leading-[1.7] text-accent md:text-3xl"
                  >
                    {section.text}
                  </h3>
                );
              }
              if (section.type === 'paragraph') {
                return (
                  <p
                    key={idx}
                    className="text-right text-2xl leading-[2.15] text-black"
                  >
                    {section.href ? (
                      <a
                        href={section.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex flex-wrap items-center gap-1.5 text-primary underline decoration-primary/40 underline-offset-4 transition-colors hover:text-accent hover:decoration-accent"
                      >
                        {section.text}
                        <ExternalLink className="h-5 w-5 shrink-0" aria-hidden="true" />
                      </a>
                    ) : (
                      section.text
                    )}
                  </p>
                );
              }
              if (section.type === 'list') {
                return (
                  <ul
                    key={idx}
                    dir="rtl"
                    className="my-8 list-disc space-y-4 pr-10 text-right text-2xl leading-[2.15] text-black marker:text-black"
                  >
                    {(section.items ?? []).map((item) => (
                      <li key={item} className="pr-2">
                        {item}
                      </li>
                    ))}
                  </ul>
                );
              }
              if (section.type === 'quote') {
                return (
                  <blockquote
                    key={idx}
                    className="border-r-4 border-primary pr-8 py-6 my-10 bg-primary/5 rounded-l-2xl shadow-sm"
                  >
                    <p className="text-2xl text-primary font-nastaliq leading-[2]">
                      {section.text}
                    </p>
                  </blockquote>
                );
              }
              if (section.type === 'callout') {
                const tone = section.tone ?? 'highlight';
                const Icon = tone === 'research' ? FlaskConical : Lightbulb;
                if (section.title?.includes('Card 01')) {
                  return (
                    <div key={idx} className="overflow-hidden rounded-[20px] border border-[#2E7D4A]/20 bg-[#0A1F33] shadow-[0_8px_40px_rgba(10,31,51,0.12)]">
                      <div className="px-5 md:px-10 pt-7 pb-6 text-right">
                        <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-[#E8F5E9] px-4 py-1 font-sans text-[11px] tracking-[0.2em] text-[#2E7D4A]">
                          CARD 01 / DARK NAVY
                        </div>
                        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#4CAF7A]/30 bg-[#E8F5E9] px-4 py-1 text-[#2E7D4A] shadow-[0_8px_18px_rgba(76,175,122,0.15)]">
                          <span className="h-2 w-2 rounded-full bg-[#4CAF7A]" />
                          <span className="font-sans text-[11px] font-semibold tracking-[0.18em]">شمع.pk</span>
                        </div>
                        {section.title ? (
                          <h3 className="jameel text-[28px] leading-[1.45] text-white md:text-[38px]">
                            {section.title.replace('Card 01 — ', '')}
                          </h3>
                        ) : null}
                        {section.text ? (
                          <p className="mt-3 jameel text-[20px] leading-[2.05] text-[#F3FFF8] drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)] md:text-[22px]">
                            {section.text}
                          </p>
                        ) : null}
                      </div>
                      <div className="px-5 md:px-10 pb-6">
                        <div className="h-px w-full bg-gradient-to-r from-transparent via-[#4CAF7A]/50 to-transparent" />
                        <div className="mt-4 flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full bg-[#4CAF7A]" />
                          <span className="h-2 w-2 rounded-full bg-[#4CAF7A]/60" />
                          <span className="h-2 w-2 rounded-full bg-[#4CAF7A]/30" />
                          <span className="mr-auto inline-flex items-center rounded-full bg-[#E8F5E9] px-3 py-1 font-sans text-[10px] font-semibold tracking-[0.18em] text-[#2E7D4A]">شمع.pk</span>
                        </div>
                      </div>
                    </div>
                  );
                }

                if (section.title?.includes('Card 02')) {
                  return (
                    <div key={idx} className="overflow-hidden rounded-[20px] border-[1.5px] border-[#2E7D4A]/20 bg-white shadow-[0_8px_40px_rgba(10,31,51,0.06)]">
                      <div className="flex items-center justify-between gap-3 flex-wrap px-5 md:px-10 pt-7 pb-5">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0A1F33] text-white">
                            <Target className="h-5 w-5" />
                          </div>
                          {section.title ? (
                            <h3 className="jameel text-[26px] leading-none text-[#0A1F33] md:text-[36px]">
                              {section.title.replace('Card 02 — ', '')}
                            </h3>
                          ) : null}
                        </div>
                        <div className="inline-flex items-center gap-2 rounded-full border border-[#2E7D4A]/20 bg-[#E8F5E9] px-4 py-1 font-sans text-[11px] tracking-[0.2em] text-[#2E7D4A]">
                          CARD 02 / DUAL PATH
                        </div>
                      </div>
                      {section.text ? (
                        <div className="px-5 md:px-10 pb-4 text-right">
                          <p className="jameel text-[20px] leading-[2] text-[#0A1F33] md:text-[22px]">
                            {section.text}
                          </p>
                        </div>
                      ) : null}
                      <div className="px-5 md:px-10 pb-6">
                        <div className="rounded-[14px] border border-[#F0E3AA] bg-[#FFFEF7] px-4 py-4">
                          <div className="flex items-start gap-3">
                            <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFF3B0] text-[#8A6D00]">
                              <BarChart3 className="h-4 w-4" />
                            </div>
                            <p className="jameel text-[19px] leading-[1.95] text-[#0A1F33] md:text-[21px]">
                              {section.subtitle ?? 'اہم سوال: یہ رسائی نوجوان کو علم و روزگار کی طرف لے جا رہی ہے یا وقت گزاری کی طرف؟'}
                            </p>
                          </div>
                        </div>
                        <div className="mt-6 flex items-center justify-between gap-2 flex-wrap">
                          <span className="inline-flex items-center rounded-full bg-[#0A1F33] px-3 py-1 font-sans text-[10px] tracking-[0.18em] text-white">شمع.pk</span>
                          <span className="font-sans text-[10px] text-[#0A1F33]/20">ذرائع: PTA, DataReportal 2025</span>
                        </div>
                      </div>
                    </div>
                  );
                }

                const toneClasses = tone === 'research'
                  ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900'
                  : tone === 'tip'
                    ? 'border-orange-200 bg-orange-50/80 text-orange-900'
                    : 'border-primary/20 bg-primary/5 text-foreground';
                return (
                  <div key={idx} className={`rounded-3xl border px-8 py-7 shadow-sm ${toneClasses}`}>
                    <div className="mb-4 flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/80">
                        <Icon className="h-6 w-6" />
                      </div>
                      {section.title ? (
                        <h3 className="text-2xl font-nastaliq leading-relaxed text-black">{section.title}</h3>
                      ) : null}
                    </div>
                    {section.text ? <p className="text-2xl leading-[2.05] text-black">{section.text}</p> : null}
                  </div>
                );
              }
              if (section.type === 'checklist') {
                return (
                  <div key={idx} className="overflow-hidden rounded-[20px] border border-[#0A1F33]/10 bg-[#FFFEF7] shadow-[0_8px_40px_rgba(10,31,51,0.05)]">
                    <div className="border-b border-[#0A1F33]/5 bg-white px-5 py-6 md:px-10 md:py-8">
                      <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#E8F5E9] px-4 py-1 font-sans text-[11px] tracking-[0.2em] text-[#2E7D4A]">
                        CHECKLIST
                      </div>
                      <div className="flex items-start gap-4">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[12px] bg-[#0A1F33] text-white">
                          <CircleHelp className="h-6 w-6" />
                        </div>
                        <div className="min-w-0 flex-1 text-right">
                          {section.title ? (
                            <h3 className="jameel text-[26px] font-bold leading-[1.35] text-[#0A1F33] md:text-[36px]">
                              {section.title}
                            </h3>
                          ) : null}
                          {section.text ? (
                            <p className="mt-2 jameel text-[18px] leading-[1.95] text-[#5C6B7A] md:text-[20px]">
                              {section.text}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-0 px-4 py-5 md:px-8 md:py-6">
                      {(section.items ?? []).map((item, itemIdx) => {
                        const icons = [Clock, BellOff, Target, BarChart3, CircleHelp];
                        const StepIcon = icons[itemIdx % icons.length];
                        const backgrounds = ['#FFFEF7', '#F6FBF7'];
                        const borderColors = ['rgba(240,224,173,0.95)', 'rgba(197,231,211,0.95)'];
                        return (
                          <div
                            key={itemIdx}
                            className="relative mb-4 overflow-hidden rounded-[14px] px-4 py-4 md:px-5 md:py-5"
                            style={{ backgroundColor: backgrounds[itemIdx % backgrounds.length], border: `1px solid ${borderColors[itemIdx % borderColors.length]}` }}
                          >
                            <div className="flex items-start gap-3 md:gap-4">
                              <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#0A1F33]/10 bg-white text-[#2E7D4A]">
                                <StepIcon className="h-4 w-4" />
                              </div>
                              <div className="min-w-0 flex-1 text-right">
                                <p className="jameel text-[19px] leading-[2.05] text-[#0A1F33] md:text-[22px]">
                                  {item}
                                </p>
                              </div>
                              <div className="flex shrink-0 h-10 w-10 items-center justify-center rounded-full bg-[#2E7D4A] font-sans text-[18px] font-bold text-white shadow-[0_10px_22px_rgba(46,125,74,0.25)]">
                                {itemIdx + 1}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="px-4 md:px-10 py-5 bg-[#FFFEF7] border-t border-[#2E7D4A]/10 flex items-start md:items-center gap-3 flex-wrap">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#2E7D4A] text-white">
                        <CheckCircle2 className="h-5 w-5" />
                      </div>
                      <p className="jameel flex-1 min-w-0 rounded-[12px] border border-[#2E7D4A]/10 bg-[#E8F5E9] px-4 py-2 text-[17px] leading-[1.85] text-[#0A1F33] md:text-[19px]">
                        {section.footer ?? 'فرق نیت، وقت کی حد اور مقصد کے واضح ہونے سے پیدا ہوتا ہے۔'}
                      </p>
                      <span className="mr-auto hidden rounded-full bg-[#0A1F33] px-3 py-1 font-sans text-[10px] tracking-[0.18em] text-white md:block">شمع.pk</span>
                    </div>
                  </div>
                );
              }
              if (section.type === 'image') {
                const caption = section.title ?? section.alt;
                return (
                  <div
                    key={idx}
                    className="my-10 overflow-hidden rounded-3xl border bg-card shadow-lg"
                  >
                    <div className="bg-slate-50">
                      {section.width && section.height ? (
                        <Image
                          src={section.src ?? ''}
                          alt={section.alt ?? ''}
                          width={section.width}
                          height={section.height}
                          sizes="(min-width: 1024px) 800px, 100vw"
                          className="h-auto w-full"
                        />
                      ) : (
                        <img
                          src={section.src ?? ''}
                          alt={section.alt ?? ''}
                          className="h-auto w-full"
                          loading="lazy"
                        />
                      )}
                    </div>
                    {caption ? (
                      <div className="border-t bg-white px-6 py-4">
                        <p className="text-xl leading-relaxed text-black/85">{caption}</p>
                      </div>
                    ) : null}
                  </div>
                );
              }
              if (section.type === 'table') {
                return (
                  <div key={idx} dir="rtl" className="my-10 overflow-x-auto rounded-2xl border border-slate-200 shadow-sm">
                    <table dir="rtl" className="min-w-[640px] w-full border-collapse bg-white text-right">
                      {section.headers?.length ? (
                        <thead className="bg-[#2F5496] text-white">
                          <tr>
                            {section.headers.map((header, headerIndex) => (
                              <th key={headerIndex} className="border-b border-white/20 px-5 py-4 text-xl font-nastaliq leading-relaxed">
                                {header}
                              </th>
                            ))}
                          </tr>
                        </thead>
                      ) : null}
                      <tbody>
                        {(section.rows ?? []).map((row, rowIndex) => (
                          <tr key={rowIndex} className="even:bg-slate-50">
                            {row.map((cell, cellIndex) => (
                              <td key={cellIndex} className="border-b border-slate-200 px-5 py-4 text-xl leading-[1.8] text-black">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              }
              if (section.type === 'component' && section.componentKey) {
                const Component = articleComponents[section.componentKey];

                if (!Component) {
                  return null;
                }

                return (
                  <div key={idx} className="my-10 flex justify-center">
                    <Component />
                  </div>
                );
              }
              return null;
              })}
          </article>

              {/* Author box */}
              <div className="mt-16 rounded-3xl border bg-secondary/30 p-8 flex items-center gap-5">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <User className="h-7 w-7" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-2xl text-black">{article.author}</p>
                  <p className="text-xl text-black/70">
                    بانی شمع.pk
                  </p>
                </div>
              </div>

              <div className="mt-8 rounded-3xl border border-primary/15 bg-primary/5 p-6 text-center sm:p-8">
                <h2 className="text-2xl font-nastaliq leading-relaxed text-foreground sm:text-3xl">
                  {courseCta.heading}
                </h2>
                <p className="mt-2 text-lg leading-relaxed text-muted-foreground">
                  {courseCta.subtitle}
                </p>
                <Button asChild size="lg" className="mt-6 text-lg">
                  <Link href={`/course/${courseCta.courseSlug}`}>
                    کورس دیکھیں
                    <ArrowLeft className="mr-2 h-5 w-5" />
                  </Link>
                </Button>
              </div>

            </div>
          </div>
        </div>
      </section>

      {/* Related Articles */}
      {related.length > 0 && (
        <section className="py-16 bg-secondary/30">
          <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-2xl md:text-3xl font-nastaliq text-foreground mb-8">
              متعلقہ مضامین
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {related.map((a) => (
                <ArticleCard key={a.id} article={a} />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );

  if (protectedArticleIds.has(article.id)) {
    return <AuthenticatedContent>{content}</AuthenticatedContent>;
  }

  return content;
}
