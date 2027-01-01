import type { Page } from '@playwright/test'

/** Nombre de pages du PDF que le navigateur imprimerait. */
export async function nombreDePages(page: Page, options: { landscape?: boolean; format?: string; preferCSSPageSize?: boolean } = {}): Promise<number> {
  const pdf = (await page.pdf({ format: 'A4', ...options })).toString('latin1')
  return (pdf.match(/\/Type\s*\/Page[^s]/g) ?? []).length
}
