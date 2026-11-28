const fs = require('fs');
const cheerio = require('cheerio');

const SOURCE = 'https://smkn4bjm.sch.id/tentang-kami/tenaga-pendidik/';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
           '(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

(async () => {
  console.log('→ Fetch', SOURCE);
  const res = await fetch(SOURCE, {
    headers: {
      'User-Agent': UA,
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'id-ID,id;q=0.9,en;q=0.8'
    }
  });

  if (!res.ok) throw new Error('HTTP ' + res.status);
  const html = await res.text();
  console.log('Diterima', html.length, 'karakter');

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

  if (teachers.length < 20) {
    console.log('--- 300 karakter pertama ---');
    console.log(html.slice(0, 300).replace(/\s+/g, ' '));
    throw new Error(`Parse cuma ${teachers.length} baris`);
  }

  fs.mkdirSync('data', { recursive: true });
  fs.writeFileSync(
    'data/tenaga.json',
    JSON.stringify({
      updated: new Date().toISOString(),
      count: teachers.length,
      teachers
    }, null, 2)
  );

  console.log(`✅ ${teachers.length} guru tersimpan ke data/tenaga.json`);
})().catch(err => {
  console.error('❌', err.message);
  process.exit(1);
});
