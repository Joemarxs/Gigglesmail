import { useEffect, useState } from 'react';
import { api } from './api';
import type { CardTemplateInfo, CategoryInfo } from './types';

let templateCache: CardTemplateInfo[] | null = null;

export function useTemplates() {
  const [templates, setTemplates] = useState<CardTemplateInfo[] | null>(templateCache);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (templateCache) return;
    api<CardTemplateInfo[]>('/templates/', { auth: false })
      .then((data) => { templateCache = data; setTemplates(data); })
      .catch((e) => setError(e.message));
  }, []);
  return { templates, error };
}

let categoryCache: CategoryInfo[] | null = null;

/** The category buttons for the Designs page, as the admin set them up (in their order). */
export function useCategories() {
  const [categories, setCategories] = useState<CategoryInfo[] | null>(categoryCache);
  useEffect(() => {
    if (categoryCache) return;
    api<CategoryInfo[]>('/categories/', { auth: false })
      .then((data) => { categoryCache = data; setCategories(data); })
      .catch(() => setCategories([]));
  }, []);
  return categories;
}

export function useDocumentTitle(title: string) {
  useEffect(() => {
    const prev = document.title;
    document.title = title ? `${title} · Giggles Mail` : 'Giggles Mail';
    return () => { document.title = prev; };
  }, [title]);
}

export const RETURN_KEY = 'dearly:returnTo';
