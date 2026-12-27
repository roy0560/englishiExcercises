import type { TopicCategory } from './types';

export interface CategoryTheme {
  id: TopicCategory;
  orderLabel: string;
  englishTag: string;
  topBar: string;
  bannerBg: string;
  bannerShadow: string;
  iconBg: string;
  iconHover: string;
  pillBg: string;
  pillText: string;
  cardHoverBorder: string;
  leftAccent: string;
  progressBar: string;
  ctaBg: string;
  ctaText: string;
  breadcrumbPill: string;
}

export const CATEGORY_ORDER: TopicCategory[] = ['grammar', 'patterns', 'vocabulary', 'listening'];

export const CATEGORY_THEMES: Record<TopicCategory, CategoryTheme> = {
  grammar: {
    id: 'grammar',
    orderLabel: '01',
    englishTag: 'Grammar',
    topBar: 'from-indigo-500 via-indigo-600 to-violet-600',
    bannerBg: 'from-indigo-600 via-indigo-700 to-violet-700',
    bannerShadow: 'shadow-indigo-200/60',
    iconBg: 'bg-indigo-50 text-indigo-600',
    iconHover: 'group-hover:bg-indigo-600 group-hover:text-white',
    pillBg: 'bg-indigo-50 border-indigo-200/80',
    pillText: 'text-indigo-700',
    cardHoverBorder: 'hover:border-indigo-300 hover:shadow-indigo-100/70',
    leftAccent: 'bg-gradient-to-b from-indigo-500 to-violet-500',
    progressBar: 'from-indigo-500 to-violet-500',
    ctaBg: 'bg-indigo-50/80 group-hover:bg-indigo-600',
    ctaText: 'text-indigo-700 group-hover:text-white',
    breadcrumbPill: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
  },
  patterns: {
    id: 'patterns',
    orderLabel: '02',
    englishTag: 'Sentence Patterns',
    topBar: 'from-emerald-500 via-emerald-600 to-teal-600',
    bannerBg: 'from-emerald-600 via-emerald-700 to-teal-700',
    bannerShadow: 'shadow-emerald-200/60',
    iconBg: 'bg-emerald-50 text-emerald-600',
    iconHover: 'group-hover:bg-emerald-600 group-hover:text-white',
    pillBg: 'bg-emerald-50 border-emerald-200/80',
    pillText: 'text-emerald-700',
    cardHoverBorder: 'hover:border-emerald-300 hover:shadow-emerald-100/70',
    leftAccent: 'bg-gradient-to-b from-emerald-500 to-teal-500',
    progressBar: 'from-emerald-500 to-teal-500',
    ctaBg: 'bg-emerald-50/80 group-hover:bg-emerald-600',
    ctaText: 'text-emerald-700 group-hover:text-white',
    breadcrumbPill: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  },
  vocabulary: {
    id: 'vocabulary',
    orderLabel: '03',
    englishTag: 'Vocabulary & Phrasal',
    topBar: 'from-amber-500 via-orange-500 to-rose-500',
    bannerBg: 'from-amber-600 via-orange-600 to-rose-600',
    bannerShadow: 'shadow-amber-200/60',
    iconBg: 'bg-amber-50 text-amber-600',
    iconHover: 'group-hover:bg-amber-600 group-hover:text-white',
    pillBg: 'bg-amber-50 border-amber-200/80',
    pillText: 'text-amber-700',
    cardHoverBorder: 'hover:border-amber-300 hover:shadow-amber-100/70',
    leftAccent: 'bg-gradient-to-b from-amber-500 to-orange-500',
    progressBar: 'from-amber-500 to-orange-500',
    ctaBg: 'bg-amber-50/80 group-hover:bg-amber-600',
    ctaText: 'text-amber-700 group-hover:text-white',
    breadcrumbPill: 'bg-amber-50 text-amber-700 border-amber-200/80',
  },
  listening: {
    id: 'listening',
    orderLabel: '04',
    englishTag: 'Listening',
    topBar: 'from-sky-500 via-sky-600 to-blue-600',
    bannerBg: 'from-sky-600 via-sky-700 to-blue-700',
    bannerShadow: 'shadow-sky-200/60',
    iconBg: 'bg-sky-50 text-sky-600',
    iconHover: 'group-hover:bg-sky-600 group-hover:text-white',
    pillBg: 'bg-sky-50 border-sky-200/80',
    pillText: 'text-sky-700',
    cardHoverBorder: 'hover:border-sky-300 hover:shadow-sky-100/70',
    leftAccent: 'bg-gradient-to-b from-sky-500 to-blue-500',
    progressBar: 'from-sky-500 to-blue-500',
    ctaBg: 'bg-sky-50/80 group-hover:bg-sky-600',
    ctaText: 'text-sky-700 group-hover:text-white',
    breadcrumbPill: 'bg-sky-50 text-sky-700 border-sky-200/80',
  },
};
