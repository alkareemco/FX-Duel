import type { CountryCostProfile, CurrencyMeta, LivingStatus } from '../types/fx';
import { WORLD_CURRENCIES } from './worldCurrencies';

/**
 * Curated global cost-of-living & entry/intern benchmark profiles.
 * Merged with regional World Bank / ILO benchmark tiers so ALL 156 sovereign currencies
 * in WORLD_CURRENCIES (from KWD & CHF down to ZMW & ZWL Zimbabwe) appear in Tier & Hidup.
 */
const CURATED_COST_PROFILES: CountryCostProfile[] = [
  {
    currencyCode: 'KWD',
    countryName: 'Kuwait',
    cityReference: 'Kuwait City (Expat / Entry Tech)',
    wageLabel: 'Typical Entry / Junior Package',
    monthlyWageLocal: 650,
    monthlyRentLocal: 210,
    monthlyDailyNeedsLocal: 130,
    status: 'lega',
    headline: 'Mata uang terkuat dunia & beban pajak 0% membuat rasio tabungan sangat tinggi',
    warningOrInsight:
      'Kurs 1 KWD > $3.25 USD. Gaji entry ~650 KWD dengan sewa apartemen studio ~210 KWD (32% gaji) menyisakan ~310 KWD/bulan (~48% saving rate).',
  },
  {
    currencyCode: 'CHF',
    countryName: 'Switzerland',
    cityReference: 'Zurich / Basel (Intern / Junior)',
    wageLabel: 'Typical Intern / Junior Salary',
    monthlyWageLocal: 3800,
    monthlyRentLocal: 1450,
    monthlyDailyNeedsLocal: 900,
    status: 'lega',
    headline: 'Daya beli tinggi & gaji magang/entry tetap menyisakan tabungan besar dalam USD',
    warningOrInsight:
      'Walau sewa kamar/studio Zurich ~1,450 CHF (38% gaji magang ~3,800 CHF), sisa bersih ~1,450 CHF (~$1,650 USD/bulan) sangat lega saat dikonversi ke negara lain.',
  },
  {
    currencyCode: 'USD',
    countryName: 'United States',
    cityReference: 'Austin / Mid-tier Metro (Entry / Intern)',
    wageLabel: 'Typical Paid Intern / Entry',
    monthlyWageLocal: 3800,
    monthlyRentLocal: 1350,
    monthlyDailyNeedsLocal: 850,
    status: 'lega',
    headline: 'Gaji entry solid di kota tier-2, tapi kota besar seperti NYC/SF jauh lebih ketat',
    warningOrInsight:
      'Di luar NYC/SF, kamar/shared apart ~1,350 USD (36%) & kebutuhan ~850 USD masih menyisakan ~1,600 USD/bulan. Di NYC/SF sewa bisa tembus >60% gaji.',
  },
  {
    currencyCode: 'SGD',
    countryName: 'Singapore',
    cityReference: 'Singapore (Poly/Uni Intern & Junior)',
    wageLabel: 'Typical Tech/Corp Intern',
    monthlyWageLocal: 2600,
    monthlyRentLocal: 1050,
    monthlyDailyNeedsLocal: 650,
    status: 'balanced',
    headline: 'Makan hawker murah & transportasi efisien, tapi sewa kamar HDB cukup menyedot gaji',
    warningOrInsight:
      'Common room HDB ~950–1,150 SGD (40% gaji magang ~2,600 SGD). Makan hawker & MRT efisien (~650 SGD), sisa tabungan bersih ~900 SGD/bulan.',
  },
  {
    currencyCode: 'AUD',
    countryName: 'Australia',
    cityReference: 'Melbourne / Sydney (Minimum / Intern)',
    wageLabel: 'National Minimum / Casual FT',
    monthlyWageLocal: 3650,
    monthlyRentLocal: 1450,
    monthlyDailyNeedsLocal: 920,
    status: 'balanced',
    headline: 'Upah minimum tinggi menjaga daya beli, meski harga sewa shared house naik',
    warningOrInsight:
      'Shared room ~1,450 AUD (40% dari upah ~3,650 AUD/bulan) & belanja harian ~920 AUD masih menyisakan tabungan ~1,280 AUD/bulan jika berbagi unit.',
  },
  {
    currencyCode: 'HKD',
    countryName: 'Hong Kong',
    cityReference: 'Hong Kong (Intern / Entry)',
    wageLabel: 'Typical Intern / Junior Wage',
    monthlyWageLocal: 7500,
    monthlyRentLocal: 2800,
    monthlyDailyNeedsLocal: 1850,
    status: 'lega',
    headline: 'Gaji magang ~7,000–8,000 HKD masih menyisakan ruang tabungan bila ambil kamar hemat',
    warningOrInsight:
      'Contoh nyata: magang ~7,500 HKD (~Rp 15–16 jt), kamar hemat/shared ~2,500–3,000 HKD (~Rp 5–6 jt, 37% gaji), harian ~1,850 HKD (<Rp 4 jt), sisa saving bisa ~2,850 HKD (~Rp 5–6 jt) atau tetap lega.',
  },
  {
    currencyCode: 'EUR',
    countryName: 'Germany (Eurozone)',
    cityReference: 'Berlin / Munich (Werkstudent / Minijob+)',
    wageLabel: 'Statutory Min Wage (Full-Time)',
    monthlyWageLocal: 1750,
    monthlyRentLocal: 720,
    monthlyDailyNeedsLocal: 480,
    status: 'balanced',
    headline: 'Transportasi & belanja supermarket terjangkau berkat subsidi publik',
    warningOrInsight:
      'Kamar WG (shared flat) ~720 EUR (41% dari gaji net ~1,750 EUR) dan kebutuhan harian ~480 EUR menyisakan ~550 EUR/bulan.',
  },
  {
    currencyCode: 'GBP',
    countryName: 'United Kingdom',
    cityReference: 'Manchester / Outside London',
    wageLabel: 'National Living Wage (Net)',
    monthlyWageLocal: 1780,
    monthlyRentLocal: 780,
    monthlyDailyNeedsLocal: 520,
    status: 'tight',
    headline: 'Di luar London masih seimbang, namun di London sewa kamar bisa >65% gaji entry',
    warningOrInsight:
      'Sewa kamar luar London ~780 GBP (44% gaji net) & biaya energi/makan ~520 GBP menyisakan ~480 GBP. Di London, gaji entry sering habis untuk sewa & Tube.',
  },
  {
    currencyCode: 'AED',
    countryName: 'United Arab Emirates',
    cityReference: 'Dubai (Junior / Entry)',
    wageLabel: 'Typical Junior / Entry Salary',
    monthlyWageLocal: 6500,
    monthlyRentLocal: 2800,
    monthlyDailyNeedsLocal: 1600,
    status: 'balanced',
    headline: 'Bebas pajak penghasilan, tetapi biaya sewa studio Dubai terus naik',
    warningOrInsight:
      'Shared apartment atau studio pinggiran ~2,800 AED (43% gaji) & kebutuhan harian ~1,600 AED menyisakan ~2,100 AED/bulan bersih.',
  },
  {
    currencyCode: 'MYR',
    countryName: 'Malaysia',
    cityReference: 'Kuala Lumpur (Intern / Fresh Grad)',
    wageLabel: 'Fresh Grad / Minimum Benchmark',
    monthlyWageLocal: 2500,
    monthlyRentLocal: 800,
    monthlyDailyNeedsLocal: 850,
    status: 'tight',
    headline: 'Biaya makan & sewa bilik KL relatif terjangkau dibanding kota tetangga',
    warningOrInsight:
      'Bilik sewa dekat MRT ~750–850 MYR (32% gaji fresh grad ~2,500 MYR) dan harian ~850 MYR menyisakan ~850 MYR/bulan. Untuk magang (800–1,200 MYR) tetap ketat.',
  },
  {
    currencyCode: 'JPY',
    countryName: 'Japan',
    cityReference: 'Tokyo / Osaka (Entry / Baitō FT)',
    wageLabel: 'Minimum Wage Full-Time (Net)',
    monthlyWageLocal: 185000,
    monthlyRentLocal: 68000,
    monthlyDailyNeedsLocal: 65000,
    status: 'tight',
    headline: 'Apartemen 1K terjangkau & makan rapi, namun Yen lemah menekan nilai tabungan USD',
    warningOrInsight:
      'Apartemen 1K pinggiran Tokyo ~68,000 JPY (37% gaji) & makan/transport ~65,000 JPY menyisakan ~52,000 JPY (~$345 USD/bulan).',
  },
  {
    currencyCode: 'KRW',
    countryName: 'South Korea',
    cityReference: 'Seoul (Minimum Wage FT)',
    wageLabel: 'Statutory Min Wage (Net)',
    monthlyWageLocal: 1950000,
    monthlyRentLocal: 650000,
    monthlyDailyNeedsLocal: 720000,
    status: 'tight',
    headline: 'Deposit Jeonse/Wolse tinggi & biaya pangan Seoul menekan ruang tabungan',
    warningOrInsight:
      'Studio kecil / Officetel ~650,000 KRW + uang jaminan besar menguras 33% gaji, belanja harian ~720,000 KRW menyisakan ~580,000 KRW.',
  },
  {
    currencyCode: 'TWD',
    countryName: 'Taiwan',
    cityReference: 'Taipei (Minimum / Entry)',
    wageLabel: 'Statutory Min Wage (Net)',
    monthlyWageLocal: 27470,
    monthlyRentLocal: 10500,
    monthlyDailyNeedsLocal: 9500,
    status: 'tight',
    headline: 'Makanan lokal murah, namun sewa kamar Taipei menyerap ~38% upah minimum',
    warningOrInsight:
      'Sewa kamar taofang ~10,500 TWD (38%) dan makan/MRT ~9,500 TWD menyisakan ~7,470 TWD (~$230 USD/bulan).',
  },
  {
    currencyCode: 'THB',
    countryName: 'Thailand',
    cityReference: 'Bangkok (Entry / Fresh Grad)',
    wageLabel: 'Typical Entry / Grad Salary',
    monthlyWageLocal: 18000,
    monthlyRentLocal: 6500,
    monthlyDailyNeedsLocal: 7000,
    status: 'tight',
    headline: 'Street food sangat murah, tetapi condo dekat BTS memakan porsi gaji besar',
    warningOrInsight:
      'Condo studio pinggiran ~6,500 THB (36% gaji entry 18,000 THB) & makan/BTS ~7,000 THB menyisakan ~4,500 THB (~$130 USD/bulan).',
  },
  {
    currencyCode: 'IDR',
    countryName: 'Indonesia',
    cityReference: 'Jakarta (Magang / Entry vs Kos-Apart)',
    wageLabel: 'Realita Uang Saku Magang / Entry',
    monthlyWageLocal: 1200000,
    monthlyRentLocal: 1500000,
    monthlyDailyNeedsLocal: 1200000,
    status: 'warning',
    headline: 'WARNING: Uang magang sering < Rp 1–1,5 jt, sementara kos/apartemen layak > Rp 1,5 jt!',
    warningOrInsight:
      'Peringatan rasio hidup: banyak posisi magang hanya memberi < Rp 1 jt/bulan (bahkan di bawah biaya sewa apartemen/kos AC paling murah Rp 1,2–2 jt + makan Rp 1,2 jt), sehingga defisit tanpa subsidi keluarga — kontras tajam dengan magang HK (~7,000 HKD / ~Rp 15 jt).',
  },
  {
    currencyCode: 'TRY',
    countryName: 'Turkey',
    cityReference: 'Istanbul (Minimum Wage)',
    wageLabel: 'Statutory Min Wage (Net)',
    monthlyWageLocal: 17002,
    monthlyRentLocal: 14500,
    monthlyDailyNeedsLocal: 8500,
    status: 'warning',
    headline: 'WARNING: Inflasi tinggi membuat harga sewa Istanbul melampaui 85% upah minimum',
    warningOrInsight:
      'Sewa flat sederhana di Istanbul ~14,500 TRY hampir menghabiskan seluruh upah minimum 17,002 TRY, memicu tekanan daya beli berat.',
  },
  {
    currencyCode: 'ARS',
    countryName: 'Argentina',
    cityReference: 'Buenos Aires (Entry / Min Wage)',
    wageLabel: 'Formal Entry Benchmark',
    monthlyWageLocal: 420000,
    monthlyRentLocal: 320000,
    monthlyDailyNeedsLocal: 220000,
    status: 'warning',
    headline: 'WARNING: Depresiasi Peso & lonjakan sewa menekan keras pekerja gaji lokal',
    warningOrInsight:
      'Sewa apartemen 1 kamar ~320,000 ARS (76% gaji entry) ditambah inflasi harian membuat tabungan hampir mustahil kecuali berpenghasilan USD.',
  },
  {
    currencyCode: 'ZWL',
    countryName: 'Zimbabwe',
    cityReference: 'Harare (Entry / Formal Benchmark)',
    wageLabel: 'Formal Entry / Civil Benchmark',
    monthlyWageLocal: 4850,
    monthlyRentLocal: 3800,
    monthlyDailyNeedsLocal: 3200,
    status: 'warning',
    headline: 'WARNING: Ekonomi dual-currency (ZiG/USD) membuat biaya sewa & pangan impor menekan gaji lokal',
    warningOrInsight:
      'Di Harare, gaji entry berdenominasi lokal (~$190 USD eq) kalah jauh dibanding sewa kamar (~$150 USD eq) + pangan & utilitas (~$125 USD eq), sehingga pekerja lokal sering mengalami defisit bulanan.',
  },
  {
    currencyCode: 'BHD',
    countryName: 'Bahrain',
    cityReference: 'Manama (Entry / Expat)',
    wageLabel: 'Junior / Entry Benchmark',
    monthlyWageLocal: 480,
    monthlyRentLocal: 170,
    monthlyDailyNeedsLocal: 110,
    status: 'lega',
    headline: 'Kurs terkuat kedua di dunia & tanpa pajak penghasilan menyisakan ~42% tabungan',
    warningOrInsight:
      '1 BHD bernilai ~$2.65 USD. Sewa studio Manama ~170 BHD (35% gaji) dan kebutuhan ~110 BHD menyisakan ~200 BHD (~$530 USD/bulan).',
  },
  {
    currencyCode: 'OMR',
    countryName: 'Oman',
    cityReference: 'Muscat (Junior / Entry)',
    wageLabel: 'Omani Entry Benchmark',
    monthlyWageLocal: 450,
    monthlyRentLocal: 155,
    monthlyDailyNeedsLocal: 105,
    status: 'lega',
    headline: 'Stabilitas kurs Rial & biaya sewa Muscat yang moderat menjaga surplus bulanan',
    warningOrInsight:
      'Kurs ~2.60 USD per 1 OMR. Dengan sewa ~155 OMR (34% gaji), pekerja muda di Muscat masih dapat menabung ~190 OMR (~$490 USD/bulan).',
  },
  {
    currencyCode: 'QAR',
    countryName: 'Qatar',
    cityReference: 'Doha (Junior / Entry)',
    wageLabel: 'Entry Expat Package',
    monthlyWageLocal: 6800,
    monthlyRentLocal: 2600,
    monthlyDailyNeedsLocal: 1500,
    status: 'lega',
    headline: 'Tanpa pajak penghasilan dan subsidi energi menjaga sisa tabungan ~40% gaji',
    warningOrInsight:
      'Shared flat di Doha ~2,600 QAR (38% gaji) dan harian ~1,500 QAR menyisakan ~2,700 QAR (~$740 USD/bulan) bersih.',
  },
  {
    currencyCode: 'SAR',
    countryName: 'Saudi Arabia',
    cityReference: 'Riyadh (Junior / Entry)',
    wageLabel: 'Nitaqat Entry Benchmark',
    monthlyWageLocal: 5200,
    monthlyRentLocal: 1850,
    monthlyDailyNeedsLocal: 1350,
    status: 'balanced',
    headline: 'Bebas pajak penghasilan dengan biaya BBM & utilitas rendah di Riyadh',
    warningOrInsight:
      'Sewa kamar/studio ~1,850 SAR (36% gaji entry 5,200 SAR) & kebutuhan ~1,350 SAR menyisakan ~2,000 SAR (~$533 USD/bulan).',
  },
  {
    currencyCode: 'CAD',
    countryName: 'Canada',
    cityReference: 'Toronto / Montreal (Co-op / Entry)',
    wageLabel: 'Co-op / Minimum FT Benchmark',
    monthlyWageLocal: 2950,
    monthlyRentLocal: 1250,
    monthlyDailyNeedsLocal: 750,
    status: 'balanced',
    headline: 'Sewa kamar kota besar cukup tinggi, namun co-op berbayar masih seimbang',
    warningOrInsight:
      'Kamar shared ~1,250 CAD (42% gaji net ~2,950 CAD) & pangan/transit ~750 CAD menyisakan ~950 CAD/bulan.',
  },
  {
    currencyCode: 'NZD',
    countryName: 'New Zealand',
    cityReference: 'Auckland / Wellington (Minimum FT)',
    wageLabel: 'National Minimum (Net)',
    monthlyWageLocal: 3350,
    monthlyRentLocal: 1280,
    monthlyDailyNeedsLocal: 900,
    status: 'balanced',
    headline: 'Upah minimum tinggi membantu, walau biaya pangan impor cukup mahal',
    warningOrInsight:
      'Flatting room ~1,280 NZD (38% gaji net) & groceries ~900 NZD menyisakan ~1,170 NZD/bulan.',
  },
  {
    currencyCode: 'NOK',
    countryName: 'Norway',
    cityReference: 'Oslo (Entry / Student Part-Time+)',
    wageLabel: 'Entry / Union Benchmark (Net)',
    monthlyWageLocal: 26500,
    monthlyRentLocal: 10200,
    monthlyDailyNeedsLocal: 7200,
    status: 'balanced',
    headline: 'Pajak progresif tinggi namun jaring sosial kuat & gaji entry tetap surplus',
    warningOrInsight:
      'Kamar kollektiv Oslo ~10,200 NOK (38% gaji net) & harian ~7,200 NOK menyisakan ~9,100 NOK (~$820 USD/bulan).',
  },
  {
    currencyCode: 'DKK',
    countryName: 'Denmark',
    cityReference: 'Copenhagen (Entry / Junior)',
    wageLabel: 'Entry Benchmark (Net)',
    monthlyWageLocal: 17500,
    monthlyRentLocal: 7200,
    monthlyDailyNeedsLocal: 4800,
    status: 'balanced',
    headline: 'Transportasi sepeda & tunjangan mahasiswa menjaga daya beli di Kopenhagen',
    warningOrInsight:
      'Kamar shared ~7,200 DKK (41% gaji net) & makan/harian ~4,800 DKK menyisakan ~5,500 DKK (~$775 USD/bulan).',
  },
  {
    currencyCode: 'SEK',
    countryName: 'Sweden',
    cityReference: 'Stockholm (Junior / Entry)',
    wageLabel: 'Entry Union Benchmark (Net)',
    monthlyWageLocal: 22500,
    monthlyRentLocal: 8800,
    monthlyDailyNeedsLocal: 6400,
    status: 'balanced',
    headline: 'Pasar sewa Stockholm kompetitif, tetapi gaji entry masih memberi ruang tabungan',
    warningOrInsight:
      'Sewa kamar ~8,800 SEK (39% gaji net) & kebutuhan ~6,400 SEK menyisakan ~7,300 SEK/bulan.',
  },
  {
    currencyCode: 'CNY',
    countryName: 'China',
    cityReference: 'Shanghai / Shenzhen (Intern / Fresh Grad)',
    wageLabel: 'Tier-1 Fresh Grad Benchmark',
    monthlyWageLocal: 7500,
    monthlyRentLocal: 2600,
    monthlyDailyNeedsLocal: 2200,
    status: 'balanced',
    headline: 'Transportasi metro & makan lokal sangat murah; sewa apartemen jadi pos terbesar',
    warningOrInsight:
      'Kamar shared Tier-1 ~2,600 CNY (35% gaji) & makan/metro ~2,200 CNY menyisakan ~2,700 CNY/bulan.',
  },
  {
    currencyCode: 'INR',
    countryName: 'India',
    cityReference: 'Bengaluru / Mumbai (Intern / Fresher)',
    wageLabel: 'Tech Fresher / Entry Benchmark',
    monthlyWageLocal: 28000,
    monthlyRentLocal: 12000,
    monthlyDailyNeedsLocal: 9500,
    status: 'tight',
    headline: 'Biaya PG/flat kota metro cepat naik dibanding gaji fresher standar',
    warningOrInsight:
      'PG/kamar shared Bengaluru ~12,000 INR (43% gaji fresher 28,000 INR) & harian ~9,500 INR menyisakan ~6,500 INR (~$76 USD/bulan).',
  },
  {
    currencyCode: 'VND',
    countryName: 'Vietnam',
    cityReference: 'Ho Chi Minh / Hanoi (Entry / Fresh Grad)',
    wageLabel: 'Entry / Fresh Grad Benchmark',
    monthlyWageLocal: 8500000,
    monthlyRentLocal: 3800000,
    monthlyDailyNeedsLocal: 3200000,
    status: 'tight',
    headline: 'Street food sangat hemat, tetapi sewa studio di HCMC/Hanoi menyedot ~45% gaji awal',
    warningOrInsight:
      'Sewa kamar/mini-apart ~3.8 jt VND (45% gaji entry 8.5 jt VND) & makan ~3.2 jt VND menyisakan ~1.5 jt VND (~$60 USD/bulan).',
  },
  {
    currencyCode: 'PHP',
    countryName: 'Philippines',
    cityReference: 'Metro Manila (Entry / Minimum)',
    wageLabel: 'NCR Minimum / Entry Benchmark',
    monthlyWageLocal: 16500,
    monthlyRentLocal: 7500,
    monthlyDailyNeedsLocal: 7200,
    status: 'tight',
    headline: 'Bedspace/condo sharing di Manila menelan hampir separuh gaji entry',
    warningOrInsight:
      'Sewa kamar/bedspace ~7,500 PHP (45% gaji 16,500 PHP) & makan/komuter ~7,200 PHP hanya menyisakan ~1,800 PHP/bulan.',
  },
  {
    currencyCode: 'BRL',
    countryName: 'Brazil',
    cityReference: 'São Paulo (Entry / Min Wage+)',
    wageLabel: 'Entry Formal Benchmark',
    monthlyWageLocal: 2400,
    monthlyRentLocal: 1250,
    monthlyDailyNeedsLocal: 900,
    status: 'tight',
    headline: 'Sewa studio São Paulo & harga pangan menekan ketat pendapatan awal',
    warningOrInsight:
      'Kamar shared/kitnet ~1,250 BRL (52% gaji entry 2,400 BRL) & harian ~900 BRL hampir habis tanpa ruang cadangan besar.',
  },
  {
    currencyCode: 'MXN',
    countryName: 'Mexico',
    cityReference: 'Mexico City (Entry / Junior)',
    wageLabel: 'Formal Entry Benchmark',
    monthlyWageLocal: 12500,
    monthlyRentLocal: 6200,
    monthlyDailyNeedsLocal: 4300,
    status: 'tight',
    headline: 'Gentrifikasi CDMX mendorong sewa kamar hingga ~50% gaji pekerja muda',
    warningOrInsight:
      'Kamar shared CDMX ~6,200 MXN (50% gaji entry) & makan/metro ~4,300 MXN menyisakan ~2,000 MXN (~$98 USD/bulan).',
  },
  {
    currencyCode: 'ZAR',
    countryName: 'South Africa',
    cityReference: 'Johannesburg / Cape Town (Entry)',
    wageLabel: 'Formal Entry Benchmark',
    monthlyWageLocal: 9500,
    monthlyRentLocal: 4600,
    monthlyDailyNeedsLocal: 3500,
    status: 'tight',
    headline: 'Biaya sewa Cape Town & transportasi swasta menekan pekerja muda',
    warningOrInsight:
      'Sewa flat ~4,600 ZAR (48% gaji entry 9,500 ZAR) & harian ~3,500 ZAR menyisakan ~1,400 ZAR (~$77 USD/bulan).',
  },
  {
    currencyCode: 'NGN',
    countryName: 'Nigeria',
    cityReference: 'Lagos (Entry / Junior)',
    wageLabel: 'Lagos Entry Benchmark',
    monthlyWageLocal: 120000,
    monthlyRentLocal: 68000,
    monthlyDailyNeedsLocal: 65000,
    status: 'warning',
    headline: 'WARNING: Inflasi pangan & biaya energi generator Lagos melampaui gaji entry',
    warningOrInsight:
      'Di Lagos, biaya sewa tahunan (dirata-rata ~68,000 NGN/bln) + makan & transport ~65,000 NGN/bln melebihi gaji entry lokal ~120,000 NGN.',
  },
  {
    currencyCode: 'EGP',
    countryName: 'Egypt',
    cityReference: 'Cairo (Entry / Junior)',
    wageLabel: 'Private Entry Benchmark',
    monthlyWageLocal: 7500,
    monthlyRentLocal: 3900,
    monthlyDailyNeedsLocal: 3800,
    status: 'warning',
    headline: 'WARNING: Devaluasi Pound Mesir menggerus daya beli pekerja bergaji lokal',
    warningOrInsight:
      'Sewa kamar di Kairo ~3,900 EGP (52%) ditambah pangan ~3,800 EGP nyaris membuat gaji entry lokal mengalami defisit bulanan.',
  },
];

interface RegionLivingModel {
  status: LivingStatus;
  wageUsd: number;
  rentUsd: number;
  needsUsd: number;
  wageLabel: string;
  citySuffix: string;
  headline: string;
  insightTemplate: (country: string, code: string) => string;
}

const HIGH_INCOME_EUROPE = new Set([
  'ISK',
  'PLN',
  'CZK',
  'HUF',
  'RON',
  'BGN',
  'GEL',
]);
const OIL_AND_STRONG_PEG = new Set(['JOD', 'BND', 'ILS', 'MOP', 'BSD', 'BMD', 'AWG', 'ANG']);
const DISTRESSED_OR_HIGH_INFLATION = new Set([
  'VES',
  'LBP',
  'IRR',
  'SYP',
  'SDG',
  'SSP',
  'AFN',
  'YER',
  'MMK',
  'PKR',
  'LKR',
  'SLE',
  'MWK',
  'BIF',
  'GNF',
  'AOA',
  'ETB',
  'SOS',
  'CUP',
]);
const MIDDLE_INCOME_BALANCED = new Set([
  'CLP',
  'UYU',
  'CRC',
  'PAB',
  'BWP',
  'MUR',
  'SCR',
  'MVR',
  'FJD',
  'TTD',
  'BBD',
  'AZN',
  'KZT',
  'RSD',
  'MKD',
  'BAM',
  'ALL',
  'MDL',
  'RUB',
  'BYN',
]);

function roundLocalAmount(amount: number, decimals: 0 | 2 | 3): number {
  if (decimals === 0 || amount >= 10000) {
    if (amount >= 1_000_000) return Math.round(amount / 10000) * 10000;
    if (amount >= 50_000) return Math.round(amount / 1000) * 1000;
    if (amount >= 5_000) return Math.round(amount / 100) * 100;
    return Math.max(10, Math.round(amount / 10) * 10);
  }
  if (amount >= 500) return Math.round(amount / 10) * 10;
  if (amount >= 50) return Math.round(amount);
  return Number(amount.toFixed(decimals === 3 ? 2 : 1));
}

function getRegionModel(code: string): RegionLivingModel {
  if (OIL_AND_STRONG_PEG.has(code)) {
    return {
      status: 'lega',
      wageUsd: 1750,
      rentUsd: 620,
      needsUsd: 430,
      wageLabel: 'Typical Entry / Junior Benchmark',
      citySuffix: 'Metro (Entry)',
      headline: 'Stabilitas kurs & rasio sewa terkendali memberi ruang tabungan sehat',
      insightTemplate: (country, c) =>
        `Di ${country} (${c}), gaji entry setara ~$1,750 USD dengan sewa ~35% menyisakan cadangan bersih ~40% per bulan.`,
    };
  }
  if (HIGH_INCOME_EUROPE.has(code)) {
    return {
      status: 'balanced',
      wageUsd: 1320,
      rentUsd: 520,
      needsUsd: 390,
      wageLabel: 'National Entry / Min Benchmark',
      citySuffix: 'Ibu Kota (Entry)',
      headline: 'Biaya sewa & transportasi seimbang terhadap upah minimum nasional',
      insightTemplate: (country, c) =>
        `Di ${country} (${c}), sewa kamar shared menyedot ~39% gaji entry (~$1,320 USD eq) dengan ruang tabungan ~31%.`,
    };
  }
  if (MIDDLE_INCOME_BALANCED.has(code)) {
    return {
      status: 'tight',
      wageUsd: 690,
      rentUsd: 290,
      needsUsd: 250,
      wageLabel: 'Formal Entry Benchmark',
      citySuffix: 'Pusat Kota (Entry)',
      headline: 'Daya beli cukup stabil di kota utama, meski tabungan USD masih terbatas',
      insightTemplate: (country, c) =>
        `Di ${country} (${c}), sewa hunian standar mengambil ~42% gaji entry (~$690 USD eq) dan menyisakan tabungan tipis ~22%.`,
    };
  }
  if (DISTRESSED_OR_HIGH_INFLATION.has(code)) {
    return {
      status: 'warning',
      wageUsd: 145,
      rentUsd: 98,
      needsUsd: 82,
      wageLabel: 'Local Entry / Civil Benchmark',
      citySuffix: 'Metro (Tekanan Biaya)',
      headline: 'WARNING: Tekanan inflasi & kurs lokal membuat biaya sewa + pangan melebihi gaji entry',
      insightTemplate: (country, c) =>
        `Di ${country} (${c}), biaya sewa dasar (~$98 USD eq) dan pangan (~$82 USD eq) sering melampaui upah entry lokal (~$145 USD eq), menekan daya beli.`,
    };
  }
  return {
    status: 'tight',
    wageUsd: 280,
    rentUsd: 128,
    needsUsd: 112,
    wageLabel: 'Urban Entry / Min Benchmark',
    citySuffix: 'Kota Utama (Entry)',
    headline: 'Sewa kota utama & kebutuhan harian menyerap >85% gaji pekerja pemula',
    insightTemplate: (country, c) =>
      `Di ${country} (${c}), sewa kamar layak (~46% gaji) dan kebutuhan harian (~40% gaji) hanya menyisakan ruang tabungan ~14%.`,
  };
}

function buildProfileForCurrency(meta: CurrencyMeta): CountryCostProfile {
  const model = getRegionModel(meta.code);
  const perUsd = meta.fallbackPerUsd > 0 ? meta.fallbackPerUsd : 1;
  return {
    currencyCode: meta.code,
    countryName: meta.country,
    cityReference: `${meta.country} · ${model.citySuffix}`,
    wageLabel: model.wageLabel,
    monthlyWageLocal: roundLocalAmount(model.wageUsd * perUsd, meta.decimals),
    monthlyRentLocal: roundLocalAmount(model.rentUsd * perUsd, meta.decimals),
    monthlyDailyNeedsLocal: roundLocalAmount(model.needsUsd * perUsd, meta.decimals),
    status: model.status,
    headline: model.headline,
    warningOrInsight: model.insightTemplate(meta.country, meta.code),
  };
}

const CURATED_BY_CODE: Record<string, CountryCostProfile> = CURATED_COST_PROFILES.reduce(
  (acc, item) => {
    acc[item.currencyCode.toUpperCase()] = item;
    return acc;
  },
  {} as Record<string, CountryCostProfile>,
);

/**
 * Full 156-country living cost & currency strength catalog matching WORLD_CURRENCIES.
 */
export const COUNTRY_COST_PROFILES: CountryCostProfile[] = WORLD_CURRENCIES.map(
  (meta) => CURATED_BY_CODE[meta.code] ?? buildProfileForCurrency(meta),
);

export const COUNTRY_COST_PROFILE_MAP: Record<string, CountryCostProfile> =
  COUNTRY_COST_PROFILES.reduce(
    (acc, p) => {
      acc[p.currencyCode.toUpperCase()] = p;
      return acc;
    },
    {} as Record<string, CountryCostProfile>,
  );
