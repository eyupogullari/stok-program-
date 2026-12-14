import test from 'node:test';
import assert from 'node:assert/strict';
import type { SessionUser, TechnicianPermissions } from '../types/app';
import { getGuideChaptersForUser } from './guideContent';

const ALL_FALSE_PERMS: TechnicianPermissions = {
  viewJobs: false,
  editJobs: false,
  createInvoice: false,
  manageStock: false,
  viewCustomers: false,
  editFees: false,
  viewReports: false,
  manageSettings: false,
  addCustomer: false,
  viewPrices: false,
  bulkPriceRaise: false,
  scanBarcode: false,
  printForms: false,
};

test('Patron Kullanım Kütüphanesinde tüm yönetim, esnaf, kurulum ve kurtarma bölümlerini görür', () => {
  const patron: SessionUser = {
    id: 'patron',
    role: 'patron',
    code: 'PATRON01',
    name: 'Eyüp Bey',
    phone: '',
    permissions: {
      ...ALL_FALSE_PERMS,
      viewJobs: true,
      editJobs: true,
      createInvoice: true,
      manageStock: true,
      viewCustomers: true,
      editFees: true,
      viewReports: true,
      manageSettings: true,
      addCustomer: true,
      viewPrices: true,
      bulkPriceRaise: true,
      scanBarcode: true,
      printForms: true,
    },
    canSeePrices: true,
  };

  const chapters = getGuideChaptersForUser(patron);
  const ids = chapters.map((c) => c.id);
  assert.ok(ids.includes('device-connection'));
  assert.ok(ids.includes('esnaf-wholesale'));
  assert.ok(ids.includes('staff-permissions'));
  assert.ok(ids.includes('setup-security'));
  assert.ok(ids.includes('reports-analytics'));
});

test('Yetkisiz teknisyen Kullanım Kütüphanesinde sadece kendi yetkili bölümlerini görür, Patron bölümleri gizlidir', () => {
  const tech: SessionUser = {
    id: 'tech-1',
    role: 'technician',
    code: 'TEK01',
    name: 'Ahmet',
    phone: '0532 000 00 00',
    permissions: {
      ...ALL_FALSE_PERMS,
      scanBarcode: true,
      viewJobs: true,
    },
    canSeePrices: false,
  };

  const chapters = getGuideChaptersForUser(tech);
  const ids = chapters.map((c) => c.id);
  const serialized = JSON.stringify(chapters);

  assert.ok(ids.includes('device-connection'));
  assert.ok(ids.includes('service-jobs'));
  assert.ok(ids.includes('stock-barcode'));
  assert.ok(ids.includes('tech-profile-esc'));

  assert.equal(ids.includes('esnaf-wholesale'), false);
  assert.equal(ids.includes('staff-permissions'), false);
  assert.equal(ids.includes('setup-security'), false);
  assert.equal(ids.includes('reports-analytics'), false);
  assert.equal(ids.includes('forms-print'), false);

  assert.equal(serialized.includes('Zarar Korumalı'), false);
  assert.equal(serialized.includes('Kurtarma Anahtarı'), false);
  assert.equal(serialized.includes('Toplu Zam'), false);
});
