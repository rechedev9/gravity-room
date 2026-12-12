import { test, expect } from '@playwright/test';

// 4.2 — Route and rendering (REQ-ROUTE-001, REQ-ROUTE-003, REQ-ROUTE-004,
//        REQ-ROUTE-007, REQ-ROUTE-008)

test.describe('Program preview — route and rendering', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/programs/gzclp');
  });

  test('renders the program name', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'GZCLP' })).toBeVisible({ timeout: 10_000 });
  });

  test('program info section is expanded by default', async ({ page }) => {
    // Wait for definition to load
    await expect(page.getByRole('heading', { name: 'GZCLP' })).toBeVisible({ timeout: 10_000 });

    // The <details open> element should have its content visible
    const description = page.getByText('Acerca de GZCLP');
    await expect(description).toBeVisible();

    // Metadata inside the details section should also be visible
    await expect(page.getByText('entrenamientos en total')).toBeVisible();
  });

  test('stats tab is not visible', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'GZCLP' })).toBeVisible({ timeout: 10_000 });

    // Verify no stats-related UI is present
    await expect(page.getByText('Estadísticas')).not.toBeVisible();
    await expect(page.getByRole('tab', { name: /estad/i })).not.toBeVisible();
  });
});

// 4.3 — Interactivity (REQ-ROUTE-005, REQ-ROUTE-006, REQ-ROUTE-009)

test.describe('Program preview — interactivity', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/programs/gzclp');
    // Wait for the tracker to be fully loaded
    await expect(page.getByRole('heading', { name: 'GZCLP' })).toBeVisible({ timeout: 10_000 });
  });

  test('day navigation works (next and prev)', async ({ page }) => {
    // Verify we start at Day 1
    await expect(page.getByText('Día 1').first()).toBeVisible();

    // Click "Siguiente día" (Next) button
    const nextBtn = page.getByRole('button', { name: 'Siguiente día' });
    await nextBtn.click();

    // Now on Day 2
    await expect(page.getByText('Día 2').first()).toBeVisible();

    // Click "Día anterior" (Prev) button
    const prevBtn = page.getByRole('button', { name: 'Día anterior' });
    await prevBtn.click();

    // Back to Day 1
    await expect(page.getByText('Día 1').first()).toBeVisible();
  });

  test('view toggle switches between detailed and compact', async ({ page }) => {
    // Default view mode is detailed — toggle button shows "Vista compacta"
    const toggleBtn = page.getByRole('button', { name: 'Cambiar a vista compacta' });
    await expect(toggleBtn).toBeVisible();

    // Switch to compact view
    await toggleBtn.click();

    // Now toggle should show "Cambiar a vista detallada"
    const detailedToggle = page.getByRole('button', { name: 'Cambiar a vista detallada' });
    await expect(detailedToggle).toBeVisible();
  });

  test('static CTA banner visible for unauthenticated users', async ({ page }) => {
    // The preview page shows a static CTA banner at the bottom
    await expect(page.getByText('Crea una cuenta para registrar tu progreso')).toBeVisible();
  });

  test('sample shows sets without editable fields or logging actions in either view', async ({
    page,
  }) => {
    const sample = page.getByRole('region', { name: 'Ejemplo de entrenamiento' });
    await expect(sample.getByRole('table').first()).toBeVisible();
    await expect(sample.locator('[data-slot-id] :is(button,input)')).toHaveCount(0);
    await sample.getByRole('button', { name: 'Siguiente día' }).click();
    await sample.getByRole('button', { name: 'Cambiar a vista compacta' }).click();
    await expect(sample.getByRole('heading', { name: 'Press Militar' })).toBeVisible();
    await expect(sample.getByRole('table')).toHaveCount(0);
    await expect(sample.locator('[data-slot-id] :is(button,input)')).toHaveCount(0);
  });

  test('long schedules share their week selection with the sample, including the final partial week', async ({
    page,
  }) => {
    await page.goto('/programs/caparazon-de-tortuga');
    const overview = page
      .locator('section')
      .filter({ has: page.getByRole('heading', { name: 'Cómo funciona' }) })
      .last();
    await expect(overview.getByRole('article')).toHaveCount(3);
    await overview.getByRole('combobox').selectOption({ index: 66 });
    await expect(overview.getByRole('article')).toHaveCount(2);
    await expect(overview.getByRole('article').last()).toContainText('200');
    await page.getByRole('link', { name: 'Ver ejemplo de entrenamiento' }).click();
    const sample = page.getByRole('region', { name: 'Ejemplo de entrenamiento' });
    await expect(sample.getByRole('heading').first()).toBeInViewport();
    await expect(sample.getByText('Día 199', { exact: true }).first()).toBeVisible();
  });
});

// 4.4 — Landing page links (REQ-LANDING-001, REQ-LANDING-002)

test.describe('Program preview — landing page links', () => {
  test('catalog cards have links to /programs/:id', async ({ page }) => {
    await page.goto('/');

    const catalog = page.getByRole('region', {
      name: 'Elige tu camino. Empieza hoy.',
      exact: true,
    });
    const catalogCardLink = catalog.locator('a[href^="/programs/"]').first();
    await expect(catalogCardLink).toBeVisible({ timeout: 10_000 });
    await expect(catalogCardLink).toHaveAttribute('href', /^\/programs\/[^/]+$/);
  });

  test('clicking a catalog card navigates to the preview page', async ({ page }) => {
    await page.goto('/');

    const catalog = page.getByRole('region', {
      name: 'Elige tu camino. Empieza hoy.',
      exact: true,
    });
    const catalogCardLink = catalog.locator('a[href^="/programs/"]').first();
    await expect(catalogCardLink).toBeVisible({ timeout: 10_000 });
    const programName = (
      await catalogCardLink.getByRole('heading', { level: 3 }).innerText()
    ).trim();
    await catalogCardLink.click();

    // Should navigate to the preview page
    await expect(page).toHaveURL(/\/programs\/[^/]+$/);

    // The preview must render the same program the landing card advertised.
    await expect(
      page.getByRole('heading', { name: programName, exact: true, level: 1 })
    ).toBeVisible({ timeout: 10_000 });
  });
});
