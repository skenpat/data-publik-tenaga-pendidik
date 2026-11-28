const { chromium } = require('playwright');
const fs = require('fs');

const SOURCE = 'https://smkn4bjm.sch.id/tentang-kami/tenaga-pendidik/';

(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-blink-features=AutomationControlled']
  });

  const ctx = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
               '(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    locale: 'id-ID',
    timezoneId: 'Asia/Makassar',
    viewport: { width: 1366, height: 768 }
  });

  // Sembunyikan jejak headless
  await ctx.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
  });

  const page = await ctx.newPage();
  page.setDefaultTimeout(60000);

  console.log('→ Membuka', SOURCE);
  const resp = await page.goto(SOURCE, { waitUntil: 'domcontentloaded' });
  console.log('Status:', resp.status());

  // Tunggu tabel muncul — kalau ada challenge Cloudflare, ini akan menunggu sampai lolos
  try {
    await page.waitForSelector('td.column-2', { timeout: 45000 });
  } catch (e) {
    const title = await page.title();
    throw new Error(`Selector td.column-2 tidak muncul (title="${title}"). Kemungkinan challenge Cloudflare belum selesai.`);
  }

  // Ekstrak
  const teachers = await page.$$eval('td.column-2', cells =>
    cells.map(cell => {
      const tr = cell.closest('tr');
      const txt = cls => tr.querySelector('td.' + cls)?.textContent.trim() || '';
      return {
        nama:   cell.textContent.trim(),
        nip:    txt('column-3'),
        status: txt('column-5'),
        tugas:  txt('column-6')
      };
    }).filter(t => t.nama)
  );

  await browser.close();

  if (teachers.length < 20) {
    throw new Error(`Hanya ${teachers.length} baris — struktur tabel mungkin berubah.`);
  }

  fs.mkdirSync('data', { recursive: true });
  fs.writeFileSync('data/tenaga.json', JSON.stringify({
    updated: new Date().toISOString(),
    count: teachers.length,
    teachers
  }, null, 2));

  console.log(`✅ ${teachers.length} guru tersimpan ke data/tenaga.json`);
})().catch(err => {
  console.error('❌', err.message);
  process.exit(1);
});const fs = require('fs');
const cheerio = require('cheerio');

(async () => {
  const res = await fetch('https://smkn4bjm.sch.id/tentang-kami/tenaga-pendidik/', {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
                    '(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'id-ID,id;q=0.9,en;q=0.8'
    }
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const html = await res.text();

  const $ = cheerio.load(html);
  const teachers = [];
  $('td.column-2').each((_, el) => {
    const $tr = $(el).closest('tr');
    const nama = $(el).text().trim();
    if (!nama) return;
    teachers.push({
      nama,
      nip:    $tr.find('td.column-3').text().trim(),
      status: $tr.find('td.column-5').text().trim(),
      tugas:  $tr.find('td.column-6').text().trim()
    });
  });

  if (teachers.length < 20) throw new Error('Parse cuma ' + teachers.length + ' baris — struktur berubah?');

  fs.mkdirSync('data', { recursive: true });
  fs.writeFileSync('data/tenaga.json', JSON.stringify({
    updated: new Date().toISOString(),
    count: teachers.length,
    teachers
  }, null, 2));
  console.log(`✅ ${teachers.length} guru tersimpan`);
})();
